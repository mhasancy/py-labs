import os
os.chdir(r"V:/projects/py-labs/docs/design/mockups")
p='d2-home.html'; s=open(p,encoding='utf-8').read()
def rep(o, n):
    global s
    assert o in s, o[:80]; s = s.replace(o, n, 1)
rep('.mock-lessons__key span::before { content: ""; display: inline-block; width: 10px; height: 10px; margin-right: 8px; border-radius: 2px; background: var(--c); vertical-align: -1px; }',
    '.mock-lessons__key span { padding-bottom: 4px; border-bottom: 3px solid var(--c); }')
rep('@media (min-width: 640px) and (max-width: 1023px) { #lab .panel { --p-h: 600px; } }',
    '@media (min-width: 640px) and (max-width: 1023px) { #lab .panel { --p-h: 660px; } #numbers { --t-stat: 84px; } .mock-curr { grid-template-columns: minmax(0, 1fr); } .mock-curr ol:not(:first-child) { display: none; } }')
rep('<a class="btn btn--primary btn--xl" href="d2-lab.html">Start lesson one</a>','<a class="btn btn--primary btn--xl btn--wide" href="d2-lab.html">Start lesson one</a>')
rep('<div class="ly-piece ui ui-panel nb" aria-hidden="true">','<div class="ly-piece ui ui-panel nb" aria-hidden="true">\n          <div class="nb__bar"><span class="ui-dots"><i></i><i></i><i></i></span><span>Python Foundations, lesson 9 of 24</span><svg viewBox="0 0 16 16" width="14" height="14"><path d="M5 3.5 11 8l-6 4.5z" fill="currentColor"/></svg></div>')
rep('.nb { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); background: var(--u-bg); color: var(--u-ink); }',
    '.nb { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); background: var(--u-bg); color: var(--u-ink); }\n.nb__bar { grid-column: 1 / -1; display: flex; align-items: center; gap: 12px; height: 40px; padding: 0 14px; border-bottom: 1px solid var(--u-line); font-size: 13px; color: var(--u-muted); }\n.nb__bar svg { margin-left: auto; color: var(--u-accent); }')
open(p,'w',encoding='utf-8',newline='\n').write(s); print('ok')
