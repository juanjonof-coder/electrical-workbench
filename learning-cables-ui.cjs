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
 const C=require('./cables.js')
 // Snyder E426, Example 11. Same test conditions as published-wiring-ui.
 // https://electrical-engineering-portal.com/res/res4/Voltage-drop-calculations-guidance.pdf#page=51
 const run={...C.make([]),tag:'C1',voltage:480,load:150,pf:.8,feet:500,multiplier:1.25,
   family:'1C Cu',route:'Steel',ambient:40,dropLimit:2.5,trial:'4/0'}
 const source={id:'snyder',name:'Snyder E426',v:480,nodes:[],loads:[],cables:[run]}
 const history=(cables)=>{
  const entries=[]
  C.cableHistory({...source,cables},e=>entries.push(e))
  return entries
 }
 const [s]=history([run])
 ok.deepEqual(s.context,{family:'1C Cu',route:'Steel',units:'A'})
 ok.equal(s.values.distanceM,152.4)
 ok.deepEqual(Object.keys(s.values).sort(),['ambient','distanceM','dropLimit','feet','load','multiplier','pf','voltage'])
 // Reject a trial outside the drop limit, malformed records, unresolved links and duplicates.
 for(const change of [{trial:'3/0'},{to:'bogus'},{ambient:-1},{sets:0},{drop:'Changed'},{units:'HP out'},
   {voltage:601},{pf:4},{requiredA:150},{id:''},{tag:''},{family:'Bad'},{load:0}]){
  ok.deepEqual(history([{...run,...change}]),[])
 }
 ok.deepEqual(history([run,{...run,id:'other',tag:'c1'}]),[])
 ok.deepEqual(history([run,{...run,tag:'other'}]),[])
 // DOE Motor Systems Assessment Training, slide 13. The cable is a study fixture.
 // https://www.energy.gov/sites/prod/files/2013/11/f4/webcast_2009-0319_motor_master_tool.pdf#page=13
 const motor={...run,units:'HP out',load:150,voltage:460,pf:.8613,efficiency:.9447,trial:'Auto'}
 ok.equal(history([motor])[0].values.efficiencyPct,94.47)
 const setup={id:'linked',name:'Motor study',v:480,nodes:[{id:'B',kind:'MCC',tag:'MCC-1',frequency:60,volts:480,phases:3}],
  loads:[{id:'M',tag:'P-101',bus:'MCC-1',kw:110,split:100,unit:'kW',voltage:480,phase:3,eff:95,km:100,mpf:.87,type:'MOTOR',service:'C',s:100,w:90}],
  cables:[{...run,id:'L',from:'B',to:'M',trial:'Auto',feet:310,ambient:35,route:'Tray'}]}
 const save=p=>page.evaluate(p=>localStorage.setItem('eew.projects.1',JSON.stringify(p)),p)
 const memory=root=>root.locator('[data-learn="cable"]')
 const item=(root,label)=>memory(root).locator('.blItem').filter({hasText:label})
 const click=(root,name)=>root.getByRole('button',{name,exact:true}).click()
 const open=async root=>{
  await memory(root).locator(':scope > summary').click()
  await memory(root).getByText('Manage learning').waitFor()
 }
 await page.setViewportSize({width:360,height:840})
 await page.goto(url+'hub.html#sizing')
 await save({items:[source,setup],idx:0})
 const linked=await page.evaluate(p=>{const a=[];window.BFCableHistory(p,row=>a.push(row.values));return a},setup)
 ok.equal(linked[0].ambient,35)
 for(const k of ['load','voltage','pf','from','to','trial','trayZ'])ok(!Object.hasOwn(linked[0],k))
 const cable=page.locator('#singleCable'),input=k=>cable.locator('[data-param='+k+']')
 const ambient='Ambient (°C)',length='One-way length'
 await input('family').selectOption('1C Cu')
 await input('route').selectOption('Steel')
 await open(cable)
 await item(cable,ambient).getByText(/Snyder E426/).waitFor()
 ok.equal(await input('ambient').inputValue(),'30')
 ok.equal(await input('load').inputValue(),'')
 ok.equal(await input('distance').inputValue(),'')
 for(const [label,value] of [[length,'500'],[ambient,'40'],['Max. voltage drop','2.5'],['Load multiplier','1.25'],['Power factor','0.8'],['Running load','150']]){
  await click(item(cable,label),'Use '+value)
 }
 ok.match(await cable.locator('.answer').innerText(),/4\/0 AWG/)
 ok.match(await cable.locator('.answer').innerText(),/10\.52/)
 await input('lengthUnit').selectOption('m')
 ok.equal(await input('distance').inputValue(),'152.4')
 await item(cable,length).getByText('152.4 · matches').waitFor()
 await cable.locator('details.advanced summary').click()
 await input('ambient').fill('37')
 await click(item(cable,ambient),'Remember 37')
 await item(cable,ambient).getByText('Your correction').waitFor()
 await input('route').selectOption('Tray')
 ok.doesNotMatch(await item(cable,ambient).innerText(),/Your correction/)
 ok.equal(await input('ambient').inputValue(),'37')
 await page.reload()
 await input('family').selectOption('1C Cu')
 await input('route').selectOption('Steel')
 await open(cable)
 await click(item(cable,ambient),'Use 37')
 ok.equal(await input('ambient').inputValue(),'37')
 ok.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('eew.projects.1')).items),[source,setup])
 ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 // A saved run is read-only. A new run from a linked load can use layout
 // corrections without unlocking its voltage, current, PF or source records.
 const unrun={...setup,id:'new-run',name:'Motor study without run',cables:[]}
 await save({items:[source,setup,unrun],idx:0})
 await click(cable,'Project')
 await cable.getByLabel('Project source').selectOption(setup.id)
 await cable.getByLabel('Project record').selectOption('run:L')
 ok(await input('distance').isDisabled())
 ok.equal(await memory(cable).count(),0)
 await cable.getByLabel('Project source').selectOption(unrun.id)
 await cable.getByLabel('Project record').selectOption('load:M')
 await input('family').selectOption('1C Cu')
 await input('route').selectOption('Steel')
 await open(cable)
 for(const [key,label] of [['voltage','Line voltage'],['load','Running load'],['pf','Power factor']]){
  ok(await input(key).isDisabled())
  ok.equal(await item(cable,label).count(),0)
 }
 await click(item(cable,ambient),'Use 37')
 ok.equal(await input('ambient').inputValue(),'37')
 ok.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('eew.projects.1')).items),[source,setup,unrun])
 console.log('PASS Cable learning | Snyder 4/0, DOE efficiency, linked exclusions, unit conversion, personal override and isolation')
 const next={...source,id:'review',name:'Cable review',cables:[{...run,id:'F',ambient:30},{...run,id:'G',tag:'C2',ambient:32}]}
 await save({items:[source,next],idx:1})
 const rows=page.locator('#cables'),cell=(k,i=0)=>rows.locator('[data-key='+k+']').nth(i)
 await page.goto(url+'app.html?project=review#cables')
 await cell('ambient',1).waitFor()
 await open(rows)
 await cell('ambient',1).fill('38')
 await cell('feet',1).focus()
 await item(rows,ambient).getByText('38 → 37').waitFor()
 await click(item(rows,ambient),'Use 37')
 ok.equal(await cell('ambient',1).inputValue(),'37')
 ok.equal(await cell('ambient').inputValue(),'30')
 await page.locator('#undo').click()
 ok.equal(await cell('ambient',1).inputValue(),'38')
 await open(rows)
 await click(item(rows,ambient),'Forget')
 ok.match(await item(rows,ambient).innerText(),/1 matching project · Snyder E426/)
 ok.doesNotMatch(await item(rows,ambient).innerText(),/Cable review/)
 await click(item(rows,ambient),'Dismiss')
 ok.equal(await item(rows,ambient).count(),0)
 await page.goto(url+'hub.html#worksheet')
 await cell('family').selectOption('1C Cu')
 await cell('route').selectOption('Steel')
 await open(rows)
 // The review project can now contribute. Suppressing 40 must not promote 38.
 ok.match(await item(rows,ambient).innerText(),/No consensus/)
 ok.equal(await item(rows,ambient).getByRole('button',{name:/^Use/}).count(),0)
 await click(item(rows,length),'Use 500')
 ok.equal(await cell('feet').inputValue(),'500')
 ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 ok.equal(errors.length,0)
 console.log('PASS Cable learning | active row, Undo, project exclusion, dismissal, standalone worksheet and phone width')
 }catch(e){console.error(e.stack);process.exitCode=1}finally{await browser?.close();server.close()}
})
