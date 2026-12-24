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
 const choose=async (root,text)=>root.locator('.bfModes').getByRole('button',{name:text,exact:true}).click()
for(const width of [360,320,390,768,820,1024,1440]){
 await page.setViewportSize({width,height:width>600?910:800})
 await page.goto(url+'index.html')
 await page.evaluate(()=>document.fonts.ready)
 ok.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
 for(const [i,v] of ['202.68','139.55','139.98'].entries()){
  await page.locator('[data-n="'+i+'"]').click()
  ok.equal(await page.locator('#loss').textContent(),v+' kW')
 }
 console.log(width,'layouts passed')
}
await page.locator('#study').click()
await page.waitForURL('**/hub.html*')
ok.match(await page.locator('#independentStudies .pwMetrics').innerText(),/139.97/)
ok.equal(errors.length,0)
for(const width of [320,375,768,1440]){
 await page.setViewportSize({width,height:810})
 await page.goto(url+'checks.html#mesh')
 ok.equal(await page.locator('#entries article').count(),27)
 ok.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
 ok(await page.locator('#mesh').isVisible())
 await page.fill('#find','relay')
 ok(await page.locator('#relay').isVisible())
 ok.equal(await page.locator('#mesh').isVisible(),false)
 await page.fill('#find','')
 if(width===375){
  await page.getByText('Edit the meshed case →').click()
  ok.match(await page.locator('#independentStudies .pwMetrics').innerText(),/123.29/)
 }
 console.log('Benchmark register, width',width)
}
ok.equal(errors.length,0)
 }catch(e){console.error(e.stack);process.exitCode=1}finally{await browser?.close();server.close()}
})

