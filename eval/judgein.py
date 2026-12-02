import json, sys
cases = {}
for f in sys.argv[1].split(','):
    for l in open(f): c = json.loads(l); cases[c['id']] = c
with open(sys.argv[3], 'w') as out:
    for l in open(sys.argv[2]):
        r = json.loads(l)
        if r.get('severity') not in ('major', 'minor'): continue
        c = cases[r['id']]
        out.write(json.dumps({'id': r['id'], 'prelim': c['prelim'], 'final': c['final'], 'output': {k: r[k] for k in ('severity', 'change', 'feedback')}}) + '\n')
