// Synthetic test data for an isolated macOS Debug host.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash, randomUUID} from 'node:crypto'
import {copyFileSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'

function twoPages() {
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [4 0 R 6 0 R] /Count 2 >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
  for (const line of ['SKIP-THIS','Welcome']) {
    const content = 'BT /F 14 Tf 30 125 Td ('+line+') Tj ET\n'
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << /Font << /F 3 0 R >> >> /Contents '+(objects.length+2)+' 0 R >>')
    objects.push('<< /Length '+content.length+' >>\nstream\n'+content+'endstream')
  }
  let pdf = '%PDF-1.4\n'
  let index = 'xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n'
  objects.forEach((object,i) => {
    index += String(pdf.length).padStart(10,'0')+' 00000 n \n'
    pdf += (i+1)+' 0 obj\n'+object+'\nendobj\n'
  })
  return pdf+index+'trailer\n<< /Size '+(objects.length+1)+' /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF\n'
}

export function files({root,env,installation,area}) {
  const source = join(root,'source')
  const output = join(root,'output')
  const context = join(env.AIDES_DATA_DIR,'Context')
  for (const folder of [source,output,context]) mkdirSync(folder,{recursive:true,mode:0o700})
  function grant(folder,actions) {
    const key = randomUUID().toUpperCase()
    const script = 'import os,sys;s=os.stat(sys.argv[1]);print(f"{s.st_dev}:{s.st_ino}:{s.st_gen}")'
    const identity = execFileSync('/usr/bin/python3',['-I','-c',script,folder],{env,cwd:root,encoding:'utf8'}).trim()
    const pin = {root:pathToFileURL(folder+'/').href,identity,size:0}
    const record = {pin,actions,resource:'source',installation,area,entry:'translation',issued:Date.now()/1000-978307200}
    writeFileSync(join(context,key+'.file-grant'),JSON.stringify(record),{mode:0o600,flag:'wx'})
    return key
  }
  const fileTokens = {source:grant(source,['list','read']),output:grant(output,['create'])}
  const digest = path => createHash('sha256').update(readFileSync(path)).digest('hex')
  const checks = new Map()
  function retained() {
    assert.ok(checks.size>=6)
    for (const [path,hash] of checks) assert.equal(digest(path),hash)
  }
  async function verify({invoke,approve,config}) {
    const read = async (operation,input={}) => {
      const response = await invoke(operation,input)
      assert.equal(response.status,'ok',operation)
      return response.data
    }
    const {directory} = await read('list-files')
    assert.ok(directory)
    async function save(file) {
      const pending = await invoke('save-copy',{handle:file,directory,name:file.name})
      assert.equal(pending.status,'waiting')
      const saved = await approve(pending.approval)
      assert.equal(saved.status,'ok')
      assert.equal(saved.data.items[0].status,'ok')
      assert.equal(saved.data.items[0].digest,digest(join(output,file.name)))
      checks.set(join(output,file.name),saved.data.items[0].digest)
      await assert.rejects(invoke('save-copy',{handle:file,directory,name:file.name}),/ (400|403|409)$/)
    }
    const original = await read('prepare-docx',{name:'source.docx',params:{blocks:[
      {type:'paragraph',text:'SKIP-THIS'},{type:'paragraph',text:'Welcome'},
      {type:'table',rows:[['Column','Welcome {{person}}']]}
    ]}})
    await save(original.file)
    copyFileSync(join(output,'source.docx'),join(source,'table.docx'))
    writeFileSync(join(source,'source.txt'),'SKIP-THIS\nWelcome {{person}}')
    writeFileSync(join(source,'pages.pdf'),twoPages())
    const {items} = await read('list-files')
    const fixtures = [
      ['source.txt','text',['t1'],{}],
      ['table.docx','docx',['p1','c0.0.1'],{structure:true}],
      ['pages.pdf','pdf',['p2.0'],{pages:[1,2]}]
    ]
    for (const [name,format,selection,params] of fixtures) {
      const path = join(source,name)
      const before = digest(path)
      const handle = items.find(item=>item.name===name).handle
      const {result} = await read('inspect-'+format,{handle,params})
      assert.match(JSON.stringify(result),/SKIP-THIS/)
      if (format==='pdf') assert.equal(result.pages[1].page,2)
      if (format==='docx') assert.equal(result.tables[0].rows[0][1],'Welcome {{person}}')
      const request = {...config,handle,format,selection}
      const pending = await invoke('translate-file',request)
      assert.equal(pending.status,'waiting')
      assert.doesNotMatch(pending.review.arguments,/SKIP-THIS|Column|person|unused/)
      const answer = await approve(pending.approval)
      assert.equal(answer.status,'ok')
      assert.deepEqual(answer.data.items.map(row=>row.id),selection)
      assert.ok(answer.data.items.every(row=>row.status==='ok' && row.text.startsWith('欢迎')))
      const lines = answer.data.items.map(row=>row.text)
      if (format==='docx') {
        const copy = await read('prepare-docx',{name:'translation.docx',params:{blocks:[
          {type:'paragraph',text:lines[0]},{type:'table',rows:[['Edited',lines[1]]]}
        ]}})
        await save(copy.file)
        const path = join(output,copy.file.name)
        const opened = execFileSync('/usr/bin/textutil',['-convert','txt','-stdout',path],{env,cwd:root,encoding:'utf8'})
        assert.match(opened,/欢迎 {{person}}/)
        assert.match(opened,/Edited/)
        assert.doesNotMatch(opened,/SKIP-THIS/)
      } else {
        const text = format==='pdf'?'Page 2\n'+lines[0]:lines[0]
        const copy = await read('prepare-text',{name:name+'.txt',params:{text}})
        await save(copy.file)
        assert.equal(readFileSync(join(output,copy.file.name),'utf8'),format==='pdf'?'Page 2\n欢迎':'欢迎 {{person}}')
      }
      assert.equal(digest(path),before)
      if (format==='text') {
        const stale = await invoke('translate-file',request)
        writeFileSync(path,'changed')
        await assert.rejects(approve(stale.approval))
      }
      checks.set(path,digest(path))
      console.log('PASS inspect, selection, approved export, receipt digest, independent reopen and unchanged original',format)
    }
  }
  return {options:{resources:['source'],fileTokens},verify,retained}
}
