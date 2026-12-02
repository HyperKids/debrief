import json, sys, time, urllib.request
URL = "https://debrief.iyk.gg/api/draft"
import os
MODEL = os.environ.get("MODEL"); PAUSE = float(os.environ.get("PAUSE", "3.2"))
src, dst = sys.argv[1], sys.argv[2]
done = {}
try:
    for l in open(dst): r = json.loads(l); done[r['id']] = r
except FileNotFoundError: pass
cases = [json.loads(l) for l in open(src)]
from concurrent.futures import ThreadPoolExecutor
import threading
lock = threading.Lock()
def one(c):
    if True:
        payload = {k: c[k] for k in ("exam", "indication", "prelim", "final")}
        if MODEL: payload["model"] = MODEL
        body = json.dumps(payload).encode()
        r = None
        for attempt in range(4):
            try:
                import subprocess
                r = json.loads(subprocess.run(['curl', '-s', '-m', '25', URL, '-H', 'Content-Type: application/json', '-H', 'User-Agent: debrief-eval', '--data-binary', '@-'], input=body, capture_output=True).stdout)
                if r.get('source') == 'live': break
            except Exception as e:
                r = {'source': 'error', 'reason': str(e)[:80]}
            time.sleep(10)
        with lock:
            out.write(json.dumps({'id': c['id'], **r}) + '\n'); out.flush()
            print(c['id'], c['label'], '->', r.get('severity'), r.get('source'), flush=True)
        time.sleep(PAUSE)
out = open(dst, 'a')
with ThreadPoolExecutor(int(os.environ.get('THREADS', '1'))) as ex:
    list(ex.map(one, [c for c in cases if c['id'] not in done]))
