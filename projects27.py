import math,random,json,sys,collections,subprocess
def make(seed):
 rng=random.Random(seed);pick=rng.choice
 v=pick([400,460,480,600]);low=pick([208,240,380]);ref=seed%4==0
 p=dict(name=f'P{seed:02}',v=v,nodes=[],loads=[],links=[],factors=dict(C=1,I=.3,S=0,WR=.1,_workbook=ref),growth=seed%5*5,spare=seed%3*4)
 def node(tag,kind,parent='',volts=v,**kw):
  n=dict(id=tag,tag=tag,kind=kind,parent=parent,volts=volts,phases=3,busAmps=pick([100,400,800,2500,5000]),**kw)
  p['nodes'].append(n);return n
 root=node('G','Switchgear',buses=[dict(id=b,name=b,rating=2000) for b in ['L','R']],sections={'B':'L','C':'R','T':'R'})
 board=node('B','Switchboard','G')
 node('A','MCC','B',allowanceMode='custom',growth=7,spare=4,rating=400,ratingRole='trip')
 node('C','MCC','G',rating=800,ratingRole='trip')
 node('T','Transformer','G',low,inlet=v,capacity=250)
 node('P','Panelboard','T',low)
 node('D','PDP','B')
 node('E','Panelboard','B')
 if seed%2==0:node('U','UPS','T',low);node('H','Panelboard','U',low)
 if seed%3==0:node('X','ATS','B');node('Y','MCC','X')
 for n in p['nodes']:
  tag=n['tag']
  if tag in ('U','T','X') or tag=='G' and seed%2==0:continue
  for j in range(2 if tag in ('G','B') else 5+seed%8):
   motor=tag in ['A','C','Y'] and j%4!=3
   unit='HP' if motor else pick(['kW','kvar','kVA','A'])
   service='C' if tag in ('A','E') or j<=1 else pick(['C','S','WR','I'])
   kw=20 if motor and j<2 else pick([1,5,10,15,20,30])
   if motor and j==2:kw=10
   key=tag+str(j)
   x=dict(id=key,tag=key,description='Test '+key,bus=tag,phase=3,voltage=n['volts'],kw=kw,unit=unit,service=service,split=100 if motor else 0,type='MOTOR' if motor else 'STATIC',mpf=pick([.83,.94,.99]),pf=pick([.72,.9,.95]),eff=pick([89.8,94,97]),km=pick([70,90,100]),su=pick([0,.6,1]),wu=pick([0,.4,1]),s=pick([60,85,100]),w=pick([45,90,100]),duration=pick(['continuous','other']))
   if motor:x['flc']=kw*1.4
   if tag=='D' and j==0:x['necOverride']=1.12
   if tag=='P':x['necOverride']=.3
   if tag=='G':root['sections'][key]='LR'[j]
   p['loads'].append(x)
 return p
def base(x,wb,full):
 pf=x['mpf'] if x['split'] else x['pf']; unit=x['unit'];r=x['kw'];k=math.sqrt(3)*x['voltage']/1000
 if unit=='HP':p=r*(.746 if wb else .74569987)*100/x['eff']*(1 if full else x['km']/100)
 elif unit=='A':p=r*k*pf
 elif unit=='kVA':p=r*pf
 elif unit=='kvar':p=r/math.tan(math.acos(pf))
 else:p=r
 return complex(p,p*math.tan(math.acos(pf)))
def expected(p,n):
 nodes=p['nodes']; wb=p['factors']['_workbook'];tag=n['tag']
 def children(t):
  return [x for x in nodes if x['parent']==t]
 def loads(t):
  return [x for x in p['loads'] if x['bus']==t]+[x for b in children(t) for x in loads(b['tag'])]
 def val(x,key):
  k=key[0]; duty=x[k+'u']
  return base(x,wb,False)*p['factors'][x['service']]*x[k]/100*((1 if duty>0 else 0) if len(key)>1 else duty)
 div=n['volts']*(1.732 if wb else math.sqrt(3))/1000
 def metrics(z,kva=None):
  if kva==None:kva=abs(z)
  return [z.real,z.imag,kva,kva/div]
 cases=[];ls=loads(tag)
 for key in ('s','sp','w','wp'):
  z=sum((val(x,key) for x in ls),0j)
  if wb and tag=='G':
   left=sum((val(x,key) for child in children('G') if n['sections'][child['id']]=='L' for x in loads(child['tag'])),0j)+sum((val(x,key) for x in ls if x['bus']=='G' and n['sections'][x['id']]=='L'),0j)
   cases.append(metrics(z,abs(left)+abs(z-left)))
  else:cases.append(metrics(z))
 if not children(tag):
  cand=[x for x in ls if x['split'] and x['service']!='S' and (not wb or x['service']=='C')]
  largest=max(cand,key=lambda x:x['flc'],default=None)
  nec=0j
  for x in ls:
   z=base(x,wb,True)
   if x['service']=='S' and (wb or x['split']):continue
   if x['split']:z*=x['flc']*math.sqrt(3)*x['voltage']/1000/abs(z)
   elif wb and x['voltage']==480:z*=math.sqrt(3)/1.732
   nec+=z*x.get('necOverride',1.25 if x is largest or (not x['split'] and x['duration']=='continuous') else 1)
  cases.append(metrics(nec))
 a=n if 'allowanceMode' in n else {} if n['parent'] else p
 f=(1+a.get('growth',0)/100)*(1+a.get('spare',0)/100)
 return cases+[[v*f for v in max(cases,key=lambda y:y[2])]]
if __name__=='__main__':
 projects=[make(i) for i in range(1,21)]
 json.dump(projects,open('projects.json','w'))
 subprocess.run(['node','projects27.cjs'],check=True)
 tests=collections.Counter();fails=[];total=0
 for run in json.load(open('runs.json')):
  p=run['p']
  for n in p['nodes']:
   want=expected(p,n);actual=run['results'][n['tag']]
   assert len(want)==len(actual)
   for j,(a,b) in enumerate(zip(want,actual)):
    for i,(x,y) in enumerate(zip(a,b)):
     tests[p['name']]+=1
     if y==None or abs(x-y)>1e-7:fails.append([p['name'],run['step'],n['tag'],j,i,x,y])
 print('Independent numeric comparisons',sum(tests.values()),'failed',len(fails),fails[:3])
 assert not fails
 json.dump([[p['name'],len(p['nodes']),len(p['loads']),tests[p['name']],expected(p,p['nodes'][0])[-1][2]] for p in projects],open('passed27.json','w'))
