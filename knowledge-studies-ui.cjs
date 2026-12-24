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
 await page.goto(url+'hub.html#powerStudies')
 const refs=await page.evaluate(()=>BFVendorData.filter(x=>x.example).map(x=>x.example))
 const ids=await page.evaluate(()=>evidence.map(x=>x.id))
 ok.equal(ids.length,27)
 await page.evaluate(()=>localStorage.setItem('eew.projects.1',JSON.stringify({items:[{id:'a',name:'Testing',v:480,nodes:[],loads:[],powerStudies:{}}],idx:0})))
 for(const width of [360,1440]){
  await page.setViewportSize({width,height:850})
  const check=async id=>{
   await page.waitForSelector('.bkInline[data-topic="'+id+'"]:visible')
   const trace=page.locator('.bkInline[data-topic="'+id+'"]:visible').first()
   await trace.locator('summary').first().click()
   ok((await trace.textContent()).includes('Limits · '),id)
   ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' at '+width)
  }
  for(const mode of ['Advanced','Quick','Project']){
   await page.goto(url+(mode==='Project'?'app.html?project=a&study=assets#studies':'hub.html?study=assets&mode='+mode.toLowerCase()+'#powerStudies'))
   for(const id of ids){
    await page.locator('select[aria-label="Study module"]:visible').selectOption(id)
    await check(id)
   }
   console.log('PASS',width,mode,ids.length)
  }
  for(const ref of refs){
   await page.goto(url+ref)
   await check(new URL(page.url()).searchParams.get('study'))
   ok(await page.locator('.pwCard').innerText().then(s=>s.includes('Example')),ref)
  }
  console.log('PASS',width,refs.length,'manufacturer links')
 }
 ok.deepEqual(errors,[])
 }catch(e){console.error(e.stack);process.exitCode=1}finally{await browser?.close();server.close()}
})
