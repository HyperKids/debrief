import json, re, subprocess, sys, time, os, tempfile
from concurrent.futures import ThreadPoolExecutor
src, dst, which = sys.argv[1], sys.argv[2], sys.argv[3]
ts = open(os.path.join(os.path.dirname(__file__), '../app/worker/draft.ts')).read()
system = re.search(r"const system = `(.*?)`\n", ts, re.S).group(1)
ATT = 'I have personally reviewed the images and agree with the report as amended.'
plain = lambda t: ' '.join(t.replace(ATT, ' ').split())
done = set()
if os.path.exists(dst): done = {json.loads(l)['id'] for l in open(dst)}
cases = [json.loads(l) for l in open(src) if json.loads(l)['id'] not in done]
def ask(c):
    if c['prelim'] == c['final']: return {'id': c['id'], 'source': 'live', 'severity': 'none', 'change': '', 'feedback': '', 'ms': 0}
    if plain(c['prelim']) == plain(c['final']): return {'id': c['id'], 'source': 'live', 'severity': 'wording', 'change': '', 'feedback': '', 'ms': 0}
    inp = json.dumps({k: c[k] for k in ('exam', 'indication', 'prelim', 'final')})
    prompt = f"SYSTEM INSTRUCTIONS:\n{system}\n\nINPUT:\n{inp}\n\nReply with only one JSON object with keys severity (major|minor|wording|none), change, feedback. No other text, no tools, no files."
    t = time.time()
    for attempt in range(3):
        try:
            if which == 'sol':
                with tempfile.NamedTemporaryFile(suffix='.txt') as f:
                    subprocess.run(['codex', 'exec', '--skip-git-repo-check', '-m', 'gpt-6.2-sol', '-s', 'read-only', '-c', 'model_reasoning_effort="low"', '-o', f.name, prompt], stdin=subprocess.DEVNULL, capture_output=True, timeout=180, cwd=tempfile.gettempdir())
                    out = open(f.name).read()
            else:
                out = subprocess.run(['copilot', '-p', prompt, '--model', 'gemini-4-neon', '--no-ask-user'], stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=180, cwd=tempfile.gettempdir()).stdout
            m = re.findall(r'\{[^{}]*"severity"[^{}]*\}', out, re.S)
            r = json.loads(m[-1])
            clinical = r['severity'] in ('major', 'minor')
            return {'id': c['id'], 'source': 'live', 'severity': r['severity'], 'change': r.get('change', '') if clinical else '', 'feedback': r.get('feedback', '') if clinical else '', 'ms': int((time.time() - t) * 1000), 'via': 'cli'}
        except Exception as e:
            err = str(e)[:100]
    return {'id': c['id'], 'source': 'error', 'reason': err}
with open(dst, 'a') as out, ThreadPoolExecutor(int(sys.argv[4]) if len(sys.argv) > 4 else 4) as ex:
    for r in ex.map(ask, cases):
        out.write(json.dumps(r) + '\n'); out.flush(); print(r['id'], r.get('severity'), r.get('source'), flush=True)
