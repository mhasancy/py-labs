import os
os.chdir(r"V:/projects/py-labs/docs/design/mockups")
p='d1-home.html'; s=open(p,encoding='utf-8').read()
a=s.index('  <section class="section" id="progress"'); b=s.index('</main>')+len('</main>')
s=s[:a]+open('../../../.taste-skill/r1/progress.html',encoding='utf-8').read().rstrip('\n')+s[b:]
for o,n in [('<h3>Fix-it tasks</h3>','<h3>The Fix it task in the Lab</h3>'),('<h3>Predict-then-run tasks</h3>','<h3>The Predict, then run task</h3>'),('<h3>Trace tables</h3>','<h3>The Trace it table</h3>'),('<h3>The seven task kinds</h3>','<h3>Seven Lab task kinds</h3>')]:
    assert o in s, o; s=s.replace(o,n)
s=s.replace('@media (min-width: 640px) and (max-width: 1023px) { #lab .panel { --p-h: 420px; } }','@media (min-width: 640px) and (max-width: 1023px) { #lab .panel { --p-h: 600px; } }')
open(p,'w',encoding='utf-8',newline='\n').write(s)
m='shared/mock.css'; c=open(m,encoding='utf-8').read()
c+='''
/* a wide product frame holding three small windows side by side (stacked below 1024) */
.mock-dash { position: relative; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--s-5); align-items: center; padding: var(--s-7); margin-top: var(--s-7); border-radius: var(--r-lg); background: var(--ground-bg, var(--surface)); min-height: 400px; }
.mock-dash > * { position: static; inset: auto; width: auto; max-width: none; }
@media (max-width: 1023px) { .mock-dash { grid-template-columns: minmax(0, 1fr); padding: var(--s-5); } .mock-dash > .mock-cert { display: none; } }
@media (max-width: 639px) { .mock-dash > .mock-xp { display: none; } .mock-dash { min-height: 0; } }
'''
open(m,'w',encoding='utf-8',newline='\n').write(c)
print('ok')
