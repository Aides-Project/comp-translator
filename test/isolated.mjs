// macOS Debug only. Uses one temporary workspace, one mock and no provider credentials.
import assert from 'node:assert/strict'
import {execFileSync, spawn} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {mkdtempSync, readFileSync, realpathSync, rmSync} from 'node:fs'
import {createServer} from 'node:net'
import {tmpdir} from 'node:os'
import {isAbsolute, join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {files} from './files.mjs'
import connector from '../component/connector/translation.json' with {type:'json'}

const {AIDES_COMPONENT_CLI: cli, AIDES_DEBUG_SERVER: executable} = process.env
assert.ok(cli && executable && isAbsolute(executable) && isAbsolute(cli))
const [archive] = process.argv.slice(2)
const verified = JSON.parse(execFileSync(process.execPath,[cli,'verify',archive,archive+'.sha256','--json']))
assert.equal(verified.id,'translator')
const zip = readFileSync(archive).toString('base64')
const uuid = () => randomUUID().toUpperCase()
const listener = createServer().listen(0,'127.0.0.1')
await once(listener,'listening')
const {port} = listener.address()
listener.close()
await once(listener,'close')
const root = realpathSync(mkdtempSync(join(tmpdir(),'translator-test-')))
const data = join(root,'workspace')
const env = {PATH:'/usr/bin:/bin:/usr/sbin:/sbin',HOME:root,TMPDIR:root,AIDES_DATA_DIR:data,
  AIDES_TEST_COMPONENT_ROOT:data,AIDES_MODEL_CACHE_DIR:join(root,'weights'),
  AIDES_HOST:'127.0.0.1',AIDES_PORT:String(port)}
const child = spawn(executable,['serve'],{env,cwd:root,stdio:'ignore'})
const stopped = once(child,'exit').catch(()=>[])
const interrupt = () => child.kill('SIGTERM')
process.once('SIGTERM',interrupt)
process.once('SIGINT',interrupt)

let token
async function call(route,body) {
  const response = await fetch('http://127.0.0.1:'+port+'/api/v1/'+route,{
    redirect:'error',signal:AbortSignal.timeout(20000),method:body?'POST':'GET',
    body:body && JSON.stringify(body),
    headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})}
  })
  if (!response.ok) throw new Error([route,body?.action,body?.operation,response.status].filter(Boolean).join(' '))
  return response.json()
}

