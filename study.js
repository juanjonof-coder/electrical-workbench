// Synthetic training project. No source rows, names or site identifiers.
function sampleSwitchgear(){
 const p={name:'Switchgear test · 480 V',v:480,growth:10,spare:0,factors:{...serviceDefaults,_workbook:true},links:[],nodes:[],loads:[],demoVersion:24}
 function add(tag,kind,rating,parent,bus){
  const n={tag,kind,volts:480,phases:3,id:crypto.randomUUID(),busAmps:rating}
  if(parent){n.parent=parent.tag;parent.sections[n.id]=bus}
  if(kind==='Switchgear'){
   n.sections={}
   n.buses=(parent?['Main']:['Left','Right']).map(id=>({id,name:id+' bus',rating}))
  }
  p.nodes.push(n)
  return n
 }
 const root=add('SWGR-01','Switchgear',4000)
 const feeders=[]
 for(let i=0;i<12;i++){
  const side=i<6?'Left':'Right'
  if(i===4||i===10){
   const sub=add(i===4?'SWGR-02':'SWGR-03','Switchgear',1600,root,side)
   for(let j=0;j<(i===4?2:1);j++)feeders.push(add('PANEL-'+(feeders.length+1),'Panelboard',800,sub,'Main'))
  }else feeders.push(add('MCC-'+String(i+1).padStart(2,'0'),'MCC',1200,root,side))
 }
 // Match rounded seasonal P and Q targets with two independent synthetic PF groups per bus.
 const targets=[[1392.77045,528.00314,1394.16426,528.49393],[833.5506,404.9832,837.30067,406.28112]]
 for(let k=0;k<2;k++){
  const subset=k?feeders.slice(7):feeders.slice(0,7)
  const [p0,q0,p1,q1]=targets[k]
  const count=k?120:145
  for(let i=0;i<count;i++){
   const reactive=i%2
   const n=reactive?Math.floor(count/2):Math.ceil(count/2)
   const base=reactive?q0/.75:p0-q0/.75,peak=reactive?q1/.75:p1-q1/.75
   const increase=peak>base
   const kw=(increase?peak:base)/n
   const duty=increase?base/peak:1
   p.loads.push(loadRow({tag:'LOAD-'+String(p.loads.length+1).padStart(3,'0'),description:'Synthetic load',bus:subset[i%subset.length].tag,kw,pf:reactive?.8:1,su:duty,wu:duty},480))
  }
 }
 return p
}
function openExample(){
 history.replaceState(null,'','#distribution')
 let idx=data.items.findIndex(p=>p.demoVersion===24)
 if(idx<0)idx=data.items.push(sampleSwitchgear())-1
 data.idx=idx;prev=null;activeSupply='';focusTag=''
 $('find').value=$('busFilter').value=''
 identify(project())
 activeParent=project().nodes.find(n=>n.buses&&!n.parent)?.id||''
 persist();window.scrollTo(0,0)
}
window.addEventListener('hashchange',()=>{if(location.hash==='#switchgear-test')openExample()})
if(location.hash==='#switchgear-test'||(project().demoVersion===24&&location.hash==='#distribution'))openExample()
