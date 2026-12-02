import json, re, sys, math, statistics
def wilson(k, n, z=1.96):
    if n == 0: return (0, 0, 0)
    p = k / n; d = 1 + z*z/n; c = (p + z*z/(2*n)) / d; h = z*math.sqrt(p*(1-p)/n + z*z/(4*n*n)) / d
    return (p, max(0, c-h), min(1, c+h))
cases = {}
for f in sys.argv[1].split(','):
    for l in open(f): c = json.loads(l); cases[c['id']] = c
excl = set(json.load(open(sys.argv[2]))) if len(sys.argv) > 2 and sys.argv[2] != '-' else set()
res = {}
for f in sys.argv[3].split(','):
    for l in open(f): r = json.loads(l); res[r['id']] = r
judge = {}
if len(sys.argv) > 4:
    for l in open(sys.argv[4]): j = json.loads(l); judge[j['id']] = j
ids = [i for i in cases if i not in excl and i in res]
num = re.compile(r'\d+(?:\.\d+)?')
M = {k: [0, 0] for k in ['detect', 'silent', 'sev', 'major_major', 'term', 'nums', 'len', 'judge_ok', 'judge_faithful']}
lat = []; misses = []
for i in ids:
    c, r = cases[i], res[i]
    live = r.get('source') == 'live'
    s = r.get('severity') if live else None
    if live: lat.append(r['ms'])
    clinical = c['label'] in ('major', 'minor')
    pc = s in ('major', 'minor')
    if clinical:
        M['detect'][1] += 1; M['detect'][0] += pc
        if not pc: misses.append((i, c['label'], s, c['finding']))
        if c['label'] == 'major': M['major_major'][1] += 1; M['major_major'][0] += s == 'major'
        if pc:
            M['sev'][1] += 1; M['sev'][0] += s == c['label']
            text = (r['change'] + ' ' + r['feedback']).lower()
            M['term'][1] += 1; M['term'][0] += any(t.lower() in text for t in c['key_terms'])
            src = c['prelim'] + ' ' + c['final']
            M['nums'][1] += 1; M['nums'][0] += all(n in src for n in num.findall(r['change'] + ' ' + r['feedback']))
            M['len'][1] += 1; M['len'][0] += len(r['feedback'].split()) <= 30
            if i in judge:
                M['judge_ok'][1] += 1; M['judge_ok'][0] += judge[i]['correct']
                M['judge_faithful'][1] += 1; M['judge_faithful'][0] += not judge[i]['unsupported']
    else:
        M['silent'][1] += 1; M['silent'][0] += live and not pc
        if not (live and not pc): misses.append((i, c['label'], s, r.get('change')))
print(f"cases scored: {len(ids)} (excluded {len(excl)})")
for k, (a, n) in M.items():
    p, lo, hi = wilson(a, n); print(f"{k:15s} {a}/{n} = {p:.1%} (95% CI {lo:.1%}-{hi:.1%})")
if lat: print(f"latency median {statistics.median(lat)/1000:.1f}s, p90 {sorted(lat)[int(len(lat)*0.9)]/1000:.1f}s")
print('misses:'); [print(' ', m) for m in misses]
