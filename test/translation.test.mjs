import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import manifest from '../component/component.json' with {type:'json'}
import connector from '../component/connector/translation.json' with {type:'json'}
import view from '../component/views/translate.json' with {type:'json'}
import en from '../component/locales/en.json' with {type:'json'}
import zh from '../component/locales/zh-Hans.json' with {type:'json'}
import chatCases from './fixtures/contracts-chat.json' with {type:'json'}
import contracts from './fixtures/contracts.json' with {type:'json'}

const project = new URL('../',import.meta.url)
const cli = process.env.AIDES_COMPONENT_CLI
const run = (...args) => JSON.parse(execFileSync(process.execPath,[cli,...args,'--json'],{cwd:project,encoding:'utf8'}))

test('The Skill guides the user without granting access to the model', () => {
  assert.equal(manifest.minAidesVersion,'0.8.3')
  assert.equal(manifest.widgets,undefined)
  assert.equal(connector.datasets,undefined)
  assert.equal(connector.connections,undefined)
  const skill = readFileSync(new URL('component/'+manifest.skills[0].entry,project),'utf8')
  for (const rule of ['open Translator','Never switch providers','Never call a model','failed segments']) {
    assert.ok(skill.includes(rule))
  }
  assert.deepEqual(view.dataSources ?? [],[])
  assert.equal(view.presentationVersion,4)
  for (const key of ['model','destination','text']) assert.equal(view.state[key],'')
  for (const key of ['selection','glossary']) assert.deepEqual(view.state[key],[])
  for (const op of connector.operations) {
    if (op.execution.capability!=='apple') assert.deepEqual(op.availability,['view'])
    assert.equal(op.execution.adapter,'host')
    assert.equal(op.execution.version,1)
    assert.equal(op.input.additionalProperties,false)
    assert.equal(op.output.additionalProperties,false)
    const action = view.actions.find(item => item.operation===op.id)
    assert.ok(action)
    if (op.execution.capability==='model') {
      assert.deepEqual(op.effects,['execute','outbound'])
      assert.equal(op.execution.profile.id,'translation')
      assert.equal(op.execution.action,'generate')
      for (const key of op.input.required) assert.equal(action.input[key],'$state.'+key)
    }
  }
})

test('Both editions include the same labels and every action is localized', () => {
  assert.deepEqual(Object.keys(en).sort(),Object.keys(zh).sort())
  for (const action of view.actions) {
    assert.ok(action.name.startsWith('@l10n:'))
    const key = action.name.slice(6)
    assert.ok(en[key] && zh[key])
  }
})

test('Synthetic callers and bounds pass the actual contract validator', {skip: !cli}, () => {
  assert.equal(run('test','component','test/fixtures/contracts.json').cases,contracts.length)
  assert.equal(run('test','component','test/fixtures/contracts-chat.json').cases,chatCases.length)
  const info = run('inspect','component')
  assert.equal(info.hostOperations.length,connector.operations.length)
})

test('A partial third locale needs no code change or extra archive files', {skip: !cli}, t => {
  const dir = mkdtempSync(join(tmpdir(),'translator-locale-'))
  t.after(() => rmSync(dir,{recursive:true,force:true}))
  const path = join(dir,'component')
  cpSync(new URL('component',project),path,{recursive:true})
  writeFileSync(join(path,'locales/fr.json'),JSON.stringify({'component.name':'Traduction'}))
  const {coverage} = run('locales',path).locales
  assert.deepEqual(coverage['zh-Hans'].missing,[])
  assert.equal(coverage.fr.translated,1)
  assert.ok(coverage.fr.missing.includes('view.translate.name'))
  const pkg = run('package',path,join(dir,'dist'))
  const archive = join(dir,'dist',pkg.filename)
  assert.equal(run('verify',archive,archive+'.sha256').sha256,pkg.sha256)
})

