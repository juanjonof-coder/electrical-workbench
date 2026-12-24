// Directly exercise the workspace solver on a public reference case. No storage access.
(()=>{
 'use strict'
 const by=id=>document.getElementById(id)
 const group=document.querySelector('.choice'),buttons=group.querySelectorAll('button')
 const plot=by('plot')
 function svg(tag,attrs,parent,label){
  const e=document.createElementNS('http://www.w3.org/2000/svg',tag)
  for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v)
  if(label!=null)e.textContent=label
  parent.append(e)
  return e
 }
 // Same spherical camera as the pre-rendered Americas map. The image and
 // overlay share a 16:9 coordinate space, including during narrow-screen crops.
 const layer=document.querySelector('.routes'),nodes=document.querySelector('.nodes')
 function project(lat,lon){
  const rad=Math.PI/180,phi=17*rad,lambda=(lon+84)*rad
  const north=Math.sin(lat*rad),equator=Math.cos(lat*rad),along=equator*Math.cos(lambda)
  const z=north*Math.sin(phi)+along*Math.cos(phi),scale=205*Math.sqrt(5.5**2-1)/(5.5-z)
  return [568+scale*equator*Math.sin(lambda),226-scale*(north*Math.cos(phi)-along*Math.sin(phi))]
 }
 // Illustrative connections, not physical grid routes or live telemetry.
 const cities={
  Calgary:[51.045,-114.071], 'Los Angeles':[34.052,-118.244], Austin:[30.267,-97.743],
  'New York':[40.713,-74.006], 'Mexico City':[19.433,-99.133], 'Bogotá':[4.711,-74.072],
  'São Paulo':[-23.551,-46.633], Santiago:[-33.449,-70.669]
 }
 const points={}
 for(const [city,coords] of Object.entries(cities)){
  const [cx,cy]=points[city]=project(...coords)
  const mark=svg('g',{'data-city':city},nodes)
  svg('circle',{cx,cy,r:11,fill:'url(#pulse)',opacity:.81},mark)
  svg('circle',{cx,cy,r:4.1,stroke:'#ffdc93','stroke-width':.65},mark)
  svg('circle',{cx,cy,r:1.7,fill:'#fff9e7'},mark)
 }
 const paths=[
  ['Los Angeles','Calgary',-.36],['Calgary','New York',-.38],
  ['Los Angeles','Austin',-.25],['Austin','New York',-.28],
  ['Los Angeles','Mexico City',.22],['Austin','Bogotá',-.29],
  ['Mexico City','Bogotá',.23],['Bogotá','São Paulo',-.39],
  ['Bogotá','Santiago',.2],['Santiago','São Paulo',-.17]
 ]
 for(const [from,to,curve] of paths){
  const [x,y]=points[from],[u,v]=points[to]
  const d='M'+x+' '+y+'Q'+((x+u)/2-(v-y)*curve)+' '+((y+v)/2+(u-x)*curve)+' '+u+' '+v
  svg('path',{d,'data-from':from,'data-to':to},layer)
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const pulses=svg('g',{},nodes)
 function animate(){
  pulses.replaceChildren()
  if(reduced.matches)return
  ;[...layer.children].forEach((route,i)=>{
   const point=svg('g',{},pulses)
   svg('circle',{r:4.5,fill:'url(#pulse)'},point)
   svg('circle',{r:.78,fill:'#fff9d9'},point)
   svg('animateMotion',{path:route.getAttribute('d'),dur:(2.6+route.getTotalLength()/56)+'s',begin:(-1.23*i)+'s',repeatCount:'indefinite'},point)
  })
 }
 animate()
 reduced.addEventListener?.('change',animate)
 const base=Feeder33.solve(BifilarStudies,0)
 function show(n){
  const z=n?Feeder33.solve(BifilarStudies,n):base
  const x=i=>42+10.75*i,y=v=>9+(12.7-v)*98
  plot.replaceChildren()
  for(const v of [12.6,12.3,12,11.7,11.4]){
   svg('text',{x:1,y:y(v)+3},plot,v.toFixed(1))
   svg('line',{x1:42,x2:386,y1:y(v),y2:y(v),stroke:'#a2b7c930'},plot)
  }
  for(let i=0;i<=32;i+=4)svg('text',{x:x(i),y:157,'text-anchor':'middle'},plot,i+1)
  const path=values=>values.map((v,i)=>x(i)+','+y(v)).join(' ')
  if(n)svg('polyline',{points:path(base.volts),stroke:'#9bb3c4','stroke-dasharray':'3 3',opacity:.7},plot)
  svg('polyline',{points:path(z.volts),stroke:'#f7ca90','stroke-width':1.55},plot)
  z.volts.forEach((v,i)=>{
   const node=svg('circle',{cx:x(i),cy:y(v),r:i+1===z.at?4:2,fill:i+1===z.at?'#fff':'#f7ca90'},plot)
   svg('title',{},node,'Bus '+(i+1)+' · '+v.toFixed(4)+' kV')
  })
  by('loss').textContent=z.loss.toFixed(2)+' kW'
  by('min').textContent=z.min.toFixed(3)+' kV'
  by('locationId').textContent='Bus '+z.at
  by('implication').textContent=n?((1-z.loss/base.loss)*100).toFixed(1)+'% less loss than the original layout (dashed).':'Select another layout to compare it with the original.'
  by('openSwitch').textContent='Open switches · '+z.open.join(', ')
  by('study').href='hub.html?study=mesh&feeder='+n+'#powerStudies'
  for(const b of buttons)b.setAttribute('aria-pressed',String(+b.dataset.n===n))
 }
 for(const b of buttons)b.addEventListener('click',()=>show(+b.dataset.n))
 show(0)
 group.hidden=false
})()
