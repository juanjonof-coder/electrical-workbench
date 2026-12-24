import numpy as np,subprocess,json
from scipy.optimize import root
t=[]
for i in range(1,21):
 t.append(dict(volts=480,low=95,high=105,sources=f'1 100 0 5 12 1000\n2 {99+i/20} {i/50} 6 10 1100',branches='1 2 8 4 400\n1 3 5 4 700\n2 3 4 6 800',demands=f'3 {20*i} {i*10}\n2 20 -8'))
out=json.loads(subprocess.run(['node','-e',"""const api=require('./power-tools');console.log(JSON.stringify(JSON.parse(require('fs').readFileSync(0,'utf8')).map(x=>api.mesh({},x).rows)))"""],input=json.dumps(t),capture_output=True,text=True,check=True).stdout)
m=0
for i,rows in enumerate(out,1):
 v=480/np.sqrt(3)
 def f(y):
  a,b,c=y[:3]+1j*y[3:]
  u=(a-b)/(.008+.004j);w=(a-c)/(.005+.004j);q=(b-c)/(.004+.006j)
  I=[(v-a)/(.005+.012j)-u-w,(v*(.99+i/2000)*np.exp(1j*i*np.pi/9000)-b)/(.006+.010j)+u-q-np.conj((20-8j)*1000/(3*b)),w+q-np.conj(i*(20+10j)*1000/(3*c))]
  return np.r_[np.real(I),np.imag(I)]
 sol=root(f,np.r_[np.full(3,v),np.zeros(3)],tol=1e-11);assert sol.success
 z=np.array([r[1]/100*v*np.exp(1j*np.deg2rad(r[2])) for r in rows[:3]])
 m=max(m,max(abs(z-sol.x[:3]-1j*sol.x[3:])))
print('20 complex loop comparisons, max error V',m);assert m<1e-7
