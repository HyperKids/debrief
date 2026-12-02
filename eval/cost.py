import json, sys, statistics
PRICE = {'sonnet': (2, 10), 'haiku': (0.10, 0.50), 'sol (projected)': (2, 10)}
def load(f): return [json.loads(l) for l in open(f)]
for name, f in [('sonnet', sys.argv[1]), ('haiku', sys.argv[2])]:
    rs = [r for r in load(f) if r.get('source') == 'live' and r.get('usage', {}).get('input')]
    i = statistics.mean(r['usage']['input'] for r in rs); o = statistics.mean(r['usage']['output'] for r in rs)
    for n, (pi, po) in PRICE.items():
        if (name == 'sonnet' and n != 'haiku') or (name == 'haiku' and n == 'haiku'):
            c = (i * pi + o * po) / 1e6
            print(f"{n:16s} model calls {len(rs)}  avg tokens in {i:.0f} out {o:.0f}  cost/edited report ${c:.5f}")
            for vol in (50_000, 200_000, 1_000_000):
                print(f"   {vol:>9,} reports/yr, 10% edited: ${vol*0.10*c:,.2f}/yr   (every report sent to model: ${vol*c:,.2f}/yr)")
