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
 const near=(v,e,t=.005)=>ok(Number.isFinite(+v)&&Math.abs(+v-e)<=t,v+' vs '+e+' ± '+t)
 const enter=async (m,values)=>{
  await mode.selectOption(m)
  for(const [k,v] of Object.entries(values))await value(k).fill(String(v))
 }
 // Eaton guide SA02607001E, fig 3, boring mill. 75 kvar derived for a sinusoidal load.
 // Use 480 V to exercise all equivalent pairs. The guide does not specify its voltage.
 // https://www.eaton.com/content/dam/eaton/products/low-voltage-power-distribution-controls-systems/power-factor-corrections/portfolio/eaton-pfc-guide-plant-engineer-SA02607001E.pdf
 const kw=100,kva=125,pf=.8,q=75,a=125000/(Math.sqrt(3)*480)
 for(const [m,x] of Object.entries({kw:{kw,pf},kva:{kva,pf},amps:{a,pf},ratio:{kw,kva},measured:{kw,a},pq:{kw,q},sq:{kva,q},qf:{q,pf}})){
  await enter(m,{...x,v:480})
  for(const [label,n] of [['Active',kw],['Apparent',kva],['Reactive',q],['Line current',a],['Power factor',pf]])near(await result(label),n)
 }
 await value('wave').selectOption('Leading')
 near(await result('Reactive'),-75)
 await value('wave').selectOption('Distorted')
 ok.equal(await power.locator('.wattsError').count(),1)
 await value('wave').selectOption('Lagging')
 console.log('PASS Eaton mill | eight power input pairs, leading load and distorted-load rejection')
 // DOE Motor Systems Assessment Training, slide 13. 0.10 A allowance for rounded HP
 // conversion and nameplate data. No attempt to derive performance at partial load.
 // https://www.energy.gov/sites/prod/files/2013/11/f4/webcast_2009-0319_motor_master_tool.pdf#page=13
 for(const [m,x] of [['hp',{hp:150}],['motor',{shaft:111.9}]]){
  await enter(m,{...x,pf:.8613,eff:94.47,v:460})
  near(await result('Line current'),172.61,.1)
 }
 console.log('PASS DOE | motor hp and shaft kW at 460 V')
 // EC&M transformer conductor examples. Printed currents rounded to whole amps.
 // https://www.ecmweb.com/content/article/21119802/transformer-calculations-and-the-nec
 await enter('transformer',{kva:45,v:208,hv:480,pf:''})
 near(await result('Primary'),54,.5)
 near(await result('Secondary'),125,.5)
 ok.equal(await result('Active'),'—')
 console.log('PASS EC&M | 45 kVA primary and secondary currents with no PF')
 // Snyder E426, Example 11. Derive apparent power for the 150 A feeder at 480 V.
 // https://electrical-engineering-portal.com/res/res4/Voltage-drop-calculations-guidance.pdf#page=51
 await enter('kva',{kva:150*480*Math.sqrt(3)/1000,pf:.8,v:480})
 await power.getByText('Size cable →').click()
 const box=page.locator('#singleCable'),input=k=>box.locator('[data-param='+k+']')
 await box.locator('details.advanced summary').click()
 near(await input('load').inputValue(),150)
 await input('family').selectOption('1C Cu')
 await input('route').selectOption('Steel')
 for(const [k,v] of Object.entries({distance:500,ambient:40,dropLimit:2.5,multiplier:1.25}))await input(k).fill(String(v))
 const answer=box.locator('.answer')
 ok.match(await answer.innerText(),/4\/0 AWG/)
 ok.match(await answer.innerText(),/10\.52/)
 await input('trial').selectOption('3/0')
 ok.match(await answer.innerText(),/12\.26/)
 ok.match(await answer.innerText(),/Trial outside limits/)
 await input('trial').selectOption('4/0')
 await box.getByText('Add to worksheet').click()
 const trial=page.locator('#cables [data-key=trial]').first()
 ok.equal(await trial.inputValue(),'4/0')
 await page.reload()
 ok.equal(await trial.inputValue(),'4/0')
 await fit('worksheet')
 console.log('PASS Snyder | power → cable → worksheet, rejecting 3/0, retaining 4/0')
 // Holt, 2026 NEC vol 1, fig 310-44. Supplement the printed example with 75 °C terminals.
 // https://www.mikeholt.com/instructor2/img/product/pdf/1769018196.pdf#page=16
 await go('powerStudies')
 const study=page.locator('#independentStudies'),param=k=>study.locator('[data-parameter='+k+']')
 await study.getByLabel('Study module').selectOption('segments')
 await study.getByText('Try example',{exact:true}).click()
 await param('wire').selectOption('3/0')
 await study.getByText('Paste rows',{exact:true}).click()
 await param('sections').fill('nipple 2 30 5 .079 .052')
 await study.getByText('Replace rows',{exact:true}).click()
 const path=study.getByLabel('Route sections row 1 Path')
 ok.equal(await path.inputValue(),'nipple')
 ok(await study.getByLabel('Route sections row 1 CCC').isEnabled())
 ok.match(await study.locator('.pwMetrics').innerText(),/200/)
 ok.match(await study.locator('.pwResult').innerText(),/225/)
 await fit('short raceway')
 await path.selectOption('flex')
 ok.match(await study.locator('.pwMetrics').innerText(),/180/)
 await path.selectOption('nipple')
 await study.getByLabel('Route sections row 1 Length').fill('2.1')
 ok.equal(await study.locator('.pwMetrics').count(),0)
 ok.deepEqual(errors,[])
 console.log('PASS Holt | 24-inch exception, terminals, conservative flex, oversize rejection')
 // DOE motor-system guide, text following Fig. 8-17. The centrifugal fan's 50%
 // speed case requires 1/8 of 50 hp shaft power. Model only the common shaft-to-line
 // power conversion, not the fan or pump curve. A unit drive efficiency lets the
 // motor input represent the supplied combined efficiency. HP rounds to tenths.
 // https://www.energy.gov/sites/default/files/2014/04/f15/amo_motors_guidebook_web.pdf#page=115
 await page.goto(url+'pump.html')
 const pump=async params=>{
  for(const [key,v] of Object.entries(params))await page.locator('#inputs #'+key).fill(String(v))
  return page.locator('#results b').evaluateAll(bs=>bs.map(b=>parseFloat(b.textContent)))
 }
 for(const [eff,hp] of [[84,7.4],[92,6.8]]){
  const [kw]=await pump({hp:50,load:12.5,drive:100,motor:eff})
  near(kw/.746,hp,.055)
 }
 // Same DOE 150 hp full-load motor as above with ideal, lossless drive.
 const [,,amps]=await pump({hp:150,load:100,v:460,motor:94.47,drive:100,pf:.8613})
 near(amps,172.61,.1)
 ok.deepEqual(errors,[])
 console.log('PASS DOE | pump feeder shaft-to-line conversion at two combined efficiencies, lossless drive current')
 }catch(e){console.error(e.stack);process.exitCode=1}finally{await browser?.close();server.close()}
})
