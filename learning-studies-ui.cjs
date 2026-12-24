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
 // Reuse published-network.cjs source data, with synthetic project names and
 // illustrative planning targets. No customer assets or field data required.
 const feeder=require('./feeder33').inputs(0) // Baran & Wu 33-bus feeder
 const project=id=>({id,name:'Study '+id,v:480,nodes:[],loads:[],factors:{C:1,I:.3,S:0},powerStudies:{}})
 const source=project('prior'),target=project('working')
 const tx={id:'T',tag:'T',kind:'Transformer',capacity:75,inlet:480,phases:3,volts:208,frequency:60,
  spec:{maker:'Schneider Electric',model:'EE75T3H',z:3.7}}
 source.nodes.push(tx)
 source.powerStudies={
  mesh:{cases:[{name:'Published base',inputs:feeder}]},
  // Schneider Electrical Installation Guide Fig A12, 150 kVA × 0.46
  transformer:{inputs:{asset:'T',loadBasis:'kVA',ph:3,hv:480,lv:208,rated:75,kva:69,limit:80,cool:100,growth:0,spare:0}},
  flash:{inputs:{volts:480,hz:'60',config:'VCB',selPath:'Confirmed',stageCheck:'Confirmed',optVerified:'Confirmed',
   timing:'Manual',t1:.09,t2:.12,evidence:'Private source'}},
  coord:{inputs:{coordMode:'SEL-751 pair',selSame:'Confirmed',margin:.3,selDown:'Device',references:[{fields:['margin']}]}},
  relay:{inputs:{relayMode:'SEL-751',selSignal:'Phase',selProof:'Confirmed',selRatio:100,selDial:4,selPickup:5}},
  motor:{inputs:{pf:2,shaft:-1,hz:60,bound:['hz']}},
  demand:{inputs:{inheritPlanning:['growth','spare'],growth:12,spare:8}},
  drive:{inputs:{driveMode:'DC link',brakeKW:81,dcMF:5,eff:90}},
  ground:{inputs:{mode:'Grid',volts:4160,area:2000}}
 }
 target.powerStudies.mesh={inputs:{...feeder,volts:''}}
 await page.goto(url+'hub.html?study=transformer#powerStudies')
 const db=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('eew.projects.1')))
 await page.evaluate(items=>localStorage.setItem('eew.projects.1',JSON.stringify({items,idx:1})),[source,target])
 const history=await page.evaluate(source=>{
  const results=[];window.BFStudyHistory(source,row=>results.push(row));return results
 },source)
 const historyFor=(id,mode='advanced')=>history.find(r=>r.context.study===id&&r.context.mode===mode)?.values
 ok.deepEqual(historyFor('transformer'),{kva:69,limit:80,cool:100})
 ok.deepEqual(historyFor('transformer','quick'),{kva:69,limit:80})
 ok.deepEqual(historyFor('mesh'),{volts:12660})
 ok.deepEqual(historyFor('flash'),{volts:480})
 ok.deepEqual(historyFor('drive'),{dcMF:5})
 ok.deepEqual(historyFor('ground'),{area:2000})
 for(const id of ['coord','relay','motor','demand'])ok(!history.some(r=>r.context.study===id),id)
 console.log('Linked, inherited, invalid, hidden and protective inputs excluded')
 const learn=area=>area.locator('[data-learn="study"]')
 const open=async area=>{
  const panel=learn(area)
  await panel.locator(':scope > summary').click()
  await panel.locator('.blHead').first().waitFor()
  return panel
 }
 const hub=page.locator('#independentStudies'),form=hub.locator('[data-parameter=kva]')
 const use=(panel,v)=>panel.getByRole('button',{name:'Use '+v,exact:true}).click()
 await choose(hub,'Quick')
 let panel=await open(hub)
 ok.equal(await hub.locator('[data-quick=kva]').inputValue(),'')
 await use(panel,69);await use(panel,80)
 ok.match(await hub.locator('.pwMetrics').innerText(),/86\.25/)
 await choose(hub,'Advanced');panel=await open(hub)
 ok.equal(await form.inputValue(),'69')
 await form.fill('70')
 await panel.getByRole('button',{name:'Remember 70',exact:true}).click()
 await page.reload()
 panel=await open(hub)
 ok.equal(await form.inputValue(),'')
 const ph=hub.locator('[data-parameter=ph]')
 await ph.evaluate(el=>el.closest('details').open=true)
 await ph.selectOption('1')
 ok.doesNotMatch(await panel.innerText(),/Your correction/)
 await ph.selectOption('3')
 await use(panel,70)
 ok.equal(await form.inputValue(),'70')
 await hub.locator('[data-parameter=loadBasis]').selectOption('kW + PF')
 panel=await open(hub)
 ok.doesNotMatch(await panel.innerText(),/Your correction/)
 ok.deepEqual((await db()).items,[source,target])
 console.log('Quick result, advanced feedback, reload, method isolation and read-only source passed')
 await page.goto(url+'app.html?project=working&study=mesh#studies')
 const app=page.locator('#studies'),volts=app.locator('[data-parameter=volts]')
 panel=await open(app)
 ok.equal(await volts.inputValue(),'')
 await use(panel,12660)
 ok.match(await app.locator('.pwMetrics').innerText(),/202\.67713/)
 ok.equal(+(await db()).items.find(p=>p.id==='working').powerStudies.mesh.inputs.volts,12660)
 await page.reload()
 ok.equal(await volts.inputValue(),'12660')
 ok.match(await app.locator('.pwMetrics').innerText(),/202\.67713/)
 console.log('Baran & Wu base feeder recovered 12,660 V and recalculated 202.68 kW loss after reload')
 for(const mode of ['Quick','Advanced','Project']){
  await choose(app,mode)
  const checked=await app.evaluate(async area=>{
   const pick=area.querySelector('[aria-label="Study module"]')
   const ids=[...pick.options].map(o=>o.value)
   const refresh=()=>new Promise(resolve=>requestAnimationFrame(resolve))
   for(const id of ids){
    const selector=area.querySelector('[aria-label="Study module"]')
    selector.value=id;selector.dispatchEvent(new Event('change',{bubbles:true}))
    const panel=()=>area.querySelector('[data-learn="study"]')
    if(!panel())throw Error('Missing Learning in '+id)
    panel().open=true;panel().bfRefresh()
    await refresh()
    if(!panel().querySelector('.blHead')||panel().querySelector('.blStatus').textContent)throw Error('Invalid panel in '+id)
    if(document.documentElement.scrollWidth>innerWidth)throw Error('Overflow in '+id)
    area.querySelector('.pwBar button').click()
    if(panel())throw Error('Example exposed personal learning in '+id)
    area.querySelector('.pwBar button').click()
   }
   return ids.length
  })
  ok.equal(checked,27)
  console.log(mode,checked,'modules render personal learning and isolate sample cases')
 }
 ok.deepEqual(errors,[])
 }catch(e){console.error(e.stack);process.exitCode=1}finally{await browser?.close();server.close()}
})
