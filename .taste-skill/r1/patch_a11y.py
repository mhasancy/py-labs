import os, re
os.chdir(r"V:/projects/py-labs/docs/design/mockups")
def load(p): return open(p, encoding='utf-8').read()
def save(p, s): open(p, 'w', encoding='utf-8', newline='\n').write(s)

# hero frames: the label moves to a visually hidden line (a pause button lives inside the frame)
for p, cls in [('d1-home.html', 'hero__art span-6 start-7'), ('d2-home.html', 'hero__window'), ('d3-home.html', 'hero__media frame frame--split span-6 start-7')]:
    s = load(p)
    m = re.search(r'<div class="' + re.escape(cls) + r'"([^>]*?) role="img" aria-label="([^"]+)">', s)
    assert m, p
    s = s.replace(m.group(0), f'<div class="{cls}"{m.group(1)}><span class="sr-only">{m.group(2)}</span>', 1)
    save(p, s)

css = '''
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
/* text inside the product pictures stays readable (WCAG AA) on the lit grounds */
.lab-win__side, .lab-win .ui-code__tab, .lab-win .ui-meta, .nb__bar, .ui-stat__axis, .today .ui-note__text, .today .ui-note__body, .today__k, .today__row { color: var(--u-ink); }
'''
m = 'shared/mock.css'; save(m, load(m) + css)

# counter-rolls sets aria-label on each figure: give the paragraph a role that allows it
s = load('d2-home.html')
s = s.replace('<p class="t-stat">', '<p class="t-stat" role="img">')
save('d2-home.html', s)

# Lab comments: lift the comment colour toward the code ink so it reads at AA on the code well
l = 'shared/lab.css'; s = load(l)
s = s.replace('.syn-c { color: var(--syn-comment); font-style: italic; }', '.syn-c { color: color-mix(in oklab, var(--syn-comment) 55%, var(--syn-fg)); font-style: italic; }')
save(l, s)
print('ok')
