// macOS Debug only. Uses one temporary workspace, one mock and no provider credentials.
import assert from 'node:assert/strict'
import {execFileSync, spawn} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {cpSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync} from 'node:fs'
import {createServer} from 'node:net'
import {tmpdir} from 'node:os'
import {isAbsolute, join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {files} from './files.mjs'
import {appleTranslation} from './apple.mjs'
import view from '../component/views/translate.json' with {type:'json'}
import en from '../component/locales/en.json' with {type:'json'}
import zh from '../component/locales/zh-Hans.json' with {type:'json'}
import connector from '../component/connector/translation.json' with {type:'json'}

const {AIDES_COMPONENT_CLI: cli, AIDES_DEBUG_SERVER: executable} = process.env
assert.ok(cli && executable && isAbsolute(executable) && isAbsolute(cli))
// Build a synthetic earlier release lacking document and export permissions.
// Only a verified debug ZIP crosses the local installation boundary.
function earlier(root) {
  const path = join(root,'component')
  cpSync(new URL('../component',import.meta.url),path,{recursive:true})
  const change = (name,mutation) => {
    const target = join(path,name)
    const value = JSON.parse(readFileSync(target))
    mutation(value)
    writeFileSync(target,JSON.stringify(value))
  }
  change('component.json',manifest=>Object.assign(manifest,{version:'0.9.0',minAidesVersion:'0.8.0'}))
  change('connector/translation.json',connector=>{
    delete connector.resources
    connector.operations = connector.operations.filter(op=>op.id==='translate-text')
  })
  change('views/translate.json',page=>{
    delete page.chat
    page.actions=page.actions.filter(action=>action.id==='translate-text')
  })
  const packed = JSON.parse(execFileSync(process.execPath,[cli,'package',path,root,'--json']))
  const zip = join(root,packed.filename)
  const verified = JSON.parse(execFileSync(process.execPath,[cli,'verify',zip,zip+'.sha256','--json']))
  assert.equal(verified.sha256,packed.sha256)
  return readFileSync(zip).toString('base64')
}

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
async function rejected(operation) {
  await assert.rejects(operation,/components\/manage.* (400|403|404|409|413|422|429|503)$/)
}
async function call(route,body,bearer=token) {
  const response = await fetch('http://127.0.0.1:'+port+'/api/v1/'+route,{
    redirect:'error',signal:AbortSignal.timeout(20000),method:body?'POST':'GET',
    body:body && JSON.stringify(body),
    headers:{'Content-Type':'application/json',...(bearer?{Authorization:'Bearer '+bearer}:{})}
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
  const hostCapabilities = {model:1,file:1,format:1,apple:1,chatSummary:1}
  const api = (action,fields={}) => call('components/manage',{action,...(['catalog','bind','invoke','approve','page'].includes(action)?{hostCapabilities}:{}),...fields})
  const catalog = () => api('catalog',{area})
  const edit = async (action,fields) => api(action,{revision:(await catalog()).revision,...fields})
  const {workspaceID,installations} = await catalog()
  assert.ok(workspaceID && !installations.length)
  const first = earlier(root)
  const old = await edit('install',{zip:first})
  const legacy = {workspaceID,area,...old}
  await edit('join',legacy)
  await edit('bind',{binding:{area,installation:old.installation,kind:'connector',entry:'translation',enabled:true,operations:['translate-text']}})
  const oldBinding = (await catalog()).bindings[0]
  assert.ok(oldBinding.enabled)
  await rejected(edit('install',{zip:'invalid',installation:old.installation}))
  assert.equal((await catalog()).bindings[0].version,oldBinding.version)
  const upgrade = await edit('install',{zip,installation:old.installation})
  assert.equal(upgrade.installation,old.installation)
  assert.notEqual(upgrade.generation,old.generation)
  const disabled = (await catalog()).bindings.find(b=>b.id===oldBinding.id)
  assert.ok(disabled && !disabled.enabled && disabled.version>oldBinding.version)
  const downgrade = await edit('install',{zip:first,installation:upgrade.installation})
  assert.notEqual(downgrade.generation,upgrade.generation)
  assert.equal((await catalog()).bindings[0].enabled,false)
  await edit('leave',{workspaceID,area,...downgrade})
  const {installation,generation} = await edit('install',{zip,installation:old.installation})
  console.log('PASS debug upgrade, failed replacement and rollback without broadening old grants')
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
  const traditional = connector.operations.filter(op=>op.execution.capability!=='apple').map(op=>op.id)
  const service = await bind('connector','translation',{...fixture.options,operations:traditional})
  const page = await bind('view','translate',{connector:service.id})
  await bind('skill','translate',{connector:service.id})
  // Match the desktop catalog request. A page response alone does not carry
  // the specialized native form's labels.
  const localized = async (fields={}) => {
    const catalog = await api('catalog',{area,localeCapability:3,...fields})
    return catalog.installations.find(row=>row.id===installation)
  }
  const active = await localized()
  // field.* labels travel separately through the authorized chat card endpoint.
  const form = messages => Object.fromEntries(Object.entries(messages).filter(([key])=>!key.startsWith('field.')))
  assert.deepEqual(active.locales.en,form(en))
  assert.deepEqual(active.locales['zh-Hans'],form(zh))
  const knownLocales = {[installation]:active.localeStamp}
  assert.ok(active.localeStamp)
  assert.equal((await localized({knownLocales})).locales,undefined)
  console.log('PASS active catalog delivers both native form dictionaries and honors the cache stamp')
  const context = {area,workspaceID,binding:page.id,version:page.version,presentationVersion:4}
  const invoke = (operation,input,options={}) => api('invoke',{...context,source:operation,readOnly:false,operation,input,requestID:uuid(),...options})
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
  const metrics = async () => {
    const {requests,inputTokens,outputTokens,networkBytes} = (await call('state')).metrics
    return {requests,inputTokens,outputTokens,networkBytes}
  }
  const peer = await call('pair',{name:'Second client',code:local('invite')})
  await appleTranslation({call,api,edit,workspaceID,installation,generation,
    hostCapabilities,origin:pair.deviceID,peer,uuid,metrics,rejected,root,env,config})
  const initial = await metrics()
  for (const operation of ['availability','download','translate']) {
    await rejected(invoke(operation,{source:'en',target:'zh-Hans',...(operation==='translate'?{text:'Hello'}:{})}))
  }
  const delivered = (await api('page',context)).page
  assert.equal(delivered.presentationVersion,4)
  assert.deepEqual(delivered.chat,view.chat)
  assert.equal(delivered.actions.length,connector.operations.length)
  assert.deepEqual(delivered.dataSources ?? [],[])
  await rejected(api('page',{...context,hostCapabilities:{file:1,format:1}}))
  await rejected(translate({},{readOnly:true}))
  for (const fields of [
    {model:uuid()}, {destination:'cloud'}, {selection:['t1']}, {selection:['t3','t3']},
    {text:'~~~\nWelcome\n~~~',selection:['t1']}, {glossary:[config.glossary[0],config.glossary[0]]},
    {text:'a'.repeat(12289),selection:['t0']}, {maxOutputTokens:4097}
  ]) await rejected(translate(fields))
  const cancelled = await translate()
  assert.equal((await approve(cancelled.approval,false)).status,'denied')
  await rejected(approve(cancelled.approval))
  assert.deepEqual(await metrics(),initial)
  console.log('PASS page and host compatibility, explicit-only, unavailable model, denied cloud route, selection, size, glossary, budget and declined approval')

  const pending = await translate()
  assert.equal(pending.status,'waiting')
  assert.match(pending.review.arguments,/Welcome/)
  assert.doesNotMatch(pending.review.arguments,/SKIP-THIS|unused|排除|person|example\.invalid/)
  token = peer.token
  await rejected(approve(pending.approval))
  const inspected = await api('approve',{...context,approval:pending.approval,inspect:true})
  assert.ok(inspected.reviewDigest)
  const remote = await api('approve',{...context,approval:pending.approval,allow:true,reviewDigest:inspected.reviewDigest})
  assert.equal(remote.status,'ok')
  assert.equal(remote.data,undefined)
  const collect = ()=>api('approve',{...context,approval:pending.approval,pickup:true})
  await rejected(collect())
  token = pair.token
  const result = await collect()
  assert.equal((await collect()).data,undefined)
  assert.equal(result.status,'ok')
  assert.deepEqual(result.data.items.map(item=>[item.id,item.status,item.text]),[
    ['t2','ok','欢迎 {{person}} 7 https://example.invalid/x'],['t3','ok','欢迎 again']
  ])
  assert.equal(result.data.reported,false)
  await rejected(approve(pending.approval))
  const counted = await metrics()
  assert.equal(counted.requests,initial.requests+1)
  assert.equal(counted.inputTokens,initial.inputTokens)
  assert.equal(counted.outputTokens,initial.outputTokens)
  const detected = await translate({text:'Welcome to the station. The train is on its way to the city.',selection:['t0'],source:'auto'})
  assert.equal((await approve(detected.approval)).data.source,'en')
  const limited = await translate({text:'Welcome '.repeat(180),selection:['t0'],maxOutputTokens:128})
  assert.equal(limited.status,'waiting')
  await rejected(approve(limited.approval))
  console.log('PASS reviewed peer decision, initiator-only result, one request counted once, language detection and over-budget output stopped')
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
  const otherArea = uuid()
  await call('areas',{name:'Text only',icon:'book',id:otherArea})
  await edit('join',{...membership,area:otherArea})
  await rejected(translate({},{area:otherArea}))
  const otherBind = async (kind,entry,fields) => {
    await edit('bind',{binding:{area:otherArea,installation,kind,entry,enabled:true,...fields}})
    return (await api('catalog',{area:otherArea})).bindings.find(b=>b.kind===kind && b.entry===entry && b.area===otherArea)
  }
  const textOnly = await otherBind('connector','translation',{operations:['translate-text']})
  const textPage = await otherBind('view','translate',{connector:textOnly.id})
  const otherContext = {area:otherArea,binding:textPage.id,version:textPage.version}
  const other = await translate({},otherContext)
  await rejected(approve(other.approval))
  assert.equal((await api('approve',{...context,...otherContext,approval:other.approval,allow:true})).status,'ok')
  await rejected(invoke('list-files',{},otherContext))
  await edit('leave',{...membership,area:otherArea})

  const obsolete = await translate()
  await edit('areaEnabled',{workspaceID,area,enabled:false})
  const inactive = await localized({knownLocales})
  assert.notEqual(inactive.localeStamp,active.localeStamp)
  for (const messages of Object.values(inactive.locales)) {
    assert.ok(messages['component.name'])
    assert.ok(!Object.keys(messages).some(key=>key.startsWith('ui.translator.')))
  }
  await rejected(translate())
  await rejected(approve(obsolete.approval))
  await edit('areaEnabled',{workspaceID,area,enabled:true})
  const restored = await localized({knownLocales:{[installation]:inactive.localeStamp}})
  assert.deepEqual(restored.locales,active.locales)
  console.log('PASS disabled Area hides native labels, reopening delivers them again')
  await rejected(approve(obsolete.approval))
  await rejected(translate())
  const reopened = (await catalog()).bindings.find(row=>row.id===page.id)
  assert.ok(reopened.version>context.version)
  context.version = reopened.version
  await rejected(approve(obsolete.approval))
  const outstanding = await translate()
  await edit('remove',{binding:service.id})
  await rejected(approve(outstanding.approval))
  await rejected(translate())
  console.log('PASS Area isolation, text-only grants, disabled Area, stale approval and connector revocation')
  await edit('leave',membership)
  await edit('uninstall',{installation})
  assert.equal((await catalog()).installations.length,0)
  fixture.retained()
  console.log('PASS leave, uninstall and retained originals and exported copies')
} finally {
  if (child.exitCode===null) {
    child.kill('SIGTERM')
    const timer = setTimeout(()=>child.kill('SIGKILL'),5000)
    await stopped
    clearTimeout(timer)
  }
  rmSync(root,{recursive:true,force:true})
}