test('Only a staged copy may be saved and no file operation overwrites a source', () => {
  const actions = Object.fromEntries(connector.operations.map(op=>[op.id,op]))
  assert.equal(actions['translate-text'].resources,undefined)
  for (const [id,op] of Object.entries(actions)) {
    if (id!=='translate-text') assert.deepEqual(op.resources,[op.execution.capability==='apple'?'apple':'source'])
    assert.equal(view.actions.find(action=>action.operation===id).id,id)
    assert.ok(!op.effects.some(effect=>['update','delete'].includes(effect)))
  }
  assert.deepEqual(Object.values(actions).filter(op=>op.effects.includes('create')).map(op=>op.id),['save-copy'])
  const save = actions['save-copy']
  assert.deepEqual(save.input.properties.handle.properties.kind.enum,['staged'])
  for (const ext of ['text','docx']) {
    const stage = actions['prepare-'+ext]
    assert.deepEqual(stage.output.properties.file,save.input.properties.handle)
    assert.deepEqual(Object.keys(stage.input.properties).sort(),['name','params'])
    assert.equal(stage.execution.profile.id,ext)
  }
  for (const ext of ['text','docx','pdf']) {
    const read = actions['inspect-'+ext]
    assert.deepEqual(read.effects,['read'])
    assert.equal(read.execution.action,'inspect')
    assert.equal(read.execution.profile.id,ext)
    assert.ok(read.input.required.includes('handle'))
  }
})

test('Native field labels and error paths have matching English and Chinese strings', () => {
  for (const key of ['input','list','pages','pdf','model','pick','unavailable','local','cloud','source','target',
    'glossary','tone','limit','select','retry','failed','edit','copy','export','cancel','unknown','scope','discard',
    'engine','pickEngine','apple','localAI','cloudAI','appleSource','appleCheck','appleInstalled','appleMissing',
    'appleUnsupported','appleDownload','appleScope','appleUnavailable','appleValidation']) {
    const id = 'ui.translator.'+key
    assert.ok(en[id]?.trim() && zh[id]?.trim(),id)
    assert.notEqual(en[id],zh[id])
  }
})

test('Usage, destination and budget are bounded on text and document requests', () => {
  const models = connector.operations.filter(op=>op.execution.capability==='model')
  assert.equal(models.length,2)
  assert.deepEqual(models[0].output,models[1].output)
  for (const op of models) {
    const {properties,required} = op.input
    for (const field of ['model','destination','selection','source','target','tone','maxOutputTokens']) {
      assert.ok(required.includes(field))
    }
    assert.equal(properties.model.format,'uuid')
    assert.deepEqual(properties.destination.enum,['local','cloud'])
    assert.equal(properties.selection.maxItems,32)
    assert.equal(properties.glossary.maxItems,32)
    assert.deepEqual(properties.maxOutputTokens,{type:'integer',minimum:128,maximum:4096})
    assert.deepEqual(op.output.properties.items.items.properties.status.enum,['ok','failed'])
    for (const field of ['items','inputTokens','outputTokens','reported']) assert.ok(op.output.required.includes(field))
  }
})

test('Packaging fails closed on automatic model access and unsupported host versions', {skip: !cli}, t => {
  const dir = mkdtempSync(join(tmpdir(),'translator-deny-'))
  t.after(() => rmSync(dir,{recursive:true,force:true}))
  const path = join(dir,'component')
  cpSync(new URL('component',project),path,{recursive:true})
  const deny = (file,source,mutation) => {
    const copy = structuredClone(source)
    mutation(copy)
    writeFileSync(join(path,file),JSON.stringify(copy))
    assert.throws(()=>execFileSync(process.execPath,[cli,'package',path,dir,'--json'],{stdio:'pipe'}),
      error=>error.status===1 && JSON.parse(error.stderr).ok===false)
    writeFileSync(join(path,file),JSON.stringify(source))
  }
  deny('component.json',manifest,m=>m.minAidesVersion='0.8.0')
  deny('component.json',manifest,m=>m.minAidesVersion='0.8.2')
  deny('views/translate.json',view,v=>v.chat[1].fields.push('original'))
  deny('views/translate.json',view,v=>v.chat[0].fields.push('text'))
  deny('views/translate.json',view,v=>v.chat[1].autoRun=true)
  for (const [operation,fields] of [['download',['status']],['translate-text',['items.text']],['translate-file',['items.text']]]) {
    deny('views/translate.json',view,v=>Object.assign(v.chat[1],{operation,fields}))
  }
  deny('connector/translation.json',connector,c=>c.operations.find(op=>op.id==='download').availability.push('agent'))
  deny('connector/translation.json',connector,c=>c.operations.find(op=>op.id==='download').effects=['read'])
  deny('connector/translation.json',connector,c=>c.operations.find(op=>op.id==='translate').resources=['source'])
  deny('connector/translation.json',connector,c=>c.operations.find(op=>op.id==='translate').input.properties.path={type:'string'})
  deny('views/translate.json',view,v=>v.dataSources=[v.actions[0]])
  deny('connector/translation.json',connector,c=>c.operations[0].availability.push('agent'))
  deny('connector/translation.json',connector,c=>c.operations[0].effects=['execute'])
  assert.deepEqual(run('validate',path).files.sort(),[
    'component.json','connector/translation.json','locales/en.json','locales/zh-Hans.json',
    'skills/translate/SKILL.md','views/translate.json'
  ])
})

