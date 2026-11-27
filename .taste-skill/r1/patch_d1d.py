import os
os.chdir(r"V:/projects/py-labs/docs/design/mockups")
p='d1-home.html'; s=open(p,encoding='utf-8').read()
a=s.index('  <section class="section" id="progress"'); b=s.index('</main>')+len('</main>')
s=s[:a]+open('../../../.taste-skill/r1/progress.html',encoding='utf-8').read().rstrip('\n')+s[b:]
s=s.replace('<h2 id="quizzes-h">Quizzes marked on the server.','<h2 id="quizzes-h">Python quizzes marked on the server.')
s=s.replace('#lab .panel { --p-h: 300px; }','#lab .panel, #progress .panel { --p-h: 300px; }')
s=s.replace('@media (max-width: 639px) { #lab .panel { --p-h: 200px; } }','@media (max-width: 639px) { #lab .panel { --p-h: 200px; } #progress .panel { --p-h: 170px; } }')
s=s.replace('<link rel="stylesheet" href="assets/ui/checklist/fragment.css">','<link rel="stylesheet" href="assets/ui/checklist/fragment.css">\n<link rel="stylesheet" href="assets/ui/notify/fragment.css">')
s=s.replace('@media (max-width: 639px) { #courses .mock-peek { max-height: 240px; overflow: hidden; } }','@media (max-width: 639px) { #courses .mock-peek { max-height: 200px; overflow: hidden; } }')
open(p,'w',encoding='utf-8',newline='\n').write(s)
print('ok')
