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
 const widths=[320,360,390,430,768,1024,1440]
 const go=async hash=>{await page.goto(url+'hub.html#'+hash);await page.waitForSelector('#'+(hash==='power'?'sheet':hash)+':visible')}
 const fit=async label=>{
  for(const width of widths){
   await page.setViewportSize({width,height:825})
   const over=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)
   ok(over<2,label+' overflows '+width+' by '+over)
  }
 }
 await go('power')
 const power=page.locator('#calculator'),mode=power.locator('.switcher')
 const value=k=>power.locator('[data-power='+k+']')
 const result=label=>power.locator('[data-reading="'+label+'"] strong').innerText()
 await value('kw').fill('800');await value('pf').fill('0.8')
 ok.equal(await result('Apparent'),'1,000.00')
 ok.equal(await result('Reactive'),'600.00')
 await value('v').fill('')
 ok.equal(await result('Line current'),'—')
 await value('v').fill('480')
 for(const k of ['kw','kva','amps','ratio','measured','pq','sq','qf','motor','hp','transformer']){
  await mode.selectOption(k)
  await fit(k)
  ok.equal(await power.locator('.wattsError').count(),0,k+' inputs')
 }
 await power.getByText('Reset',{exact:true}).click()
 await page.setViewportSize({width:360,height:820});
 await value('kw').fill('90');await value('pf').fill('.9')
 await value('ph').selectOption('Single-phase')
 ok.equal(await result('Line current'),'208.33')
 await value('ph').selectOption('Three-phase')
 await power.getByText('Size cable →').click()
 const box=page.locator('#singleCable'),input=k=>box.locator('[data-param='+k+']')
 await input('load').focus()
 ok(Math.abs(+await input('load').inputValue()-100000/(480*Math.sqrt(3)))<1e-9)
 await input('distance').fill('100')
 ok.equal(await input('load').inputValue(),'120.281')
 for(const family of ['1C Al','1C Cu']){
  await input('family').selectOption(family)
  ok.equal(await input('route').inputValue(),'Tray')
  for(const v of ['Tray spaced','Steel','Tray']){
   await input('route').selectOption(v)
   ok.equal(await box.locator('.answer.pending').count(),0)
  }
 }
 await fit('Tray')
 await page.setViewportSize({width:390,height:930})
 
 await box.locator('details.advanced summary').click()
 await input('trial').selectOption('2/0')
 await input('r').fill('.11')
 ok.equal(await box.locator('.answer.pending').count(),1)
 await input('x').fill('.05')
 ok.equal(await box.locator('.answer.pending').count(),0)
 await box.getByText('Add to worksheet').click()
 const row=page.locator('#cables [data-key=route]').first()
 ok.equal(await row.inputValue(),'Tray')
 ok.equal(await page.locator('#cables [aria-label="Tray x ohms per kft"]').inputValue(),'.05')
 await page.reload();ok.equal(await row.inputValue(),'Tray')
 ok.equal(await page.locator('#cables [aria-label="Tray x ohms per kft"]').inputValue(),'.05')
 await row.selectOption('Steel');await row.selectOption('Tray')
 ok.equal(await page.locator('#cables [aria-label="Tray x ohms per kft"]').inputValue(),'')
 await fit('worksheet')
 await go('powerStudies')
 const study=page.locator('#independentStudies')
 const param=k=>study.locator('[data-parameter='+k+']')
 await study.locator('select[aria-label="Study module"]').selectOption('transformer')
 await study.getByText('Try example',{exact:true}).click()
 await param('loadBasis').selectOption('kW + PF')
 await param('runningKw').fill('720')
 ok.match(await study.locator('.pwMetrics').innerText(),/800/)
 await study.getByText('Exit example').click()
 await study.locator('select[aria-label="Study module"]').selectOption('cable')
 await study.getByText('Try example',{exact:true}).click()
 await param('family').selectOption('1C Cu')
 await param('route').selectOption('Tray spaced')
 ok.match(await study.locator('.pwResult').innerText(),/tray factor|industrial ladder/)
 await param('traySize').selectOption('500')
 await param('trayR').fill('.032')
 await param('trayX').fill('.046')
 ok.match(await study.locator('.pwResult').innerText(),/Fixed trial only/)
 await param('route').selectOption('Tray')
 ok.equal(await param('traySize').inputValue(),'Auto')
 await fit('thermal')
 ok.deepEqual(errors,[])
 console.log('11 power modes, power → tray → persisted worksheet, thermal and transformer paths, seven viewport widths passed')
 }catch(e){console.error(e.stack);process.exitCode=1}finally{await browser?.close();server.close()}
})