test('Apple receives only a selected passage, never a model, file or entire text buffer', () => {
  assert.deepEqual(connector.resources.find(r=>r.id==='apple'),{id:'apple',type:'resource'})
  const apple = connector.operations.filter(op=>op.execution.capability==='apple')
  assert.deepEqual(apple.map(op=>op.id),['availability','translate','download'])
  assert.equal(view.state.appleText,'')
  for (const op of apple) {
    const download = op.id==='download'
    const translation = op.id==='translate'
    const action = view.actions.find(a=>a.operation===op.id)
    const input = {source:'$state.source',target:'$state.target'}
    if (translation) input.text = '$state.appleText'
    assert.deepEqual(action.input,input)
    assert.deepEqual(op.input.required,Object.keys(input))
    assert.deepEqual(Object.keys(op.input.properties),Object.keys(input))
    assert.deepEqual(op.execution,{adapter:'host',capability:'apple',version:1,
      profile:{id:'apple.translation'},action:download?'execute':'read'})
    assert.deepEqual(op.effects,download?['execute','outbound']:['read'])
    assert.deepEqual(op.availability,download?['view']:['view','agent'])
    assert.deepEqual(op.output.properties.engine.enum,['apple'])
    assert.deepEqual(op.output.properties.status.enum,op.id==='availability'?
      ['installed','supported','unsupported']:['installed'])
    assert.deepEqual(op.output.required,['engine','source','target','status',...(translation?['text']:[])])
    if (translation) {
      assert.equal(op.input.properties.text.maxLength,12288)
      assert.equal(op.output.properties.text.maxLength,65536)
    }
  }
})

test('Chat guidance keeps downloads and AI in the view and stops on interrupted requests', () => {
  const skill = readFileSync(new URL('component/'+manifest.skills[0].entry,project),'utf8').replace(/\s+/g,' ')
  for (const rule of ['Apple Translation','explicit Apple translation request','Only for installed',
    'download in the view','Never retry automatically','Never call a model or use one as a fallback',
    'Local AI Model','Cloud AI Model','Apple 翻译','本地 AI 模型','云端 AI 模型']) assert.ok(skill.includes(rule),rule)
})

test('Chat offers only read-only Apple receipts and labels every approved choice in both languages', () => {
  assert.deepEqual(manifest.views[0].requires,['connector:translation'])
  assert.deepEqual(view.chat,[
    {mode:'summary',connector:'translation',operation:'availability',layout:'text',fields:['engine','source','target','status']},
    {mode:'summary',connector:'translation',operation:'translate',layout:'text',fields:['engine','source','target','text']}
  ])
  const labels = new Set([view.emptyState.slice(6),'connector.translation.name'])
  for (const card of view.chat) {
    const operation = connector.operations.find(op=>op.id===card.operation)
    assert.ok(operation.availability.includes('agent'))
    assert.deepEqual(operation.effects,['read'])
    const receipts = [...contracts,...chatCases].filter(row=>row.caller==='agent' && row.operation===card.operation && row.expect==='accept')
    for (const key of card.fields) {
      labels.add('field.'+key)
      assert.ok(operation.output.required.includes(key))
      for (const option of operation.output.properties[key].enum ?? []) {
        assert.ok(receipts.some(row=>row.output[key]===option))
        labels.add('ui.'+key+'.'+option)
      }
    }
    for (const {input,output} of receipts) {
      assert.equal(output.source,input.source)
      assert.equal(output.target,input.target)
      assert.equal(output.engine,'apple')
      if (card.operation==='translate') {
        assert.equal(output.status,'installed')
        assert.ok(output.text.trim())
        assert.equal(output.original,undefined)
      } else assert.equal(input.text,undefined)
    }
  }
  for (const key of labels) {
    assert.ok(en[key]?.trim() && zh[key]?.trim(),key)
    assert.notEqual(en[key],zh[key])
  }
  assert.match(en['ui.status.supported'],/approve/)
  assert.match(zh['ui.status.supported'],/批准/)
})
