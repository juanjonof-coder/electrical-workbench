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
 await page.setViewportSize({width:360,height:812})
 const project={
  id:'handoff',name:'Handoff test',v:480,growth:10,spare:15,limit:80,factors:{C:1,I:.3,S:0},
  nodes:[{id:'B',kind:'MCC',tag:'MCC-1',frequency:60,volts:480,phases:3},
   {id:'G',kind:'Generator',tag:'DG-1',volts:480,phases:3,frequency:60,capacity:750,spec:{kwRated:600}},
   {id:'U',kind:'UPS',tag:'UPS-1',volts:480,phases:3,frequency:60,capacity:100,spec:{kwRated:90,eff:95}}],
  loads:[{id:'M',tag:'P-101',bus:'MCC-1',kw:110,split:100,unit:'kW',voltage:480,phase:3,eff:95,km:100,mpf:.87,type:'MOTOR',service:'C',s:100,w:90}],
  cables:[{id:'C',tag:'CBL-001',from:'B',to:'M',units:'A',multiplier:1.25,feet:310,ambient:35,family:'1C Cu',route:'Tray',sets:1,insulation:90,sourceTemp:75,loadTemp:75,cover:'Open',solidFeet:0,drop:'None',dropLimit:3,trial:'4/0',trayZ:{size:'4/0',family:'1C Cu',route:'Tray',r:.063,x:.052}}],
  powerStudies:{
   cable:{inputs:{cable:'C',der:100,start:920,startpf:.35,max:10,energy:'Fault current',ka:18,time:.2,k:143}},
   segments:{inputs:{cable:'C',sections:'tray 290 35 3 .063 .052\nflex 20 35 3 .063 .048'}},
   stages:{inputs:{step:900,path:1000,bypass:800,steps:'90 43.59 0 1\n115.79 65.6 765 .35',references:[{type:'record',label:'Equipment · DG-1',key:'G',fields:['line']}]}},
   battery:{inputs:{dc:210,age:1.25,temp:1.1,reserve:10,charge:30,standing:10,hours:10,returnFactor:1.15,capacity:240,dutyCycle:'30 40 .95 5',references:[{type:'record',label:'Equipment · UPS-1',key:'U',fields:['eff']}]}}
  }
 }
 project.devices={'["B","M"]':{type:'Breaker',unit:'LSI',model:'QA250',trip:250,curve:'Test A',ir:250,tr:10,ii:3000}}
 project.powerStudies.coord={inputs:{lo:250,hi:18000,margin:.2,scale:1,down:'200 10\n500 1.2\n1200 .24\n3000 .07\n20000 .035',up:'100 50\n600 4\n1500 .8\n5000 .37\n20000 .28'}}
 project.powerStudies.supports={inputs:{application:'Tray',barrier:4,limit:55,reserve:10,span:3,groups:'3 22 1.3 22 300\n1 39 4.2 8 280'}}
 project.powerStudies.raceway={inputs:{kind:'Tray',fill:35,depth:100,gap:10,between:25,sizes:'300 450 600 900'}}
 // Matching manual results in the standalone fixture are the baseline.
 Object.assign(project.powerStudies.segments.inputs,{limit:3,start:920,spf:.35,smax:10,ka:18,duration:.2,k:143})
 Object.assign(project.powerStudies.stages.inputs,{rated:750,engine:600})
 Object.assign(project.powerStudies.battery.inputs,{kw:90,kva:100})
 Object.assign(project.powerStudies.raceway.inputs,{reserve:10,barrier:4,mass:55,bundle:'3 22 1.3\n1 39 4.2'})
 const p=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2])):project
 const reload=async q=>page.evaluate(p=>localStorage.setItem('eew.projects.1',JSON.stringify({items:[p],idx:0})),q)
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('eew.projects.1')).items[0])
 const run=p.cables[0],load=p.loads[0],power=page.locator('#calculator'),cable=page.locator('#singleCable')
 const assertFit=async()=>ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth))
 const chooseLoad=async q=>{
  await page.goto(url+'hub.html?test=1#power')
  await reload(q)
  await choose(power,'Project')
  await power.getByLabel('Project source').selectOption(q.id)
  await power.getByLabel('Project record').selectOption('load:'+load.id)
  await power.getByText('Size cable →').click()
  await page.waitForURL('**#sizing')
  await cable.getByLabel('Project record').waitFor()
 }
 const field=k=>cable.locator('[data-param='+k+']')
 const params=()=>cable.locator('[data-param]').evaluateAll(els=>Object.fromEntries(els.map(e=>[e.dataset.param,[e.value,e.disabled]])))
 await chooseLoad(p)
 await field('distance').waitFor()
 const initial=await params()
 for(const [k,v] of Object.entries({distance:310,family:'1C Cu',ambient:35,multiplier:1.25,trial:'4/0',route:'Tray',r:.063,x:.052,basis:'factor'}))ok.deepEqual(initial[k],[String(v),true],k)
 const first=await cable.locator('.answer').innerText()
 ok.match(first,/200\.10[56]/)
 await assertFit()
 await cable.getByLabel('Project record').selectOption('run:'+run.id)
 ok.deepEqual(await params(),initial)
 ok.equal(await cable.locator('.answer').innerText(),first)
 console.log('Same fields and result via Power and saved run:',first.split('\n').slice(0,4))
 const q=structuredClone(p)
 q.cables.push({...run,id:'backup',tag:'Backup',multiplier:'',requiredA:210,ambient:38})
 await chooseLoad(q)
 ok.equal(await field('load').count(),0)
 await cable.getByLabel('Cable run').selectOption('backup')
 ok.equal(await field('basis').inputValue(),'direct')
 ok.equal(await field('requiredA').inputValue(),'210')
 await cable.getByLabel('Load case').selectOption('w')
 ok.equal(await field('ambient').inputValue(),'38')
 ok(Math.abs((await field('load').inputValue())/initial.load[0]-.9)<1e-5)
 ok.match(await cable.innerText(),/Winter trial only/)
 await assertFit()
 const broken=structuredClone(p)
 broken.cables[0].from='missing'
 await chooseLoad(broken)
 ok.equal(await field('load').count(),0)
 ok.match(await cable.innerText(),/Missing link/)
 await chooseLoad({...p,cables:[]})
 ok.equal(await field('distance').inputValue(),'')
 ok.match(await cable.innerText(),/No saved run/)
 console.log('Ambiguous routes, seasonal basis, direct amps, broken source and unsized load passed')
 const orig=structuredClone(p)
 const data=orig.powerStudies
 for(const k of ['limit','start','spf','smax','ka','duration','k'])delete data.segments.inputs[k]
 for(const k of ['rated','engine'])delete data.stages.inputs[k]
 for(const k of ['kw','kva'])delete data.battery.inputs[k]
 delete data.raceway.inputs.mass
 delete data.raceway.inputs.barrier
 await reload(orig)
 await page.goto(url+'app.html?project='+p.id+'&study=segments#studies')
 const a=page.locator('#studies'),pick=a.getByLabel('Study module')
 const param=k=>a.locator('[data-parameter='+k+']')
 const click=t=>a.getByRole('button',{name:t,exact:true}).click()
 await click('Review shared cable duty')
 await assertFit()
 await click('Link selected')
 for(const [k,v] of Object.entries({start:920,spf:.35,smax:10,limit:3,ka:18,duration:.2,k:143})){
  ok.equal(+await param(k).inputValue(),v,k)
  ok(await param(k).isDisabled())
 }
 ok.equal(await a.locator('.pwMetrics').count(),1,await a.innerText())
 await page.reload()
 ok.equal(await param('start').inputValue(),'920')
 await assertFit()
 for(const [id,fields] of [['stages',{rated:750,engine:600}],['battery',{kw:90,kva:100}]]){
  await pick.selectOption(id)
  await click('Review nameplate capacity')
  await assertFit()
  for(const k in fields)ok.equal(await param(k).inputValue(),'')
  await click('Confirm usable ratings')
  for(const k in fields){
   ok.equal(+await param(k).inputValue(),fields[k])
   ok(await param(k).isDisabled())
  }
  ok.equal(await a.locator('.pwMetrics').count(),1,await a.innerText())
  await assertFit()
 }
 await pick.selectOption('raceway')
 const reuse=async label=>{
  await a.getByLabel('Reuse project data').selectOption({label})
  await click('Link selected')
 }
 await reuse('supports · working inputs')
 for(const [k,v] of Object.entries({barrier:4,mass:55,reserve:10})){
  ok.equal(+await param(k).inputValue(),v)
  ok(await param(k).isDisabled())
 }
 await assertFit()
 await pick.selectOption('coord')
 await reuse('down · MCC-1 → P-101')
 await a.getByLabel('Case name').fill('Original')
 await click('Save case')
 await reuse('Saved curve · Original · down · MCC-1 → P-101')
 ok.equal(await a.locator('[data-readonly=down] tbody tr').count(),5)
 await assertFit()
 await page.reload()
 ok.equal(await a.locator('.pwMetrics').count(),1)
 const revised=await read()
 const recheck=await page.evaluate(({p,revised})=>{
  const A=BifilarStudies,calc=(p,id)=>A.run(id,p,p.powerStudies[id].inputs).metrics
  const comparisons={}
  for(const id of ['segments','stages','battery','coord','raceway']){
   const after=calc(revised,id)
   const before=calc(p,id)
   comparisons[id]=[before,after]
  }
  return comparisons
 },{p,revised})
 for(const [id,[before,after]] of Object.entries(recheck))ok.deepEqual(before,after,id)
 console.log('Cross-study duty, site rating confirmation, saved links and results passed')
 if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(revised,null,2))
 const breaker=revised.powerStudies.coord.inputs.references.find(r=>r.side==='down')
 revised.devices[breaker.key].ir=241
 await reload(revised)
 await page.reload()
 ok.match(await a.innerText(),/Device settings changed/)
 ok.equal(await a.locator('.pwMetrics').count(),0)
 if(revised.powerStudies.window){
  await pick.selectOption('window')
  ok.match(await a.innerText(),/Device settings changed/)
  await pick.selectOption('flash')
  ok.match(await a.innerText(),/Device settings changed/)
 }
 console.log('Tray reuse and saved device curve links passed. Changed settings stop dependent results.')
 const u=revised.nodes.find(n=>n.tag==='UPS-1')
 u.spec.kwRated=85
 revised.powerStudies.cable.inputs.time='0.31'
 await reload(revised)
 await page.reload()
 await pick.selectOption('battery')
 ok.match(await a.innerText(),/Nameplate changed/)
 ok.equal(await a.locator('.pwMetrics').count(),0)
 await pick.selectOption('segments')
 ok.equal(await param('duration').inputValue(),'0.31')
 revised.powerStudies.cable.inputs.cable='another'
 await reload(revised)
 await page.reload()
 await pick.selectOption('segments')
 ok.match(await a.innerText(),/same saved run/)
 ok.equal(await a.locator('.pwMetrics').count(),0)
 console.log('Nameplate changes, live updates and different cable rejection passed')
 ok.deepEqual(errors,[])
 }catch(e){console.error(e.stack);process.exitCode=1}finally{await browser?.close();server.close()}
})
