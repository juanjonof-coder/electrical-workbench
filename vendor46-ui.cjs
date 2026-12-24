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
 const D=require('./engineering.js')
 for(const width of [360,1440]){
  await page.setViewportSize({width,height:850})
  const area=page.locator('#independentStudies')
  const field=k=>area.locator('[data-parameter='+k+']')
  const metrics=async(area,re)=>{
   const box=area.locator('.pwResult')
   const text=await box.innerText()
   ok.match(text,re)
   ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),'screen overflow '+width)
  }
  for(const [id,re] of Object.entries({coord:/Minimum interval s/,generator:/958/,battery:/207.9792/,drive:/55.29/})){
   await page.goto(url+'hub.html?study='+id+'&vendor=1#powerStudies')
   await metrics(area,re)
   if(id==='generator'){
    await field('genTest').selectOption('Cummins 125DGDK')
    await field('testEvent').selectOption('Full load off')
    await metrics(area,/Voltage rise/)
    await field('genTest').selectOption('Generac SD350')
    await metrics(area,/968/)
   }
   if(id==='battery'){
    await field('strings').fill('3')
    await metrics(area,/HOLD/)
    await field('batteryModel').selectOption('Leoch LHR12360W')
    await metrics(area,/W\/block/)
   }
   if(id==='coord'){
    await field('downLaw').selectOption('Sepam 20 SIT')
    await metrics(area,/Minimum interval s/)
    await field('coordMode').selectOption('MicroLogic 5.0P / 6.0P')
    await metrics(area,/Delay at 6 Ir/)
    await field('mlDelay').selectOption('Minimum')
    await field('mlShort').selectOption('Yes')
    await metrics(area,/Delay at 6 Ir/)
    await field('coordMode').selectOption('Eaton LGS + QBHW')
    await metrics(area,/3.432/)
    await field('branchFault').fill('14.401')
    await metrics(area,/HOLD/)
   }
   if(id==='drive'){
    await field('brakeBasis').selectOption('AC return')
    ok.equal(await field('genEff').count(),0)
    await field('sinkKW').fill('59')
    await metrics(area,/HOLD/)
    await field('driveMode').selectOption('Motoring')
    ok.equal(await field('brakeA').count(),0)
   }
   console.log(width,id,'passed')
  }
 }
const node=(tag,kind,parent,spec={})=>({id:tag,tag,kind,parent,spec,volts:480,phases:3,frequency:60,sccr:65})
const spec={linePF:.98,eff:95,reverse:'No backfeed',reverseRef:'Synthetic test case only'}
const load={unit:'kW',voltage:480,phase:3,km:100,service:'C',w:100,s:100,mpf:.9,pf:.95}
const p={nodes:[{...node('U','Utility','',{ka:15,xr:12}),volts:13800},
 {...node('T','Transformer','U',{z:5.75,xr:8,tap:0}),inlet:13800,capacity:1500},
 node('B','MCC','T'),node('V','VFD','B',{...spec,eff:97}),node('P','UPS','B',{...spec,chargeKW:2})],
 loads:[{...load,id:'M',tag:'M',bus:'V',kw:75,type:'MOTOR',eff:94,split:100},
 {...load,id:'D',tag:'D',bus:'P',kw:40,type:'STATIC',split:0}],impedances:{},factors:{C:1,S:0,I:.3}}
const edges=D.edges(p)
for(const e of edges.slice(1))p.impedances[e.id]={mode:'Manual',r:2,x:3}
 Object.assign(p,{id:'vendor46',name:'QA plant',v:480,kva:1500,links:[],cables:[]})
 Object.assign(p.nodes[3].spec,{maker:'ABB',model:'ACS880-11-124A-5',inputA:100,outputA:96})
 await page.evaluate(p=>localStorage.setItem('eew.projects.1',JSON.stringify({items:[p],idx:0})),p)
 const app=page.locator('#studies')
 const f=k=>app.locator('[data-parameter='+k+']')
 const visit=async id=>{await page.goto(url+'app.html?project=vendor46&study='+id+'#studies');await app.getByLabel('Study module').waitFor()}
 await page.setViewportSize({width:360,height:810})
 await visit('drive')
 await f('asset').selectOption('V')
 await f('driveMode').selectOption('Regeneration')
 ok.equal(await f('regenModel').inputValue(),'124A-5')
 ok.equal(await f('load').inputValue(),'M')
 for(const [k,v] of Object.entries({brakeKW:50,brakeA:82,brakeSec:60,returnPF:.98,sinkKW:52})){
  await f(k).fill(String(v));await f(k).blur()
 }
 const result=()=>app.locator('.pwResult').innerText()
 ok.match(await result(),/Returned kWh/)
 for(const id of ['flow','mesh']){
  await visit(id)
  await f('driveCase').selectOption('Linked braking')
  ok.match(await result(),/Returned kW/)
  await page.reload()
  ok.match(await result(),/Returned kW/)
  await f('driveCase').selectOption('Motoring')
  ok.doesNotMatch(await result(),/Returned kW/)
  ok.match(await result(),/Loss kW/)
  console.log(id,'Linked ABB drive + UPS, reload and normal state passed')
 }
 ok.deepEqual(errors,[])
 }catch(e){console.error(e.stack);process.exitCode=1}finally{await browser?.close();server.close()}
})

