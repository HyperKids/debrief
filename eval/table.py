import json, glob, statistics, math, sys
VER = sys.argv[1] if len(sys.argv) > 1 else 'v3'
cases = {json.loads(l)['id']: json.loads(l) for l in open('cases/all205.jsonl')}
excl = set(json.load(open('cases/all.excluded.json')))
price = {'sonnet': (2, 10), 'haiku': (0.10, 0.50), 'opus': (4, 20), 'sol': (2, 10), 'neon': (3, 15)}
name = {'sonnet': 'Claude Sonnet 5.5', 'haiku': 'Claude Haiku 5.5', 'opus': 'Claude Opus 5.5', 'sol': 'GPT-6.2 Sol', 'neon': 'Gemini 4 Neon'}
toks = [r['usage'] for r in map(json.loads, open(f'results/{VER}-sonnet.jsonl')) if r.get('usage', {}).get('input')]
sin = statistics.mean(u['input'] for u in toks); sout = statistics.mean(u['output'] for u in toks)
rows = []
for m in ['sonnet', 'haiku', 'opus', 'sol', 'neon']:
    res = {}
    for l in open(f'results/{VER}-{m}.jsonl'): r = json.loads(l); res[r['id']] = r
    ids = [i for i in cases if i not in excl and i in res]
    clin = [i for i in ids if cases[i]['label'] in ('major', 'minor')]; non = [i for i in ids if i not in clin]
    pc = lambda i: res[i].get('severity') in ('major', 'minor')
    det = sum(pc(i) for i in clin); sil = sum(res[i].get('source') == 'live' and not pc(i) for i in non)
    sev = sum(res[i].get('severity') == cases[i]['label'] for i in clin)
    def load(judge):
        d = {}
        for f in glob.glob(f'judge-{VER}-{judge}/{m}-*.out.jsonl'):
            for l in open(f):
                try: j = json.loads(l); d[j['id']] = j
                except Exception: pass
        return d
    js, jn = load('sol'), load('neon')
    both = [i for i in clin if i in js and i in jn]
    jj = [js[i] for i in both]
    corr = sum(js[i]['correct'] and jn[i]['correct'] for i in both)
    faith = sum(not js[i]['unsupported'] and not jn[i]['unsupported'] for i in both)
    faith_sol = sum(not js[i]['unsupported'] for i in both); faith_neon = sum(not jn[i]['unsupported'] for i in both)
    tone = sum(js[i]['tone_ok'] and jn[i]['tone_ok'] for i in both)
    ok = faith
    ms = sorted(res[i]['ms'] for i in ids if res[i].get('ms'))
    us = [res[i]['usage'] for i in ids if res[i].get('usage', {}).get('input')]
    ti, to = (statistics.mean(u['input'] for u in us), statistics.mean(u['output'] for u in us)) if us else (sin, sout)
    pi, po = price[m]; cost = (ti * pi + to * po) / 1e6
    words = statistics.mean(len(res[i]['feedback'].split()) for i in clin if res[i].get('feedback'))
    rows.append(dict(model=name[m], key=m, n=len(ids), clin=len(clin), det=det, non=len(non), sil=sil, sev=sev, judged=len(both), correct=corr, faithful=faith, faith_sol=faith_sol, faith_neon=faith_neon, tone=tone,
        median_s=round(statistics.median(ms) / 1000, 1), p90_s=round(ms[int(len(ms) * .9)] / 1000, 1), cost=cost, yearly_200k=cost * 200000 * 0.1, words=round(words, 1), measured_tokens=bool(us)))
for r in rows:
    print(f"{r['model']:18s} n={r['n']} caught {r['det']}/{r['clin']} quiet {r['sil']}/{r['non']} sev {r['sev']}/{r['clin']} | judged {r['judged']}: correct {r['correct']} backed both {r['faithful']} ({r['faithful']/max(1,r['judged']):.0%}) sol {r['faith_sol']} neon {r['faith_neon']} tone {r['tone']} | {r['median_s']}s p90 {r['p90_s']}s | ${r['cost']:.5f}/report ${r['yearly_200k']:.0f}/yr@200k | {r['words']} words {'measured' if r['measured_tokens'] else 'projected'}")
json.dump(rows, open(f'results/{VER}-table.json', 'w'), indent=1)
