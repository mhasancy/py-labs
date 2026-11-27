import os
os.chdir(r"V:/projects/py-labs/docs/design/mockups")
p='d1-home.html'; s=open(p,encoding='utf-8').read()
a=s.index('  <section class="section" id="quizzes"'); b=s.index('</main>')+len('</main>')
s=s[:a]+open('../../../.taste-skill/r1/qp.html',encoding='utf-8').read().rstrip('\n')+s[b:]
s=s.replace('<link rel="modulepreload" href="assets/moments/marquee-row/moment.js">','<link rel="modulepreload" href="assets/moments/iris-opens/moment.js">')
s=s.replace('moments: liquid-type (#statement), marquee-row (#quizzes, last row)','moments: liquid-type (#statement), iris-opens (#quizzes; marquee-row was dealt first, then dealt again because the kit checker fails its clipped rail)')
s=s.replace('#quizzes (marquee-row)','#quizzes (iris-opens)')
for o,n in [('<h3>Fix a broken loop</h3>','<h3>Fix-it tasks</h3>'),('<h3>Predict, then run</h3>','<h3>Predict-then-run tasks</h3>'),('<h3>Trace a loop step by step</h3>','<h3>Trace tables</h3>'),('<h3>Seven kinds of task</h3>','<h3>The seven task kinds</h3>')]:
    assert o in s, o; s=s.replace(o,n)
o='<span class="ui-code__tab is-on"><i class="ui-code__lang">PY</i>fix_it.py</span><span class="ui-spacer"></span><span class="ui-chip ui-chip--plain">Task 3 of 7</span>'
assert o in s; s=s.replace(o,'<span class="ui-code__tab"><i class="ui-code__lang">PY</i>fix_it.py</span><span class="ui-spacer"></span><span class="ui-meta">Task 3 of 7</span>')
s=s.replace('<span class="c"># add up the even numbers only</span>','<span class="c"># even numbers only</span>')
a=s.index('<div class="mock-trace" aria-hidden="true">'); b=s.index('</div></div>\n        </article>',a)
s=s[:a]+'<table class="mock-trace" aria-label="A trace table: after pass 4, n is 12 and total is 20"><thead><tr><th>pass</th><th>n</th><th>total</th></tr></thead><tbody><tr><td>1</td><td>3</td><td>0</td></tr><tr><td>2</td><td>8</td><td>8</td></tr><tr><td>3</td><td>5</td><td>8</td></tr><tr class="is-on"><td>4</td><td>12</td><td>20</td></tr></tbody></table>'+s[b:]
s=s.replace('<footer class="footer closing footer--dark ground-inverse" id="contact"','<footer class="footer closing footer--dark ground-inverse g2m" id="contact"')
a=s.index('#lab .panel, #quizzes .panel, #progress .panel'); b=s.index('</style>\n</head>')
s=s[:a]+'''#lab .panel { --p-h: 300px; }
#lab .ui-code { width: 100%; }
.hero__art .loop-pause:focus-visible { outline: 2px solid var(--p-bg); outline-offset: 2px; }
@media (max-width: 1279px) { .lab-win { grid-template-columns: minmax(0, 1fr); } .lab-win__side { display: none; } }
@media (min-width: 640px) and (max-width: 1023px) { #lab .panel { --p-h: 420px; } }
@media (max-width: 639px) { #lab .panel { --p-h: 200px; } }
@media (max-width: 379px) { #courses .mock-peek { max-height: 220px; overflow: hidden; } }
'''+s[b:]
open(p,'w',encoding='utf-8',newline='\n').write(s)
m='shared/mock.css'; c=open(m,encoding='utf-8').read()
c=c.replace('.mock-facts dd { margin: var(--s-2) 0 0; color: var(--muted); max-width: 34ch; }','.mock-facts dd { margin: var(--s-2) 0 0; color: var(--ink); max-width: 34ch; }')
c+='''
table.mock-trace { border-collapse: collapse; width: calc(100% - 48px); font-family: var(--font-mono); }
table.mock-trace th { text-align: left; font: 500 13px/20px var(--font-text); color: var(--muted); padding: 8px; }
table.mock-trace td { padding: 8px; border-top: 1px solid var(--line); }
table.mock-trace tr.is-on td { background: color-mix(in oklab, var(--accent) 16%, transparent); }

.mock-kinds { display: flex; flex-wrap: wrap; gap: 8px; margin: var(--s-5) 0 0; padding: 0; list-style: none; }
.mock-kinds li { padding: 6px 12px; border-radius: 99px; box-shadow: inset 0 0 0 1px var(--line); font-size: 14px; }
.mock-quiz { width: min(100%, 460px); background: var(--bg); color: var(--ink); border-radius: var(--r-md); padding: var(--s-5); box-shadow: 0 0 0 1px var(--line), 0 12px 32px -16px color-mix(in oklab, var(--ink) 30%, transparent); }
.mock-quiz__q { margin: 0 0 var(--s-4); font-size: 16px; }
.mock-quiz .mock-order { position: static; inset: auto; max-width: none; box-shadow: none; padding: 0; background: none; margin: 0; list-style: none; height: auto; }
.mock-quiz__foot { display: flex; justify-content: space-between; margin: var(--s-4) 0 0; font-size: 13px; color: var(--muted); }
.mock-stack { gap: var(--s-4); align-content: center; }
.mock-stack .mock-board, .mock-stack .mock-cert { position: static; inset: auto; width: min(100%, 440px); }
'''
open(m,'w',encoding='utf-8',newline='\n').write(c)
print('ok')