try {
  for(let attempt=0;;attempt++) {
    assert.ok(child.pid && child.exitCode===null && attempt<100,'No isolated server')
    if (await call('health').then(x=>x.status==='ok',()=>false)) break
    await delay(100)
  }
  const local = (...args) => execFileSync(executable,args,{cwd:root,env,encoding:'utf8'}).trim()
  const pair = await call('pair',{name:'Translator test',code:local('invite')})
  token = pair.token
  assert.ok(token)
  const area = uuid()
  await call('areas',{name:'Translation',icon:'book',id:area})
  const hostCapabilities = {model:1,file:1,format:1}
  const api = (action,fields={}) => call('components/manage',{action,...(['catalog','bind','invoke','approve','page'].includes(action)?{hostCapabilities}:{}),...fields})
  const catalog = () => api('catalog',{area})
  const edit = async (action,fields) => api(action,{revision:(await catalog()).revision,...fields})
  const {workspaceID,installations} = await catalog()
  assert.ok(workspaceID && !installations.length)
  const {installation,generation} = await edit('install',{zip})
  const membership = {area,workspaceID,installation,generation}
  await edit('join',membership)
  const bind = async (kind,entry,options={}) => {
    await edit('bind',{binding:{area,installation,kind,entry,enabled:true,...options}})
    const row = (await catalog()).bindings.find(b=>b.kind===kind && b.entry===entry)
    assert.ok(row)
    return row
  }
  const registration = await call('device-files',{workspace:workspaceID,action:'register',
    localProof:local('desktop-proof',workspaceID,pair.deviceID),
    profile:{id:pair.deviceID,enabled:true,alias:'Test',version:1,lastSeen:new Date().toISOString()}})
  assert.equal(registration.board.host,pair.deviceID)
  const fixture = files({root,env,installation,area})
  const service = await bind('connector','translation',{...fixture.options,operations:connector.operations.map(op=>op.id)})
  const page = await bind('view','translate',{connector:service.id})
  await bind('skill','translate',{connector:service.id})
  const context = {area,binding:page.id,version:page.version,presentationVersion:4}
  const invoke = (operation,input,options={}) => api('invoke',{...context,operation,input,requestID:uuid(),...options})
  const approve = (approval,allow=true) => api('approve',{...context,approval,allow})
  const mock = async model => {
    const state = await call('models',{kind:'mock',name:model,model,endpoint:''})
    const profile = state.models.find(x=>x.model===model && x.kind==='mock')
    assert.ok(profile)
    return profile.id
  }
  const config = {model:await mock('translation-fixture'),destination:'local',source:'en',target:'zh-Hans',
    tone:'formal',maxOutputTokens:1024,glossary:[{source:'Welcome',target:'欢迎'},{source:'unused',target:'排除'}]}
  const text = 'SKIP-THIS\r\n\r\nWelcome {{person}} 7 https://example.invalid/x\rWelcome again'
  const translate = (fields={},options={}) => invoke('translate-text',{...config,text,selection:['t2','t3'],...fields},options)
  const pending = await translate()
  assert.equal(pending.status,'waiting')
  assert.match(pending.review.arguments,/Welcome/)
  assert.doesNotMatch(pending.review.arguments,/SKIP-THIS|unused|排除|person|example\.invalid/)
  const result = await approve(pending.approval)
  assert.equal(result.status,'ok')
  assert.deepEqual(result.data.items.map(item=>[item.id,item.status,item.text]),[
    ['t2','ok','欢迎 {{person}} 7 https://example.invalid/x'],['t3','ok','欢迎 again']
  ])
  assert.equal(result.data.reported,false)
  await assert.rejects(approve(pending.approval))
  const reverse = await translate({text:'欢迎',source:'zh-Hans',target:'en',selection:['t0'],glossary:[{source:'欢迎',target:'Welcome'}]})
  assert.equal((await approve(reverse.approval)).data.items[0].text,'Welcome')
  console.log('PASS explicit selection, CRLF, protected text, only matching terms, missing usage, replay prevention, both directions')

  const malformed = await translate({glossary:[{source:'again',target:'93'}]})
  const partial = (await approve(malformed.approval)).data.items
  assert.deepEqual(partial.map(row=>row.status),['ok','failed'])
  assert.equal(partial[1].text,'')
  const retry = await translate({selection:partial.filter(row=>row.status==='failed').map(row=>row.id)})
  assert.doesNotMatch(retry.review.arguments,/t2|person|example\.invalid/)
  const retried = (await approve(retry.approval)).data.items
  assert.deepEqual(retried,[{id:'t3',source:'Welcome again',text:'欢迎 again',status:'ok'}])
  const badResponse = await translate({model:await mock('unstructured')})
  const failed = (await approve(badResponse.approval)).data.items
  assert.equal(failed.length,2)
  assert.ok(failed.every(row=>row.status==='failed' && row.text===''))
  console.log('PASS damaged literal, partial retry by ID and missing response rows')

  await fixture.verify({invoke,approve,config})
  await edit('leave',membership)
  await edit('uninstall',{installation})
  assert.equal((await catalog()).installations.length,0)
  console.log('PASS leave and uninstall')
} finally {
  if (child.exitCode===null) {
    child.kill('SIGTERM')
    const timer = setTimeout(()=>child.kill('SIGKILL'),5000)
    await stopped
    clearTimeout(timer)
  }
  rmSync(root,{recursive:true,force:true})
}
