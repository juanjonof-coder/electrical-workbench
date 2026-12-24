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
 const page=await browser.newPage(),errors=[]
 page.setDefaultTimeout(4500)
 page.on('pageerror',e=>{errors.push(e);console.log('pageerror',e.message)})
 for(const [path,selector] of [['hub.html#powerStudies','#independentStudies'],['app.html#studies','#studies']]){
  await page.goto(url+path)
  const area=page.locator(selector),pick=area.getByLabel('Study module')
  const opts=await pick.locator('option').evaluateAll(items=>items.map(e=>e.value))
  ok.equal(opts.length,27)
  for(const id of opts){
   await pick.selectOption(id)
   await area.getByText('Try example',{exact:true}).click()
   if(!await area.locator('.pwMetrics').count())throw Error(id+' '+await area.locator('.pwResult').innerText())
   for(const width of [320,360,390,430,768,844,1024,1280]){
    await page.setViewportSize({width,height:820})
    const bad=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)
    ok(bad<2,id+' @'+width+' overflow '+bad)
   }
   const choose=async(k,v)=>area.locator('[data-parameter='+k+']').selectOption(v)
   const numbers=async()=>{ok(await area.locator('.pwMetrics').count(),id+' '+await area.locator('.pwResult').innerText())}
   if(id==='coord'){
    ok.equal(await area.locator('.pwPlot').count(),1)
    await area.locator('[data-parameter=margin]').fill('1')
    ok.match(await area.locator('.pwMetrics').innerText(),/HOLD/)
   }
   if(id==='flash'){
    const input=k=>area.locator('[data-parameter='+k+']')
    const txt=()=>area.locator('.pwMetrics').innerText()
    ok.match(await txt(),/12.70466/)
    await input('bf').fill('40')
    ok.match(await txt(),/HOLD/)
    await input('bf').blur()
    await choose('timing','Curve')
    await numbers()
    await choose('config','VOA')
    ok.equal(await input('width').count(),0)
    await choose('config','VCB')
    await choose('bus',{label:'MCC-1'})
    await choose('timing','Manual')
    ok.match(await txt(),/HOLD/)
    await choose('bus','')
    await choose('timing','Curve')
    await numbers()
   }
   if(id==='supports'){
    await choose('application','Conduit');await numbers()
   }
   if(id==='branch'){
    await choose('application','VFD');await numbers()
    await choose('series','Tested series')
    ok.equal(await area.locator('[data-parameter=parentIR]').count(),1)
   }

   if(id==='transformer'){
    await choose('asset','TX-1')
    ok.equal(await area.locator('[data-parameter=hv]').isDisabled(),true)
    await choose('bus',{label:'TX-1'});await numbers()
    await choose('op',{label:'Generator transfer'});await numbers()
   }
   if(id==='flow'){
    await choose('op',{label:'Generator transfer'});await numbers()
    ok.match(await area.locator('.pwResult').innerText(),/GEN-1/)
   }
   if(id==='cable'){
    await choose('energy','Let-through I²t');await numbers()
    await choose('family','1C Al');await numbers()
   }
   if(id==='sequence'){
    await choose('bus',{label:'MCC-1'});await numbers()
    await choose('op',{label:'Generator transfer'});await numbers()
   }
   if(id==='ground')for(const mode of ['Grid','Solid','Ungrounded','Resistance']){await choose('mode',mode);await numbers()}
   if(id==='motor'||id==='drive'){await choose('load','P1');await numbers()}
   if(id==='generator'){await choose('asset','GEN-1');await numbers()}
   if(id==='raceway'){await choose('kind','Conduit');await numbers()}
   if(id==='transformer'){
    await page.setViewportSize({width:360,height:790})
    await page.waitForTimeout(350)
    await page.screenshot({path:'/tmp/mobile'+selector.slice(1)+'.png'})
    await page.setViewportSize({width:1280,height:820})
   }
   if(id==='sequence'||id==='transformer')await page.screenshot({path:'/tmp/'+selector.slice(1)+id+'.png'})
   await area.getByText('Exit example').click()
  }
  console.log(path,opts.length+' examples and '+opts.length*8+' widths passed')
  await pick.selectOption('ground')
  await area.locator('[data-parameter=mode]').selectOption('Solid')
  for(const [key,n] of Object.entries({volts:480,rsum:3,xsum:4})){
   const field=area.locator('[data-parameter='+key+']');await field.fill(String(n));await field.press('Tab')
  }
  ok.match(await area.locator('.pwMetrics').innerText(),/166.27/)
  await area.getByLabel('Case name').fill('G-01')
  await area.getByText('Save case',{exact:true}).click()
  const field=area.locator('[data-parameter=volts]')
  await field.fill('600');await field.press('Tab')
  await area.getByText('Compare with saved inputs',{exact:false}).click()
  const compare=area.locator('details table')
  await compare.waitFor()
  ok.match(await compare.innerText(),/207.84/);ok.match(await compare.innerText(),/166.27/)
  if(selector==='#studies'){await page.reload();ok.equal(await field.inputValue(),'600')}
  await area.getByLabel('Saved inputs').selectOption('0')
  ok.equal(await field.inputValue(),'480')
  await area.locator('[data-parameter=mode]').selectOption('Resistance')
  for(const [key,n] of Object.entries({hz:60,cap:0.3,target:5,time:10,resistors:'50 60 70'})){
   const field=area.locator('[data-parameter='+key+']');await field.fill(String(n));await field.press('Tab')
  }
  ok.match(await area.locator('.pwMetrics').innerText(),/55.425/)
  await pick.selectOption('transformer')
  for(const [key,n] of Object.entries({kva:875,limit:80,cool:95,growth:12,spare:10,ratings:'1000 1500 2000'})){
   const field=area.locator('[data-parameter='+key+']');await field.fill(String(n));await field.press('Tab')
  }
  ok.match(await area.locator('.pwMetrics').innerText(),/1,500/)
  console.log(path,'case save, comparison, recall, new HRG and transformer inputs passed')
  // Link a saved maximum clearing envelope to both arc-current cases.
  const fill=async obj=>{
   for(const [k,v] of Object.entries(obj)){
    const f=area.locator('[data-parameter='+k+']')
    if(await f.evaluate(e=>e.tagName==='TEXTAREA')){
     const box=area.locator('[data-sheet='+k+']')
     await box.getByText('Paste rows',{exact:true}).click()
     await f.fill(String(v))
     await box.getByText('Replace rows',{exact:true}).click()
    }else{await f.fill(String(v));await f.press('Tab')}
   }
  }
  await pick.selectOption('coord')
  await fill({lo:2000,hi:40000,margin:.2,down:'1000 1\n50000 .02',up:'1000 2\n50000 .4'})
  await area.getByLabel('Case name').fill('Curve 40')
  await area.getByText('Save case',{exact:true}).click()
  await pick.selectOption('flash')
  await area.locator('[data-parameter=timing]').selectOption('Curve')
  await area.locator('[data-parameter=tcCase]').selectOption('Curve 40')
  await fill({volts:480,bf:45,gap:32,width:610,height:610,depth:254,distance:609.6,portion:1})
  ok.match(await area.locator('.pwResult').innerText(),/28.793/)
  if(selector==='#studies'){
   await page.reload();ok.match(await area.locator('.pwResult').innerText(),/28.793/)
  }
  await area.locator('[data-parameter=bf]').fill('0.2')
  ok.equal(await area.locator('.pwMetrics').count(),0)
  console.log(path,'coordination to arc link and out-of-range suppression passed')
 }
 await page.goto(url+'viewport.html')
 await page.locator('#check').click()
 await page.waitForFunction(()=>document.querySelector('#result').value.includes('checks ·'),null,{timeout:90000})
 const result=await page.locator('#result').innerText()
 console.log(result);ok.match(result,/No page overflow/)
 ok.equal(errors.length,0)
 }catch(e){console.error(e.stack);process.exitCode=1}finally{await browser?.close();server.close()}
})

