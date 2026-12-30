# trozos.py fichero…: lo que cambia respecto a git, trozo a trozo, con un poco de alrededor
import subprocess, sys, difflib, re
for f in sys.argv[1:]:
    a = subprocess.run(['git', 'show', 'HEAD:./' + f], capture_output=True, text=True).stdout.split('\n'); b = open(f).read().split('\n')
    print('=====', f)
    for t, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if t == 'equal': continue
        A, B = '\n'.join(a[i1:i2]), '\n'.join(b[j1:j2]); ta, tb = re.findall(r'\w+|\s+|[^\w\s]', A), re.findall(r'\w+|\s+|[^\w\s]', B); sm = difflib.SequenceMatcher(None, ta, tb, autojunk=False)
        ops = [o for o in sm.get_opcodes()]; out = ''; 
        for k, (u, x1, x2, y1, y2) in enumerate(ops):
            if u == 'equal':
                s = ''.join(ta[x1:x2]); out += s if len(s) < 60 else (s[:40] + ' … ' + s[-40:] if k and k < len(ops) - 1 else ('… ' + s[-60:] if not k else s[:40] + ' …'))
            else: out += '«-' + ''.join(ta[x1:x2]) + '→+' + ''.join(tb[y1:y2]) + '»'
        print(f'[{i1 + 1}]', out[:2600]); print()
