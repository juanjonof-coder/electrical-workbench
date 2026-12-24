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
 const area=page.locator('#independentStudies')
 const f=k=>area.locator('[data-parameter='+k+']')
 const visit=id=>page.goto(url+'hub.html?study='+id+'&vendor=1#powerStudies')
 const result=()=>area.locator('.pwResult').innerText()
 const D=require('./engineering.js')
 const expect=async re=>{
  ok.match(await result(),re)
  ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),'overflow')
 }
 for(const width of [320,390,1440]){
  await page.setViewportSize({width,height:840})
  for(const id of ['flow','mesh']){
   await visit(id)
   await expect(/Overlap kWh\s+0.25/)
   await expect(/Braking review\s+HOLD/)
   await expect(/-45.7499/)
   await f('groupSink').fill('70')
   await expect(/Combined absorption budget exceeded/)
   await area.getByRole('checkbox',{name:'Lift B'}).click()
   await expect(/Returned kW\s+50/)
   await expect(/Braking review\s+Screen only/)
   await area.getByRole('checkbox',{name:'Lift A'}).click()
   await expect(/Choose one or more/)
   await f('driveCase').selectOption('Motoring')
   await expect(/Loss kW/);ok.doesNotMatch(await result(),/Returned kW/)
  }
  await visit('drive&event=dc')
  await expect(/Time to ceiling ms\s+6.13889/)
  await f('dcMF').fill('10')
  await expect(/Not reached/)
  await visit('generator&event=steps')
  await expect(/Steps on hold\s+0/)
  await f('genGap').fill('0.1')
  ok.doesNotMatch(await result(),/Trace review\s+Screen only/)
  await visit('generator')
  await f('genTest').selectOption('Cummins 600DFGB')
  await expect(/2,944/)
  await f('testEvent').selectOption('Full load off')
  await expect(/17.7/)
  await visit('generator&event=prototype')
  await expect(/600DFGB/)
  await expect(/Voltage dip %/)
  await visit('battery&event=variable')
  await expect(/Required strings\s+3.1418/)
  await visit('battery&event=bypass')
  await expect(/Bypass review\s+Screen only/)
  await visit('battery')
  await f('lhrSheet').selectOption('Confirm revision')
  await expect(/Confirm the Leoch/)
  await f('lhrSheet').selectOption('2026-06-11 · V1.0')
  await expect(/202.6464/)
  await f('dischargeMode').selectOption('Variable load')
  await expect(/Limiting section/)
  await f('upsCheck').selectOption('Galaxy VS bypass · 480 V')
  await expect(/Bypass review/)
  await expect(/160.375/)
  await f('bypassSystem').selectOption('4-wire WYE')
  await f('bypassNeutralA').fill('10')
  await expect(/Nominal neutral A/)
  await f('bypassSystem').selectOption('3-wire WYE')
  await expect(/Synchronized transfer unconfirmed/)
  await f('bypassSync').selectOption('In sync')
  await expect(/Bypass review\s+Screen only/)
  await f('bypassV').fill('485')
  await expect(/Synchronized transfer unconfirmed/)
  await visit('flash')
  await expect(/2.25846/)
  await f('mtzSpeed').selectOption('Fast')
  await expect(/HOLD/);ok.doesNotMatch(await result(),/Max cal/)
  await f('mtzPath').selectOption('Confirmed')
  await expect(/Maximum break ms\s+30/)
  await f('bf').fill('15')
  await expect(/HOLD/);ok.doesNotMatch(await result(),/Max cal/)
  console.log(width,'screens, data entry, confirmations and gating passed')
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
 Object.assign(p,{id:'vendor47',name:'QA plant',v:480,kva:1500,links:[],cables:[]})
 Object.assign(p.nodes[3].spec,{maker:'ABB',model:'ACS880-11-124A-5',inputA:100,outputA:96})
 p.nodes.push({...structuredClone(p.nodes[3]),id:'V2',tag:'V2'})
 p.loads.push({...structuredClone(p.loads[0]),bus:'V2',id:'M2',tag:'M2'})
 p.impedances[D.edges(p).at(-1).id]={mode:'Manual',r:2,x:3}
 p.nodes[4].capacity=150
 Object.assign(p.nodes[4].spec,{maker:'Schneider Electric',model:'Galaxy VS',kwRated:150,minutes:15})
 const bus=edges[2].to.id
 p.devices={['local'+bus]:{type:'Breaker',unit:'LSI',poles:3,model:'MTZ2 H1',interrupt:65,frame:800,trip:800,ii:1600,volts:480}}
 await page.evaluate(p=>localStorage.setItem('eew.projects.1',JSON.stringify({items:[p],idx:0})),p)
 const app=page.locator('#studies'),field=k=>app.locator('[data-parameter='+k+']')
 const study=async id=>{await page.goto(url+'app.html?project=vendor47&study='+id+'#studies');await app.getByLabel('Study module').waitFor()}
 await page.setViewportSize({width:360,height:810})
 const values=()=>app.locator('.pwResult').innerText()
 await study('drive')
 for(const [drive,motor,kw,name] of [['V','M',50,'First'],['V2','M2',40,'Second']]){
  await field('asset').selectOption(drive)
  await field('driveMode').selectOption('Regeneration')
  await field('brakeBasis').selectOption('AC return')
  ok.equal(await field('regenModel').inputValue(),'124A-5')
  ok.equal(await field('load').inputValue(),motor)
  for(const [k,v] of Object.entries({brakeKW:kw,brakeA:82,brakeSec:60,returnPF:.98,sinkKW:52})){
   await field(k).fill(String(v));await field(k).blur()
  }
  ok.match(await values(),/Returned kWh/)
  await app.getByLabel('Case name').fill(name)
  await app.getByRole('button',{name:'Save case',exact:true}).click()
  ok(await app.getByLabel('Saved inputs').locator('option').allTextContents().then(arr=>arr.includes(name)))
 }
 await field('driveMode').selectOption('DC link')
 await page.reload()
 await field('driveMode').selectOption('Regeneration')
 ok.equal(await field('asset').inputValue(),'V2')
 ok.match(await values(),/Returned kWh/)
 for(const id of ['flow','mesh']){
  await study(id)
  await field('driveCase').selectOption('Saved braking')
  for(const name of ['First','Second'])await app.getByRole('checkbox',{name,exact:true}).click()
  ok.match(await values(),/Confirm the combined AC/)
  await field('groupSink').fill('90')
  await field('groupSink').blur()
  ok.match(await values(),/Returned kW\s+90/)
  await page.reload()
  ok.match(await values(),/Overlap kWh\s+1.5/)
  ok.match(await values(),/Combined margin kW\s+0/)
  console.log(id,'two named drives + UPS and reload passed')
 }
 await study('battery')
 await field('upsCheck').selectOption('Galaxy VS bypass · 480 V')
 await field('upsFrom').selectOption('P')
 await field('bypassSystem').selectOption('3-wire WYE')
 await field('upsBand').selectOption('3')
 for(const [k,v] of Object.entries({bypassV:480,bypassHz:60,bypassKA:35})){
  await field(k).fill(String(v));await field(k).blur()
 }
 await field('bypassSync').selectOption('In sync')
 ok.match(await values(),/Bypass review\s+Screen only/)
 await page.reload()
 ok.match(await values(),/Output kW\s+40/)
 ok.match(await values(),/Interval min\s+15/)
 ok.match(await values(),/Bypass review\s+Screen only/)
 await study('flash')
 await field('bus').selectOption(bus)
 await field('timing').selectOption('MTZ2 H1')
 await field('mtzSpeed').selectOption('Standard')
 for(const [k,v] of Object.entries({gap:32,distance:609.6,width:610,height:610,depth:254})){
  await field(k).fill(String(v));await field(k).blur()
 }
 await field('mtzPath').selectOption('Confirmed')
 ok.match(await values(),/Maximum break ms\s+50/)
 await page.reload()
 ok.match(await values(),/Maximum break ms\s+50/)
 await page.evaluate(()=>{
  const state=JSON.parse(localStorage.getItem('eew.projects.1'))
  Object.values(state.items[0].devices)[0].ii=2000
  state.items[0].loads[1].kw=46
  localStorage.setItem('eew.projects.1',JSON.stringify(state))
 })
 await page.reload()
 ok.match(await values(),/HOLD/)
 ok.doesNotMatch(await values(),/Max cal/)
 await study('battery')
 ok.match(await values(),/Output kW\s+46/)
 ok.match(await values(),/Bypass review\s+HOLD/)
 console.log('Project-linked UPS loads, MTZ2 main, reload and reconfirmation after edits passed')
 ok.deepEqual(errors,[])
 }catch(e){console.error(e.stack);process.exitCode=1}finally{await browser?.close();server.close()}
})

