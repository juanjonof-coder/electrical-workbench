"""Run in the source directory with Python 3, NumPy, SciPy and Node.
Pass a local copy of MATPOWER data/case33bw.m as the argument.
Reference dataset https://github.com/MATPOWER/matpower/blob/master/data/case33bw.m
Compares rectangular current mismatch equations to the product sweep.
Checks unsymmetrical faults independently using phase-domain boundary conditions.
"""
import json,subprocess,sys,re,math
from pathlib import Path
import numpy as np
from scipy.optimize import root
rng=np.random.default_rng(3807)
def run(js,payload):
 return json.loads(subprocess.check_output(['node','-e',"""
const A=require('./power-tools.js'),D=require('./engineering.js'),data=JSON.parse(require('fs').readFileSync(0,'utf8'))
"""+js],input=json.dumps(payload).encode()))
def read(key):
 src=Path(sys.argv[1]).read_text().split('mpc.'+key+' = [',1)[1].split('];',1)[0]
 return np.array([list(map(float,row.split(';')[0].split())) for row in src.splitlines() if re.match(r'^\s*\d+',row)])
b=read('bus')
lines=[(int(r[0])-1,int(r[1])-1,r[2],r[3]) for r in read('branch') if r[10]==1]
assert len(b)==33 and len(lines)==32
slack=1
vbase=float(b[0,9])*1000
Y=np.zeros((33,33),complex)
for i,j,r,x in lines:
 y=vbase**2/1e6/complex(r,x)
 Y[i,i]+=y; Y[j,j]+=y; Y[i,j]-=y; Y[j,i]-=y
trials=[]
for k in range(21):
 scale=np.ones(33) if k==0 else rng.uniform(.26,1.4,len(b))
 S=(b[:,2]+1j*b[:,3])*scale/1000
 if k:slack=rng.uniform(.96,1.05)
 def mismatch(x):
  v=np.r_[slack,x[:32]+1j*x[32:]]
  z=(Y@v+np.conj(S/v))[1:]
  return np.r_[z.real,z.imag]
 result=root(mismatch,np.r_[np.ones(32),np.zeros(32)],tol=1e-11)
 assert max(abs(mismatch(result.x)))<1e-8
 u=np.r_[slack,result.x[:32]+1j*result.x[32:]]
 losses=(u*np.conj(Y@u)).sum()*1000
 trials.append(dict(vbase=vbase,slack=slack,lines=lines,loads=[[z.real*1000,z.imag*1000] for z in S],expected=abs(u).tolist(),kw=losses.real,kvar=losses.imag))
resp=run("""
console.log(JSON.stringify(data.map(c=>{
 const p={nodes:c.loads.map((_,i)=>({tag:'B'+i,id:'N'+i,volts:c.vbase,kind:i?'Panel':'Utility'})),
 loads:c.loads.map(([kw,q],i)=>({id:'L'+i,tag:'Load '+i,kw,voltage:c.vbase,bus:'B'+i,pf:kw/Math.hypot(kw,q)})).slice(1),impedances:{}}
 for(const [i,j] of c.lines)p.nodes[j].parent='B'+i
 const edges=D.edges(p)
 for(const [i,j,r,x] of c.lines)p.impedances[edges[j].id]={mode:'Manual',r:1000*r,x:1000*x}
 const a=A.flow(p,{slack:c.slack*100,season:'installed',low:95,high:105})
 return [a.metrics,Object.fromEntries(a.rows.map(r=>[r[0],r[2]/100]))]
})))
""",trials)
err=[]
for c,(m,voltages) in zip(trials,resp):
 err.append(max(abs(voltages['B'+str(i)]-v) for i,v in enumerate(c['expected'])))
 assert abs(m['Loss kW']-c['kw'])<1e-5 and abs(m['Loss kvar']-c['kvar'])<1e-5
assert max(err)<1e-8,max(err)
print('33-bus base and variants:',len(err),'maximum absolute voltage error pu',max(err))
print('Base result',resp[0][0], 'V18',resp[0][1]['B17'])
# Phase-domain checks against Thevenin Zabc. Impose boundary relations rather than using sequence interconnections.
a=np.exp(2j*np.pi/3)
T=np.array([[1,1,1],[1,a*a,a],[1,a,a*a]])
cases=[];expected=[]
for i in range(120):
 x={k:float(rng.uniform(.001,.15)) for k in 'r1 x1 r2 x2 r0 x0 rn xn rf xf'.split()}
 x.update(volts=[480,4160,13800][i%3],pre=float(rng.uniform(85,110)),hz=60,cycles=.5)
 if i%4==0:x['rf']=x['xf']=0
 if i%5==0:x['rn']=300.
 cases.append(x)
 z=lambda k:x['r'+k]+1j*x['x'+k]
 Z=T@np.diag([z('0')+3*z('n'),z('1'),z('2')])@np.linalg.inv(T)
 E=T[:,1]*x['volts']/1000/math.sqrt(3)*x['pre']/100
 phases=[]
 for P,Zfault in [(np.eye(3),z('f')*np.eye(3)),(np.array([[0],[1],[-1]]),[[z('f')]]),(np.eye(3)[:,:1],[[z('f')]]),(np.eye(3)[:,1:],np.ones((2,2))*z('f'))]:
  I=P@np.linalg.solve(P.T@Z@P+Zfault,P.T@E)
  phases.append([*abs(I),abs(sum(I))])
 expected.append(phases)
actual=run("console.log(JSON.stringify(data.map(x=>A.sequence(null,x).rows.map(r=>r.slice(1,5)))))",cases)
delta=np.max(np.abs(np.array(expected)-np.array(actual)))
assert delta<1e-7,delta
print('Phase-domain checks',4*len(cases),'maximum absolute error kA',delta)

