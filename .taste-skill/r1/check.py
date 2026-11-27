"""Run the taste-skill checks on one mockup and print a compact summary.
usage: python check.py <page.html> [layout|cons|lint|all] [--quick]"""
import subprocess, sys, re, collections, os
ROOT = r"V:/projects/py-labs"
S = r"C:/Users/Mahadi/.claude/plugins/cache/taste-skill/taste-skill/2.5.1/skills/taste-skill"
page = sys.argv[1]; what = sys.argv[2] if len(sys.argv) > 2 else 'all'; quick = '--quick' in sys.argv
name = os.path.splitext(os.path.basename(page))[0]
url = f"docs/design/mockups/{page}"
out = os.path.join(ROOT, '.taste-skill', 'r1')

def run(args, f):
    with open(os.path.join(out, f), 'w', encoding='utf-8') as fh:
        r = subprocess.run(args, cwd=ROOT, stdout=fh, stderr=subprocess.STDOUT, timeout=900)
    return r.returncode, open(os.path.join(out, f), encoding='utf-8', errors='replace').read().splitlines()

if what in ('lint', 'all'):
    rc, t = run(['node', f'{S}/scripts/copy-lint.mjs', url, '--kind', 'software'], f'lint-{name}.txt')
    for l in t:
        if 'FAIL' in l or 'WARN' in l: print('LINT', l.strip()[:200])

if what in ('layout', 'all'):
    rc, t = run(['node', f'{S}/assets/layout/check.mjs', '--url', url, '--profile', '.taste-skill/chrome-layout',
                 '--sizes', '1440x900,1024x768,820x1180,768x1024,390x844', '--shots', f'.taste-skill/r1/shots-{name}'], f'layout-{name}.txt')
    size = ''
    for l in t:
        if re.match(r'^\d+x\d+', l): size = l.split()[0]
        m = re.match(r'^  ([a-z-]+) {2,}(.*)', l)
        if m and m.group(1) not in ('section', 'hero', 'stress'):
            print('LAYOUT', size, m.group(1), m.group(2)[:170])
    print('LAYOUT exit', rc)

if what in ('cons', 'all'):
    widths = '1440,390' if quick else '1440,1024,820,768,390'
    args = ['node', f'{S}/scripts/consistency.mjs', url, '--widths', widths, '--profile', '.taste-skill/chrome-consistency',
            '--page', 'software', '--category', 'Python courses', '--primary', 'Start lesson one']
    if quick: args.append('--quick')
    else: args += ['--rhythm-widths', '1440,820,768,390']
    rc, t = run(args, f'cons-{name}.txt')
    seen = set(); size = ''
    for i, l in enumerate(t):
        s = l.strip()
        if re.match(r'^\d+x\d+ ', s) or s.startswith('first screen') or s.startswith('narrow'): size = s.split()[0]
        if s.startswith('FAIL '):
            k = s.split()[1]
            if (k, size) in seen: continue
            seen.add((k, size))
            nxt = t[i+1].strip() if i + 1 < len(t) and not re.match(r'^(FAIL|WARN|PASS) ', t[i+1].strip()) else ''
            print('CONS', size, s[:120], '|', nxt[:200])
        if s.startswith('total'): print('CONS', s[:120])
