import sys
p,a=sys.argv[1:3]; b=sys.argv[3] if len(sys.argv)>3 else None
T=open(p).read().split('\n---\n'); n=lambda t:[l for l in t.split('\n') if l.startswith('// ') and ' ' not in l[3:].strip()][0][3:].strip()
N=[n(t) for t in T]; i=N.index(a); j=N.index(b)+1 if b else len(T)
open('/tmp/desde.js','w').write('\n---\n'.join([T[0]]+T[max(1,i):j]))
