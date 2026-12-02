import json, sys, os, subprocess
from concurrent.futures import ThreadPoolExecutor
# usage: judge_all.py cases.jsonl model1,model2,... version judge  (results/<version>-<m>.jsonl -> judge-<version>-<judge>/<m>-<k>.out.jsonl)
cases = {json.loads(l)['id']: json.loads(l) for f in sys.argv[1].split(',') for l in open(f)}
VER, JUDGE = sys.argv[3], sys.argv[4]
JD = f'judge-{VER}-{JUDGE}'
os.makedirs(JD, exist_ok=True)
brief = open('JUDGE_BRIEF.md').read()
jobs = []
for m in sys.argv[2].split(','):
    rows = []
    for l in open(f'results/{VER}-{m}.jsonl'):
        r = json.loads(l)
        if r.get('severity') not in ('major', 'minor') or r['id'] not in cases: continue
        c = cases[r['id']]
        rows.append({'id': r['id'], 'prelim': c['prelim'], 'final': c['final'], 'output': {k: r[k] for k in ('severity', 'change', 'feedback')}})
    for k in range(0, len(rows), 40):
        name = f'{m}-{k // 40}'
        if os.path.exists(f'{JD}/{name}.out.jsonl') and sum(1 for _ in open(f'{JD}/{name}.out.jsonl')) >= len(rows[k:k + 40]): continue
        d = f'{JD}/{name}'; os.makedirs(d, exist_ok=True)
        with open(f'{d}/in.jsonl', 'w') as f:
            for row in rows[k:k + 40]: f.write(json.dumps(row) + '\n')
        jobs.append(name)
def run(name):
    d = f'{JD}/{name}'
    task = brief + '\nInput: ./in.jsonl. Output: ./out.jsonl. Judge each line yourself by reading it; do not write a script that guesses. The tool that produced each output is not named; judge only the text. Read and write only files in the current directory.'
    if JUDGE == 'sol':
        subprocess.run(['codex', 'exec', '--skip-git-repo-check', '-m', 'gpt-6.2-sol', '-s', 'workspace-write', '-C', os.path.abspath(d), task],
            stdin=subprocess.DEVNULL, capture_output=True, timeout=1500)
    else:
        subprocess.run(['copilot', '-p', task, '--model', 'gemini-4-neon', '--allow-all-tools', '--no-ask-user'],
            stdin=subprocess.DEVNULL, capture_output=True, timeout=1500, cwd=os.path.abspath(d))
    if os.path.exists(f'{d}/out.jsonl'): os.replace(f'{d}/out.jsonl', f'{JD}/{name}.out.jsonl')
    print(name, 'done', flush=True)
with ThreadPoolExecutor(6) as ex: list(ex.map(run, jobs))
