// Self-contained plant example with equal 0.8 lagging power factors.
// No stored project data or user preferences are loaded by this page.
(()=>{
 'use strict'
 const group=document.querySelector('.choice')
 const model=document.getElementById('model')
 const buttons=group.querySelectorAll('button')
 const rating=300
 function show(n){
  const demand=power(n*60,n*45,480).kva
  const percent=100*demand/rating
  document.getElementById('percent').textContent=percent+'%'
  document.getElementById('demand').textContent=demand+' kVA'
  document.getElementById('implication').textContent=(rating-demand)+' kVA below the transformer rating.'
  model.style.setProperty('--used',percent+'%')
  model.dataset.n=n
  for(const b of buttons)b.setAttribute('aria-pressed',String(+b.dataset.n===n))
 }
 for(const b of buttons)b.addEventListener('click',()=>show(+b.dataset.n))
 show(2)
 group.hidden=false
})()
