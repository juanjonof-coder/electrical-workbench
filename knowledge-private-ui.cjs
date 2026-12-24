// Run in an isolated browser against a temporary, loopback-only development server.
const {chromium}=require('playwright'),ok=require('node:assert/strict'),fs=require('node:fs')
const {createServer}=require('node:http')
const server=createServer((req,res)=>{
 const file=req.url.split('?')[0].slice(1)||'index.html'
 if(!/^[a-zA-Z0-9.-]+$/.test(file)||!fs.existsSync(file)){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',({'js':'application/javascript',html:'text/html',css:'text/css',svg:'image/svg+xml',webp:'image/webp',woff:'font/woff'})[file.split('.').at(-1)]||'application/octet-stream')
 res.end(fs.readFileSync(file))
})
server.listen(0,'127.0.0.1',async()=>{
 let browser
 try{
 const url='http://127.0.0.1:'+server.address().port+'/'
 browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox']})
 const page=await (await browser.newContext()).newPage(),errors=[]
 page.setDefaultTimeout(4500)
 page.on('pageerror',e=>{errors.push(e);console.log('pageerror',e.message)})
 // Synthetic fixtures only. No actual project, code or private documents in this file.
 const pack=value=>require('node:zlib').gzipSync(JSON.stringify(value)).toString('base64')
 const fake='<img src="/probe" onerror="window.remote=1">'
 const doc={id:'A',title:'Relay SEL-751 fixture',edition:'R1',category:'Equipment'}
 const tx={id:'B',title:'Transformer fixture',edition:'R2',category:'Sizing'}
 const image='UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEAAUAmJaQAA3AA/v89WAAAAA=='
 const file={...doc,pages:[{key:'one',section:'1.0 Input test',text:'51P1P\nPhase overcurrent\nThree lines'}],
  tables:[{title:'Trip data',page:1,columns:['Delay','Code'],state:'review-only',
   rows:Array.from({length:217},(_,i)=>[i,'Row '+i])}]}
 const stub={...tx,warning:'Metadata only',tables:[]}
 const archive={docs:[doc,tx],files:{A:pack(file),B:pack(stub)},images:{one:image}}
 const html='<script>window.remote=2</script><script type="application/json" id="payload">'+JSON.stringify(archive)+'</script>'
 const host=page.locator('#private-data')
 const load=async()=>{
  await page.goto(url+'index.html')
  await page.addScriptTag({url:url+'knowledge-private.js'})
  await page.evaluate(()=>{
   const root=document.createElement('div')
   root.id='private-data'
   document.body.replaceChildren(root)
   window.updates=0
   BFPrivate.mount(root,()=>window.updates++).open=true
  })
  await page.waitForFunction(()=>!document.querySelector('#private-data button').disabled)
 }
 const press=(s)=>host.getByRole('button',{name:s,exact:true}).click()
 const result=host.getByRole('status')
 const pick=async(raw,name='private.json')=>{
  await host.locator('input[type=file]').setInputFiles({name,mimeType:name.endsWith('.html')?'text/html':'application/json',buffer:Buffer.from(raw)})
  await page.waitForFunction(()=>/Cannot read|Review the/.test(document.querySelector('#private-data [role=status]').textContent))
 }
 const save=async()=>{
  await press('Save selected in this browser')
  await page.waitForFunction(()=>/Saved |No changes/.test(document.querySelector('#private-data [role=status]').textContent))
 }
 const stats=()=>page.evaluate(()=>BFPrivate.stats())
 const search=(...args)=>page.evaluate(args=>BFPrivate.search(...args),args)
 const data=(...args)=>page.evaluate(args=>BFPrivate.table(...args),args)
 const hits=[]
 page.on('request',r=>{if(!r.url().startsWith(url)||r.url().includes('probe'))hits.push(r.url())})
 await page.setViewportSize({width:320,height:760})
 await load()
 await page.evaluate(()=>localStorage.setItem('eew.projects.1','untouched'))
 const calls=[]
 const request=r=>calls.push(r.url())
 page.on('request',request)
 await pick(html,'Electrical-Tables-v2.html')
 ok.deepEqual(await stats(),[])
 await press('Select none')
 ok(await host.getByRole('button',{name:'Save selected in this browser'}).isDisabled())
 await press('Select all');await save()
 ok.equal((await stats()).length,2)
 ok.equal(await page.evaluate(()=>window.updates),1)
 ok.equal(await page.evaluate(()=>window.remote),undefined)
 ok.deepEqual(calls,[])
 page.off('request',request)
 await load()
 const [tab]=await search('Delay','coord',1,0,false)
 ok(tab.private&&tab.id.startsWith('private-'))
 ok.equal(tab.kind,'Private table')
 ok.equal(tab.table.rows.length,0)
 ok.equal(tab.table.total,217)
 ok.equal(tab.image,true)
 ok.equal((await search('SEL-751 51P1P','relay'))[0].table.rows[0][1],'51P1P')
 ok.equal((await search('51P1P','transformer')).length,0)
 ok.equal((await search('Transformer'))[0].kind,'Private source')
 ok.equal((await search('Delay'))[0].table.rows.length,100)
 ok.deepEqual((await data(tab.id,'',200,100)).rows.at(-1),['216','Row 216'])
 ok.deepEqual((await data(tab.id,'roW 139')).rows,[['139','Row 139']])
 ok.equal((await search('SEL-751 row 139','relay',10,0,false))[0].matchRow,140)
 ok.equal((await page.evaluate(i=>BFPrivate.image(i,1),tab.id)),'data:image/webp;base64,'+image)
 ok.equal(await page.evaluate(i=>BFPrivate.image(i,3),tab.id),null)
 ok.equal(await page.evaluate(async()=> (await BFPrivate.search('SEL-751','',1)).total),2)
 ok.notEqual((await search('SEL-751','',1,1))[0].id,tab.id)
 console.log('PASS private tables · consent, gzip, reload, filtering, page search, images, pagination and offline access')
 await pick(JSON.stringify(archive))
 ok.equal(await host.locator('input:checked').count(),0)
 await press('Cancel import')
 await pick(JSON.stringify({title:fake,id:'extension',tables:[{title:fake,columns:['X'],rows:[[fake],[null],[false],[0]]}]}))
 await save()
 ok.equal(await host.locator('img').count(),0)
 const [x]=await search('onerror')
 ok.deepEqual(x.table.rows,[[fake],['—'],['false'],['0']])
 ok.equal(x.url,undefined)
 ok.equal((await stats()).length,3)
 for(const broken of ['<img src="/probe" onerror="window.remote=1">','{"docs":[]}',JSON.stringify({docs:[doc],files:{}})]){
  await pick(broken)
  ok.match(await result.innerText(),/Cannot read/)
 }
 for(const invalid of [
  {...archive,files:{...archive.files,B:'invalid gzip'}},
  {...archive,images:{one:Buffer.from(fake).toString('base64')}},
  {...archive,files:{...archive.files,A:pack({...file,tables:[{columns:['1'],rows:[['x','y']]}]})}},
  {...archive,files:{...archive.files,B:pack({...stub,tables:[{columns:['1'],rows:[[{bad:true}]]}]})}}
 ]){
  await pick(JSON.stringify(invalid));await press('Select all');await save()
  ok.match(await result.innerText(),/No changes/)
  ok.equal((await stats()).length,3)
  ok.equal((await data(tab.id)).rows.length,100)
 }
 await pick(JSON.stringify({...archive,files:{...archive.files,A:pack({...file,tables:[]})}}))
 await host.locator('input[type=checkbox]').first().check()
 await save()
 ok.equal((await stats()).length,3)
 ok.equal((await search('Delay')).length,0)
 ok.equal(await page.evaluate(i=>BFPrivate.image(i,1),tab.id),null)
 await press('Remove all private collections')
 await press('Cancel')
 ok.equal((await stats()).length,3)
 await press('Remove all private collections')
 await press('Confirm removal')
 await page.waitForFunction(()=>document.querySelector('#private-data [role=status]').textContent.startsWith('Removed'))
 await load()
 ok.deepEqual(await stats(),[])
 ok.equal(await page.evaluate(()=>localStorage.getItem('eew.projects.1')),'untouched')
 ok.deepEqual(hits,[])
 ok.deepEqual(errors,[])
 console.log('PASS private tables · standalone and archive JSON, script isolation, malformed inputs, atomic replacement, deletion and project isolation')
 }catch(e){console.error(e.stack);process.exitCode=1}finally{await browser?.close();server.close()}
})
