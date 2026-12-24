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
 const nodes=document.querySelector('.nodes')
 for(const [cx,cy] of [[492,192],[532,124],[677,131],[606,156],[645,241],[714,251]]){
  svg('circle',{cx,cy,r:10,fill:'url(#pulse)',opacity:.75},nodes)
  svg('circle',{cx,cy,r:4.3,stroke:'#ffdd99','stroke-width':.6},nodes)
  svg('circle',{cx,cy,r:1.7,fill:'white'},nodes)
 }
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
  for(let i=1;i<=6;i++){
   const beacon=svg('circle',{r:4,fill:'url(#pulse)'},nodes)
   svg('animateMotion',{path:by('leg'+i).getAttribute('d'),dur:(4+i/2)+'s',begin:-i+'s',repeatCount:'indefinite'},beacon)
  }
 }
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
