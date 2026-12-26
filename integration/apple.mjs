// The App Server and two authenticated loopback clients are real. Only the
// target's Translation framework is simulated. No macOS prompts or downloads.
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {files} from './files.mjs'

export async function appleTranslation({call,api,edit,workspaceID,installation,generation,
                                        hostCapabilities,origin,peer,uuid,metrics,rejected,root,env,config}) {
  const workspace = workspaceID
  const area = uuid()
  await call('areas',{name:'Apple Translation fixture',icon:'book',id:area})
  const membership = {workspaceID,area,installation,generation}
  await edit('join',membership)
  const session = uuid()
  const profile = 'apple.translation'
  const operations = ['availability','translate','download']
  const target = peer.deviceID
  const bridge = (action,fields={})=>call('apple-bridge',
    {version:1,workspace,session,action,...fields},peer.token)
  const capabilities = {os:'macOS fixture',version:'0.8.3',session:'interactive',
    services:[{profile,access:'authorized',operations}]}
  const register = ()=>bridge('register',{capabilities})
  const clear = async ()=>assert.equal((await bridge('poll')).ticket,undefined)
  const scope = {area,installation,kind:'connector',entry:'translation',projects:[],enabled:true,
    eligible:false,appleCloud:false,operations:[...operations,'list-files','inspect-text','translate-text','translate-file']}
  const resourceID = 'synthetic-language-service'
  const label = 'Test Mac'
  const claim = async (operation,input) => {
    for (let i=0;i<100;i++) {
      const {ticket} = await bridge('poll')
      if (!ticket) {await delay(20);continue}
      const {lease,invocation:job} = await bridge('claim',{ticket})
      assert.ok(lease)
      assert.equal(job.operation,operation)
      assert.equal(job.profile,profile)
      assert.equal(job.target,target)
      assert.equal(job.origin,origin)
      assert.equal(job.workspace,workspace)
      assert.equal(job.area,area)
      assert.equal(job.installation,installation)
      assert.equal(job.component,'translator')
      assert.equal(job.caller,'view')
      assert.equal(job.authorization,operation==='selectSource')
      assert.equal(job.mutation,operation==='download')
      assert.equal(job.approver,operation==='download'?origin:undefined)
      assert.equal(job.resource,job.authorization?'':resourceID)
      assert.deepEqual(job.input,input)
      await bridge('check',{ticket,lease})
      return result=>bridge('complete',{ticket,lease,result})
    }
    assert.fail('No pending '+operation+' request')
  }
  const baseline = await metrics()
  await register()
  await rejected(edit('bind',{binding:scope}))
  const {ticket} = await edit('appleSelect',{workspaceID,generation,target,scope,hostCapabilities})
  const select = await claim('selectSource',{actions:operations})
  await select({value:{resourceID,label}})
  for (let i=0;;i++) {
    const reply = await api('applePoll',{workspaceID,ticket})
    assert.equal(reply.resourceID,undefined)
    assert.equal(reply.failure,undefined)
    if (reply.label===label) break
    assert.ok(i<100)
    await delay(20)
  }
  const fixtureRoot = join(root,'apple-source')
  const {options} = files({root:fixtureRoot,env,installation,area})
  writeFileSync(join(fixtureRoot,'source','sample.txt'),'SKIP-THIS\nHello\nWorld')
  await edit('bind',{binding:{...scope,appleTicket:ticket,resources:['source'],
    fileTokens:{source:options.fileTokens.source}}})
  await rejected(api('applePoll',{workspaceID,ticket}))
  const bindings = async ()=>(await api('catalog',{area})).bindings.filter(b=>b.area===area)
  const service = (await bindings()).find(b=>b.kind==='connector')
  assert.ok(service.enabled)
  assert.doesNotMatch(JSON.stringify(service),/synthetic-language-service/)
  await edit('bind',{binding:{area,installation,kind:'view',entry:'translate',enabled:true,connector:service.id}})
  const page = (await bindings()).find(b=>b.kind==='view')
  const context = {area,workspaceID,binding:page.id,version:page.version,presentationVersion:4}
  const invoke = (operation,input,extra={})=>api('invoke',{...context,source:operation,operation,
    requestID:uuid(),readOnly:false,input,...extra})
  const decision = (approval,allow)=>api('approve',{...context,approval,allow})
  const pair = {source:'en',target:'zh-Hans'}
  const selected = {...pair,text:'Hello\nWorld'}
  const answer = {engine:'apple',...pair,status:'installed'}
  const translated = {...answer,text:'你好\n世界'}
  const deliver = async (request,op,input,result) => {
    const [,response] = await Promise.all([claim(op,input).then(finish=>finish(result)),request])
    return response
  }
  await rejected(invoke('translate',selected,{readOnly:true}))
  await rejected(invoke('download',selected))
  await rejected(invoke('translate',{...selected,model:uuid()}))
  await rejected(invoke('translate',{...selected,deviceID:origin}))
  await rejected(invoke('translate',selected,{workspaceID:uuid()}))
  await rejected(invoke('translate',selected,{source:'availability'}))
  await rejected(invoke('translate',selected,{hostCapabilities:{model:1,file:1,format:1,chatSummary:1}}))
  await rejected(invoke('translate',selected,{hostCapabilities:{model:1,file:1,format:1,apple:1}}))
  await clear()
  for (const status of ['unsupported','supported']) {
    const value = {...answer,status}
    assert.deepEqual((await deliver(invoke('availability',pair),'availability',pair,{value})).data,value)
    await clear()
  }
  const ask = async () => {
    const prompt = await invoke('download',pair)
    assert.equal(prompt.status,'waiting')
    assert.equal(prompt.executionDevice,target)
    assert.match(prompt.review.arguments,/zh-Hans/)
    assert.doesNotMatch(prompt.review.arguments,/Hello|World|synthetic-language-service/)
    await clear()
    return prompt.approval
  }
  const declined = await ask()
  assert.equal((await decision(declined,false)).status,'denied')
  await rejected(decision(declined,true))
  await clear()
  const cancelled = await ask()
  const stopped = await deliver(decision(cancelled,true),'download',pair,{failure:'cancelled'})
  assert.equal(stopped.appleFailure,'cancelled')
  await rejected(decision(cancelled,true))
  await clear()
  const checked = await deliver(invoke('availability',pair),'availability',pair,{value:{...answer,status:'supported'}})
  assert.equal(checked.data.status,'supported')
  const approved = await ask()
  assert.deepEqual((await deliver(decision(approved,true),'download',pair,{value:answer})).data,answer)
  await rejected(decision(approved,true))
  assert.deepEqual((await deliver(invoke('availability',pair),'availability',pair,{value:answer})).data,answer)
  assert.deepEqual((await deliver(invoke('translate',selected),'translate',selected,{value:translated})).data,translated)
  console.log('PASS paired fixture selects one Mac, separates language checks, approved downloads and selected text')
  for (const failure of ['unavailable','unsupported','cancelled','offline','revoked']) {
    const response = await deliver(invoke('translate',selected),'translate',selected,{failure})
    assert.equal(response.appleFailure,failure)
    assert.equal(response.data,undefined)
    await clear()
  }
  for (const session of ['locked','headless']) {
    await bridge('poll',{capabilities:{...capabilities,session}})
    assert.equal((await invoke('translate',selected)).appleFailure,session)
    await clear()
  }
  await bridge('poll',{capabilities})
  await bridge('disconnect')
  assert.equal((await invoke('translate',selected)).appleFailure,'offline')
  await register()
  await clear()
  const cancel = (approval,appleOperation)=>api('approve',{...context,approval,appleOperation,cancel:true})
  const requestID = uuid()
  const begun = invoke('translate',selected,{requestID})
  const expired = await claim('translate',selected)
  assert.equal((await cancel(requestID,'translate')).appleFailure,'cancelled')
  assert.equal((await begun).appleFailure,'cancelled')
  await assert.rejects(expired({value:translated}),/apple-bridge.* (403|404|409)$/)
  const interrupted = await ask()
  const underway = decision(interrupted,true)
  const abandoned = await claim('download',pair)
  assert.equal((await cancel(interrupted,'download')).appleFailure,'unknown')
  assert.equal((await underway).appleFailure,'unknown')
  await assert.rejects(abandoned({value:answer}),/apple-bridge.* (403|404|409)$/)
  await clear()
  assert.deepEqual((await deliver(invoke('availability',pair),'availability',pair,{value:answer})).data,answer)
  console.log('PASS closing the view cancels active reads and leaves interrupted downloads pending reconciliation')

  const source = (await invoke('list-files',{})).data.items.find(item=>item.name==='sample.txt')
  assert.ok(source)
  const inspected = await invoke('inspect-text',{handle:source.handle})
  assert.match(JSON.stringify(inspected.data),/SKIP-THIS/)
  const lines = inspected.data.result.text.split('\n')
  const selection = {...pair,text:lines.slice(1).join('\n')}
  const fileResponse = await deliver(invoke('translate',selection),'translate',selected,{value:translated})
  assert.deepEqual(fileResponse.data,translated)
  await rejected(invoke('save-copy',{}))
  console.log('PASS a mixed binding reads the authorized file and carries only selected lines to Apple')

  assert.deepEqual(await metrics(),baseline)
  for (const [op,payload] of [
    ['translate-text',{text:lines.join('\n')}],
    ['translate-file',{format:'text',handle:source.handle}]
  ]) {
    const request = await invoke(op,{...config,...payload,selection:['t1','t2']})
    assert.equal(request.status,'waiting')
    assert.doesNotMatch(request.review.arguments,/SKIP-THIS|synthetic-language-service/)
    const approved = await decision(request.approval,true)
    assert.equal(approved.status,'ok')
    assert.deepEqual(approved.data.items.map(row=>row.source),['Hello','World'])
    await clear()
  }
  const afterModel = await metrics()
  assert.equal(afterModel.requests,baseline.requests+2)
  console.log('PASS both legacy model routes require approval in the mixed binding and never invoke Apple')

  const stale = await ask()
  const pending = invoke('translate',selected).then(r=>r,()=>({status:'denied'}))
  const late = await claim('translate',selected)
  await edit('remove',{binding:service.id})
  await assert.rejects(late({value:translated}),/apple-bridge.* (403|404|409)$/)
  const dropped = await pending
  assert.notEqual(dropped.status,'ok')
  assert.equal(dropped.data,undefined)
  await rejected(decision(stale,true))
  await rejected(invoke('translate',selected))
  await clear()
  await bridge('disconnect')
  assert.deepEqual(await metrics(),afterModel)
  await edit('leave',membership)
  console.log('PASS cancellation, unavailable packs, disconnect and revocation discard late replies without model calls')
}
