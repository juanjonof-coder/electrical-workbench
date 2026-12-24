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
 // ABB Technical Guide No. 7, rev D §3.4, also checked in published-equipment.cjs.
 // https://library.e.abb.com/public/e555e5106a3c44e882f48b75a44f6807/Technical_guide_No_7_3AFE64362569_RevD_EN_lowres.pdf
 // Three-phase Schneider transformer example https://www.se.com/us/en/faqs/FA101694/
 // Source and target projects, schedule assumptions and corrections are test fixtures.
 const motor={id:'motor1',tag:'M37',unit:'kW',kw:37,phase:3,service:'C',type:'MOTOR',voltage:380,
  mpf:.85,mpfEntered:true,eff:93.1,effEntered:true,s:80,w:75,wu:1,su:.8,km:90,split:100}
 const p={id:'A',name:'Prior design',nodes:[{kind:'Transformer',id:'t1',tag:'T1',volts:208,phases:3,capacity:75,frequency:60}],
  loads:[motor],factors:{C:1,S:0,I:.3,WR:.1},growth:10,limit:80,spare:20}
 const q={id:'B',name:'New design',nodes:[],loads:[{...motor,mpf:.9,mpfEntered:false,eff:95,effEntered:false}],factors:p.factors,growth:0,spare:0}
 await page.goto(url+'index.html')
 await page.evaluate(items=>localStorage.setItem('eew.projects.1',JSON.stringify({items,idx:1})),[p,q])
 await page.setViewportSize({width:390,height:812})
 await page.goto(url+'app.html?project=B#loads')
 const panel=d=>page.locator('[data-asset-memory="'+d+'"] .blMemory')
 const learn=d=>panel(d).locator(':scope > summary').click()
 const item=(domain,label)=>panel(domain).locator('.blItem').filter({hasText:label})
 const press=(area,name)=>area.getByRole('button',{name,exact:true}).click()
 const button=page.getByLabel('Details row 1',{exact:true})
 const readLoad=()=>page.evaluate(()=>project().loads[0])
 const pf=page.getByLabel('Input PF row 1',{exact:true})
 const openLoad=async()=>{await button.click();await learn('load')}
 const history=await page.evaluate(()=>{
  const entries=[]
  for(const p of data.items.slice(0,2))BFAssetHistory(p,e=>entries.push({project:p.id,...e}))
  return entries
 })
 const find=(domain,project='A')=>history.find(e=>e.domain===domain&&e.project===project).values
 ok.deepEqual(find('load'),{mpf:.85,eff:.931,s:.8,w:.75,su:.8,wu:1,km:.9})
 ok.equal(find('load','B').mpf,undefined)
 ok.equal(find('load','B').eff,undefined)
 ok.deepEqual(find('project'),{growth:10,spare:20,limit:80})
 ok.deepEqual(find('equipment'),{volts:208,frequency:60,capacity:75})
 await openLoad()
 const mpf=item('load','Motor PF')
 await mpf.waitFor()
 ok.match(await mpf.innerText(),/Prior design/)
 ok.equal(+(await readLoad()).mpf,.9)
 ok.equal(await panel('load').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
 // The worksheet's transparent grid buttons must not hide the white Use label.
 ok(await mpf.locator('.blUse').evaluate(el=>{
  const {backgroundColor,color}=getComputedStyle(el)
  return backgroundColor!=='rgba(0, 0, 0, 0)'&&backgroundColor!==color
 }),'Check load list action contrast')
 await press(mpf,'Use 0.85')
 await press(item('load','Efficiency'),'Use 0.931')
 const current=await page.evaluate(()=>grid[0].result.installed.amps)
 ok.equal(+(await readLoad()).eff,93.1)
 ok.equal(+(await readLoad()).mpf,.85)
 ok(Math.abs(current-71)<.05)
 console.log('ABB 37 kW · 380 V · '+current.toFixed(4)+' A after two explicit choices')
 await page.evaluate(()=>document.getElementById('undo').click())
 ok.equal(+(await readLoad()).eff,95)
 ok.equal(+(await readLoad()).mpf,.85)
 await openLoad()
 await panel('load').getByText('Remember a value',{exact:true}).click()
 await press(panel('load').locator('.blLearnRow').filter({hasText:'Motor PF'}),'Remember')
 await mpf.getByText('Your correction',{exact:true}).waitFor()
 await pf.fill('0.9')
 await page.getByLabel('Rating row 1',{exact:true}).fill('50')
 ok.equal(await mpf.count(),0)
 await page.getByLabel('Rating row 1',{exact:true}).fill('37')
 await page.getByLabel('V row 1',{exact:true}).fill('480')
 ok.equal(await mpf.count(),0)
 await page.getByLabel('V row 1',{exact:true}).fill('380')
 await page.locator('#projects').selectOption('0')
 await pf.fill('0.88')
 await page.locator('#projects').selectOption('1')
 await page.reload()
 await openLoad()
 await mpf.getByText('Your correction',{exact:true}).waitFor()
 await press(mpf,'Use 0.85')
 ok.equal(+(await readLoad()).mpf,.85)
 await press(mpf,'Forget')
 await mpf.getByRole('button',{name:'Use 0.88'}).waitFor()
 await press(mpf,'Dismiss')
 ok.equal(await mpf.count(),0)
 console.log('Load matching, Undo, preference over revised data, forgetting and dismissal passed')
 await page.setViewportSize({width:1280,height:880})
 await page.evaluate(()=>editNode())
 const box=panel('equipment')
 ok.equal(await box.isVisible(),false)
 await page.locator('#typeField').fill('Transformer')
 await learn('equipment')
 await press(item('equipment','Output voltage'),'Use 208')
 await press(item('equipment','Capacity'),'Use 75')
 ok.equal(await page.locator('#componentForm [name=capacity]').inputValue(),'75')
 ok.equal(await page.locator('#componentForm [name=volts]').inputValue(),'208')
 ok.equal(await page.evaluate(()=>project().nodes.length),0)
 await page.locator('#componentForm [name=phases]').selectOption('1')
 ok.equal(await box.locator('.blItem').count(),0)
 await page.locator('#closeNode').click()
 await page.evaluate(()=>editNode())
 ok.equal(await box.count(),1)
 await page.locator('#typeToggle').click()
 await page.locator('#typeList [role=option]').filter({hasText:'MCC'}).first().click()
 await learn('equipment')
 ok.equal(await box.locator('.blItem').count(),0)
 await page.locator('#closeNode').click()
 await page.evaluate(()=>edit('criteria'))
 await learn('project')
 await press(item('project','Growth contingency'),'Use 10')
 ok.equal(await page.locator('#form [name=growth]').inputValue(),'10')
 await page.locator('#form [name=sheetBasis]').selectOption('workbook')
 ok.equal(await panel('project').locator('.blItem').count(),0)
 await page.locator('#cancel').click()
 ok.equal(await page.evaluate(()=>project().growth),0)
 ok.deepEqual(errors,[])
 console.log('Transformer example, phase and kind changes, project basis and cancelling passed')
 }catch(e){console.error(e.stack);process.exitCode=1}finally{await browser?.close();server.close()}
})
