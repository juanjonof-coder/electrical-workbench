const $=id=>document.getElementById(id), fields={tag:['Source tag','MCC-01'],v:['Line voltage (V)',480,100,600],hp:['Motor rating (hp)',250,0.01,10000],load:['Shaft load (%)',100,1,100],motor:['Motor efficiency (%)',95,1,100],drive:['VFD efficiency (%)',97,1,100],pf:['True input PF',0.95,0.01,1],length:['Route length (ft)',350,0.01,100000]},keys=Object.keys(fields)
function calculate({v,hp,load,motor,drive,pf}){
 const shaft=hp*0.746*load/100,kw=shaft/(motor/100)/(drive/100),kva=kw/pf
 return {shaft,kw,kva,amps:kva*1000/(Math.sqrt(3)*v)}
}
function parse(raw){
 let m={},re={v:/(\d+(?:\.\d+)?)\s*(?:V|volts?)\b/i,hp:/(\d+(?:\.\d+)?)\s*hp\b/i,length:/(\d+(?:\.\d+)?)\s*(?:ft|feet)\b/i,tag:/\b(MCC[ -]?\d+[A-Za-z]?)\b/i}
 try{m=JSON.parse(raw)||{}}catch{for(const k in re){let a=[...raw.matchAll(new RegExp(re[k],'gi'))];if(a.length===1)m[k]=a[0][1]}}
 return Object.fromEntries(Object.keys(re).filter(k=>k==='tag'?/^MCC[ -]?\d+[a-z]?$/i.test(m[k]):Number(m[k])>=fields[k][2]&&Number(m[k])<=fields[k][3]).map(k=>[k,k==='tag'?String(m[k]):Number(m[k])]))
}
function run(){
$('inputs').innerHTML=keys.map(k=>{let [label,value,min,max]=fields[k];return '<label>'+label+'<input required id="'+k+'" value="'+value+'" '+(k==='tag'?'maxlength="14" pattern="[A-Za-z0-9 _\\-]+"':'type=number step=any min='+min+' max='+max)+'></label>'}).join('')+'<label class=wide>Route assignment<select id=segment><option>Unconfirmed</option><option>MCC to VFD</option><option>VFD to motor</option><option>Combined, split unknown</option></select></label>'
let cases=[]
try{cases=JSON.parse(localStorage.getItem('eew01'))||[]}catch{}
const fmt=x=>x.toFixed(2), val=()=>Object.fromEntries([...keys,'segment'].map(k=>[k,k==='tag'||k==='segment'?$(k).value:$(k).valueAsNumber]))
function update(){
 let ok=$('inputs').checkValidity()&&!!$('tag').value.trim(),x=val(),r=calculate(x)
 for(let id of ['pdf','save','review'])$(id).disabled=!ok
 $('mcc').textContent=x.tag;$('volts').textContent=ok?x.v+' V':'—';$('power').textContent=ok?x.hp+' hp':'—';$('route').textContent=ok?x.length+' ft route':'—'
 if(!ok){$('results').innerHTML='<strong class=warn>Check inputs</strong>';for(let k of ['issues','explain','report','count'])$(k).textContent='';return}
 $('results').innerHTML=[['Drive input',r.kw,'kW'],['Apparent load',r.kva,'kVA'],['Line current',r.amps,'A']].map(([s,n,u])=>'<div><small>'+s+'</small><b class=teal>'+fmt(n)+' <span>'+u+'</span></b></div>').join('')
 let notes=[...(x.segment==='Unconfirmed'||x.segment.startsWith('Combined')?[['Confirm route','Assign the '+x.length+' ft run to the drive input or output, or specify both lengths.']]:[]),['Feeder selection pending','Obtain the drive’s rated input current and terminal data. Estimated operating current does not establish cable or breaker size.'],['Tray and voltage drop pending','Confirm cable construction, impedance, installation conditions and available tray space. Check motor lead limits separately.'],['Upstream capacity pending','Compare against the existing MCC loads and bus rating. Verify available fault current and equipment ratings.']]
 $('count').textContent=notes.length+' open'
 $('issues').innerHTML=notes.map(([a,b],i)=>'<div class=issue><em>0'+(i+1)+'</em><div><strong>'+a+'</strong><br><small>'+b+'</small></div></div>').join('')
 $('explain').innerHTML='<p>Start at the motor shaft. Divide by each efficiency to include losses. True input power factor converts real power to apparent power. The last step assumes balanced three-phase input.</p><div class=eq>Shaft = '+x.hp+' × 0.746 × '+x.load/100+' = '+fmt(r.shaft)+' kW<br>Input = shaft ÷ '+x.motor/100+' ÷ '+x.drive/100+' = '+fmt(r.kw)+' kW<br>Apparent = input ÷ '+x.pf+' = '+fmt(r.kva)+' kVA<br>Current = kVA × 1000 ÷ (√3 × '+x.v+') = '+fmt(r.amps)+' A</div><p>Length affects impedance and voltage drop. It does not enter this load estimate. Calculations use unrounded intermediate values.</p>'
 $('report').innerHTML='<div class=label>EEW / 0.1　 •　 PRELIMINARY　 •　 '+new Date().toLocaleDateString()+'</div><h1>Pump feeder load estimate</h1><p id=origin></p><p>'+keys.map(k=>fields[k][0]+' = '+x[k]).join(' · ')+' · Route = '+x.segment+'</p><h2>Calculation basis</h2>'+$('explain').innerHTML+'<h2>Outstanding checks</h2>'+$('issues').innerHTML+'<p>Illustrative inputs. No NEC compliance, equipment selection or construction approval. Reference for motor power conversion: US DOE, Improving Motor and Drive System Performance.</p>'
 $('origin').textContent=$('status').textContent
}
function view(report){$('work').hidden=report;$('report').hidden=!report;$('design').classList.toggle('on',!report);$('review').classList.toggle('on',report)}
function set(x,n){$('inputs').reset();for(let k of [...keys,'segment'])if(x[k]!=null)$(k).value=x[k];$('status').textContent=n;view(false);update()}
function list(){
 $('cases').replaceChildren()
 cases.forEach((x,i)=>{let b=document.createElement('button');b.textContent='Case '+(i+1)+' · '+x.hp+' hp · '+fmt(calculate(x).amps)+' A';b.onclick=()=>set(x,'Saved case '+(i+1)+' · Unverified inputs');$('cases').append(b)})
 if(!cases.length)$('cases').textContent='No saved cases yet.'
}
$('save').onclick=()=>{cases.push(val());try{localStorage.setItem('eew01',JSON.stringify(cases));$('status').textContent='Case '+cases.length+' saved in this browser · Unverified inputs';list();update()}catch{cases.pop();alert('Browser storage unavailable.')}}
$('inputs').oninput=()=>{$('status').textContent='Edited case · Unverified inputs';update()}
$('design').onclick=()=>view(false);$('review').onclick=()=>view(true);$('pdf').onclick=()=>window.print()
$('reset').onclick=()=>set({},'Example project · Editable assumptions')
function detect(){let a=parse($('source').value);$('found').textContent=Object.keys(a).map(k=>fields[k][0]+' = '+a[k]).join(' · ')||'No unambiguous values detected.';$('apply').disabled=!Object.keys(a).length;$('promptBox').value='Extract the single motor circuit from this brief into JSON only, keys tag (MCC tag), hp (number), v (volts), length (feet). Omit ambiguous or missing values. Do not infer ratings. Brief: '+$('source').value}
$('openBrief').onclick=()=>{detect();$('brief').showModal()};$('close').onclick=()=>$('brief').close();$('source').oninput=detect
$('apply').onclick=()=>{set(parse($('source').value),'Brief applied · Check all example defaults');$('brief').close()}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('promptBox').value);$('copy').textContent='Copied'}catch{$('promptBox').select()}}
list();update()
}
if(typeof document!=='undefined')run()
else module.exports={calculate,parse}
