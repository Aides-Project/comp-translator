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
import contracts from './fixtures/contracts.json' with {type:'json'}

const project = new URL('../',import.meta.url)
const cli = process.env.AIDES_COMPONENT_CLI
const run = (...args) => JSON.parse(execFileSync(process.execPath,[cli,...args,'--json'],{cwd:project,encoding:'utf8'}))

test('The Skill guides the user without granting access to the model', () => {
  assert.equal(manifest.minAidesVersion,'0.8.0')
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
    assert.deepEqual(op.availability,['view'])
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
    if (id!=='translate-text') assert.deepEqual(op.resources,['source'])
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
    'glossary','tone','limit','select','retry','failed','edit','copy','export','cancel','unknown','scope','discard']) {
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
  deny('component.json',manifest,m=>m.minAidesVersion='0.7.9')
  deny('views/translate.json',view,v=>v.dataSources=[v.actions[0]])
  deny('connector/translation.json',connector,c=>c.operations[0].availability.push('agent'))
  deny('connector/translation.json',connector,c=>c.operations[0].effects=['execute'])
  assert.deepEqual(run('validate',path).files.sort(),[
    'component.json','connector/translation.json','locales/en.json','locales/zh-Hans.json',
    'skills/translate/SKILL.md','views/translate.json'
  ])
})
