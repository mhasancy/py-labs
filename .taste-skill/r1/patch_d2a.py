import os, re
os.chdir(r"V:/projects/py-labs/docs/design/mockups")
p='d2-home.html'; s=open(p,encoding='utf-8').read()
def rep(o, n, count=1):
    global s
    assert o in s, o[:80]
    s = s.replace(o, n, count)

# 1 counter-rolls: size through the kit token, not a font override
a=s.index('.mock-big-stats { margin-top: var(--s-7); }'); b=s.index('.mock-lessons { display: grid;')
s=s[:a]+'''.mock-big-stats { margin-top: var(--s-7); }
#numbers { --t-stat: clamp(64px, 7.4vw, 120px); }
.mock-big-stats .stat { border-top: 1px solid var(--line); padding-top: var(--s-5); }
.mock-big-stats .t-stat { letter-spacing: var(--display-tracking-xl); margin: 0; }
.mock-big-stats .t-small { margin: var(--s-3) 0 0; font-size: 16px; color: var(--ink); max-width: 22ch; }
'''+s[b:]
# 6 lessons strip: one full-width row of 55 squares
a=s.index('      <div class="mock-lessons" role="img"'); b=s.index('    </div>\n  </section>\n\n  <section class="section" id="lesson"')
s=s[:a]+'''      <div class="mock-lessons" role="img" aria-label="55 lessons as squares: 24 in Foundations, 16 in Practical Python, 15 in Python in Depth">
        <div class="mock-lessons__grid" aria-hidden="true">'''+'<i data-c="1"></i>'*24+'<i data-c="2"></i>'*16+'<i data-c="3"></i>'*15+'''</div>
        <p class="mock-lessons__key" aria-hidden="true"><span data-c="1">Foundations, 24</span><span data-c="2">Practical Python, 16</span><span data-c="3">Python in Depth, 15</span></p>
      </div>
'''+s[b:]
a=s.index('.mock-lessons { display: grid;'); b=s.index('.mo-pc__visual { background')
s=s[:a]+'''.mock-lessons { margin-top: var(--s-7); }
.mock-lessons__grid { display: grid; grid-template-columns: repeat(55, minmax(0, 1fr)); gap: 4px; }
.mock-lessons__grid i { aspect-ratio: 1 / 2; border-radius: 3px; background: var(--surface); box-shadow: inset 0 0 0 1px var(--line); }
.mock-lessons [data-c="1"] { --c: var(--accent); }
.mock-lessons [data-c="2"] { --c: color-mix(in oklab, var(--accent) 50%, var(--surface)); }
.mock-lessons [data-c="3"] { --c: color-mix(in oklab, var(--accent) 22%, var(--surface)); }
.mock-lessons__grid i[data-c] { background: var(--c); box-shadow: none; }
.mock-lessons__key { display: flex; flex-wrap: wrap; gap: 8px 24px; margin: var(--s-4) 0 0; font-size: 14px; color: var(--ink); }
.mock-lessons__key span::before { content: ""; display: inline-block; width: 10px; height: 10px; margin-right: 8px; border-radius: 2px; background: var(--c); vertical-align: -1px; }
@media (max-width: 639px) { .mock-lessons__grid { grid-template-columns: repeat(11, minmax(0, 1fr)); } .mock-lessons__grid i { aspect-ratio: 1; } }
'''+s[b:]
# 2 headings
rep('<h3>Read one idea</h3>','<h3>Read one Python idea</h3>')
rep('<h3>Run two worked examples</h3>','<h3>Run two Python examples</h3>')
rep('<h3>Learn the three common mistakes</h3>','<h3>The three common Python mistakes</h3>')
rep('<h3>Check it in the lesson quiz</h3>','<h3>The Python lesson quiz</h3>')
# 4 close button not a band
rep('<a class="btn btn--primary btn--xl btn--wide" href="d2-lab.html">Start lesson one</a>','<a class="btn btn--primary btn--xl" href="d2-lab.html">Start lesson one</a>')
# 5 hero cells as kit code fragments
a=s.index('          <div class="nb__cells">\n            <div class="nb-cell"><div class="nb-cell__bar"><span>Example 1</span>'); b=s.index('        </div>\n      </div>\n    </div></div>\n  </section>')
s=s[:a]+'''          <div class="nb__cells">
            <div class="ui-code"><div class="ui-code__tabs"><span class="ui-code__tab is-on"><i class="ui-code__lang">PY</i>Example 1</span><span class="ui-spacer"></span><span class="ui-meta">1 2 3</span></div><pre class="ui-code__pre"><code><span class="ui-code__ln" data-n="1"><span class="k">for</span> n <span class="k">in</span> <span class="f">range</span>(<span class="n">1</span>, <span class="n">4</span>):</span>
<span class="ui-code__ln" data-n="2">    <span class="f">print</span>(n, end=<span class="n">" "</span>)</span></code></pre></div>
            <div class="ui-code"><div class="ui-code__tabs"><span class="ui-code__tab is-on"><i class="ui-code__lang">PY</i>Example 2</span><span class="ui-spacer"></span><span class="ui-meta">6</span></div><pre class="ui-code__pre"><code><span class="ui-code__ln" data-n="1">total = <span class="n">0</span></span>
<span class="ui-code__ln is-mark" data-n="2"><span class="k">for</span> n <span class="k">in</span> <span class="f">range</span>(<span class="n">1</span>, <span class="n">4</span>):</span>
<span class="ui-code__ln" data-n="3">    total += n</span>
<span class="ui-code__ln" data-n="4"><span class="f">print</span>(total)</span></code></pre></div>
          </div>
'''+s[b:]
rep('.nb-cell { border-radius: 10px;','.nb__cells .ui-code { width: 100%; border-radius: 10px; box-shadow: 0 0 0 1px var(--u-line); overflow: hidden; background: var(--u-bg); }\n.nb-cell { border-radius: 10px;')
# 3 lead contrast
rep('.nb { display: grid;','.hero--centred .hero__lead { color: var(--ink); }\n.nb { display: grid;')
# 13 short pill
rep('<a class="pill" href="#courses"><span>Python Foundations is open</span><span class="muted">24 lessons, free learner ID</span></a>','<a class="pill" href="#courses"><span>Foundations is open</span><span class="muted">24 lessons</span></a>')
# 7, 9, 10, 11, 12 responsive
rep('@media (max-width: 639px) { #lab .panel { --p-h: 172px; } #quizzes .panel { --p-h: 420px; } .mock-big-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); } }',
'''@media (min-width: 640px) and (max-width: 1023px) { #lab .panel { --p-h: 600px; } }
@media (min-width: 640px) and (max-width: 799px) { #lab .panel { --p-h: 560px; } }
@media (max-width: 1023px) { [data-moment="pinned-chapters"]:not(.is-live) .mo-pc__step:not(:first-child) .mo-pc__visual { display: none; } }
@media (max-width: 639px) {
  #lab .panel { --p-h: 172px; } #quizzes .panel { --p-h: 130px; }
  #numbers { --t-stat: 38px; }
  #numbers .grid.mock-big-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  #numbers .mock-big-stats > .stat { grid-column: auto; }
  .mock-curr { grid-template-columns: minmax(0, 1fr); } .mock-curr ol:not(:first-child) { display: none; }
  #courses .mock-peek { height: 150px; min-height: 0; max-height: 150px; flex: none; overflow: hidden; }
}
@media (max-width: 359px) { #courses .mock-peek { display: none; } }''')
rep('<section class="section" id="lesson" style="--h: 2; --hm: 2" data-moment','<section class="section" id="lesson" style="--h: 2" data-moment')
rep('<section class="section" id="quizzes" style="--hm: 2" aria-labelledby','<section class="section" id="quizzes" aria-labelledby')
rep('<p>From predicting output to putting lines in order. Every code answer was run in real Python first.</p>','<p>From predicting output to ordering lines. Every answer was run in real Python first.</p>')
rep('<p>Quizzes and exams earn XP once; Lab practice earns none. Score 80% on a final for the certificate.</p>','<p>Quizzes and exams earn XP; Lab practice does not. 80% on a final earns the certificate.</p>')
open(p,'w',encoding='utf-8',newline='\n').write(s); print('ok')
