import os
os.chdir(r"V:/projects/py-labs/docs/design/mockups")
p='d1-home.html'; s=open(p,encoding='utf-8').read()
rep=[('<h3>The Fix it task in the Lab</h3>','<h3>Fix a Python loop</h3>'),
     ('<h3>The Predict, then run task</h3>','<h3>Predict what Python prints</h3>'),
     ('<h3>The Trace it table</h3>','<h3>Trace a Python loop</h3>'),
     ('<h3>Seven Lab task kinds</h3>','<h3>Seven kinds of Python task</h3>'),
     ('<p>A season lasts four months and each course keeps its own leaderboard. A quiz or exam earns XP once, when the server marks it. Score 80% on a course\'s final exam for its certificate.</p>',
      '<p>A season lasts four months, each course keeps its own leaderboard, and 80% on a final exam earns the certificate.</p>'),
     ('<div class="mock-board" role="img" aria-label="The Foundations leaderboard','<div class="ui ui-panel mock-board" role="img" aria-label="The Foundations leaderboard'),
     ('<div class="mock-xp" role="img"','<div class="ui ui-panel mock-xp" role="img"'),
     ('<div class="mock-cert" role="img" aria-label="A Python Foundations certificate, final exam 86 percent">\n          <span','<div class="ui ui-panel mock-cert" role="img" aria-label="A Python Foundations certificate, final exam 86 percent">\n          <span'),
     ('<div class="mock-quiz" role="img"','<div class="ui ui-panel mock-quiz" role="img"'),
     ('@media (max-width: 379px) { #courses .mock-peek { max-height: 220px; overflow: hidden; } }',
      '@media (max-width: 639px) { #courses .mock-peek { max-height: 240px; overflow: hidden; } }\n@media (min-width: 640px) and (max-width: 799px) { #lab .panel { --p-h: 560px; } }\n#quizzes h2 .muted { color: var(--muted); }'),
]
for o,n in rep:
    assert o in s, o[:60]; s=s.replace(o,n)
open(p,'w',encoding='utf-8',newline='\n').write(s)
m='shared/mock.css'; c=open(m,encoding='utf-8').read()
c=c.replace('padding: var(--s-7); margin-top: var(--s-7); border-radius: var(--r-lg); background: var(--ground-bg, var(--surface)); min-height: 400px; }','padding: var(--s-6); margin-top: var(--s-6); border-radius: var(--r-lg); background: var(--ground-bg, var(--surface)); min-height: 340px; }')
open(m,'w',encoding='utf-8',newline='\n').write(c)
print('ok')
