const fs=require('node:fs');
const before=JSON.parse(fs.readFileSync('.taste-skill/before/measurements.json','utf8'));
const after=JSON.parse(fs.readFileSync('.taste-skill/after/measurements.json','utf8'));
const gate=JSON.parse(fs.readFileSync('.taste-skill/gate.json','utf8'));
const pick=(arr,w)=>arr.find(x=>x.width===w);
const bp=JSON.parse(fs.readFileSync('.taste-skill/before/perf.json','utf8')),ap=JSON.parse(fs.readFileSync('.taste-skill/after/perf.json','utf8'));
const metric=(r,w,n)=>r.results.find(x=>x.w===w).rows.find(x=>x.name===n)?.value??'0';
const allNoOverflow=arr=>arr.every(x=>x.scrollWidth<=x.width)?'None observed':'Observed';
const table=[
 ['Card body text',pick(before,390).cardBodyPx,pick(after,390).cardBodyPx],
 ['Main action height',Math.round(pick(before,390).mainActionHeight)+'px',Math.round(pick(after,390).mainActionHeight)+'px'],
 ['Phone h1 (390px)',pick(before,390).heroHeadingPx,pick(after,390).heroHeadingPx],
 ['Desktop h1 (1440px)',pick(before,1440).heroHeadingPx,pick(after,1440).heroHeadingPx],
 ['Horizontal overflow at 320, 390, 768, 820, 1024, 1440px',allNoOverflow(before),allNoOverflow(after)],
 ['Desktop total transfer',metric(bp,1440,'total transfer'),metric(ap,1440,'total transfer')],
 ['Desktop parsed JavaScript',metric(bp,1440,'JS parsed'),metric(ap,1440,'JS parsed')],
 ['Desktop FCP / LCP',metric(bp,1440,'FCP (CPU, relative)')+' / '+metric(bp,1440,'LCP (CPU, relative)'),metric(ap,1440,'FCP (CPU, relative)')+' / '+metric(ap,1440,'LCP (CPU, relative)')],
 ['Phone FCP / LCP',metric(bp,390,'FCP (CPU, relative)')+' / '+metric(bp,390,'LCP (CPU, relative)'),metric(ap,390,'FCP (CPU, relative)')+' / '+metric(ap,390,'LCP (CPU, relative)')],
 ['Desktop / phone layout shift',metric(bp,1440,'layout shift')+' / '+metric(bp,390,'layout shift'),metric(ap,1440,'layout shift')+' / '+metric(ap,390,'layout shift')],
 ['Broken requests (desktop / phone)',metric(bp,1440,'broken requests')+' / '+metric(bp,390,'broken requests'),metric(ap,1440,'broken requests')+' / '+metric(ap,390,'broken requests')],
].map(row=>'| '+row.join(' | ')+' |').join('\n');
const findingList=gate.open.map((f,i)=>`${i+1}. **${f.check}** (${(f.widths||[]).join(', ')||'static'}): ${f.msg} Target: \`${f.where.replaceAll('`',"'")}\`.`).join('\n');
const waivers=gate.waived.map(w=>`- **${w.check}**, \`${(w.where||w.target||'').replaceAll('`',"'")}\`: ${w.reason}`).join('\n');
const body=`
## Addendum 2026-11-08: PyLabs visual restyle

**GATE: OPEN 37 (rounds used up).** This is an implemented restyle with outstanding taste-gate findings, not a fully passing design or deployment acceptance. The gate ran three rounds: 50, 41 and 37 open findings. Four waivers were accepted; 27 non-blocking warnings remain. The complete final output is [gate-final.txt](../.taste-skill/after/gate-final.txt), with structured state in [gate.json](../.taste-skill/gate.json).

### Scope and design

Branch: \`agent/taste-restyle\`, no commit or deployment. The scope options were unselected, so the narrower restyle interpretation preserved the section order, Next.js/Tailwind stack, routes, form handlers and payloads, logo, primary cyan colours and legal text. The shared font/colour/control system applies to other routes; visual acceptance below concerns the public homepage.

Kind: software. First dealt pairing: Gabarito / Figtree, self-hosted under SIL OFL with licences and source/hash manifests in \`public/fonts\`. Existing cyan/slate palette through \`start.mjs brand\`, adapted collage hero with a complete Python example, neutral opaque surfaces, existing nav/footer, no new photo assets or stand-ins. Counter-rolls uses actual course counts and rests on phones/reduced motion. One hero entrance and pointer feedback remain. No new shader, scene, invented fact, client slot, canonical domain or stand-in form endpoint was added. Voice: a patient Python tutor using concrete course facts.

### Before and after measurements

| Measurement | Before | After |
| --- | --- | --- |
${table}

Measurements use the same local Next development server and default dark theme. The original clean app files were temporarily restored from the branch base for the later baseline measurements/performance run, then the finished restyle was restored in a finally block. The initial desktop/phone screenshots and source lint were recorded before app edits. Performance is one CPU-rendered run per size, not field data, production bundle analysis or a statistically established improvement. Both versions fail the skill's parsed-JavaScript budget on this development server. The after run adds font-transfer/total-transfer warnings; it is not an unqualified performance win. The three self-hosted app font files total 172,660 bytes; development tooling adds its own resources.

Raw measurements: [before](../.taste-skill/before/measurements.json), [after](../.taste-skill/after/measurements.json), [before performance](../.taste-skill/before/perf.json), [after performance](../.taste-skill/after/perf.json).

Before captures: [1440px](../.taste-skill/before/1440.png), [390px](../.taste-skill/before/390.png). After captures: [1440px](../.taste-skill/after/1440.png), [1024px](../.taste-skill/after/1024.png), [820px](../.taste-skill/after/820.png), [768px](../.taste-skill/after/768.png), [390px](../.taste-skill/after/390.png).

### Functional and accessibility results

- The original 35-link inventory is preserved. All 31 unique internal destinations in that inventory were exercised; no internal destination errors were recorded. Both desktop dropdowns opened and exposed their expected links. The mobile menu opened, closed on Escape and submitted its search query. Desktop search also navigated to \`/search?q=print\`. The benefits action focused \`why-sign-up\` while retaining the clean home URL. See [journeys.json](../.taste-skill/after/journeys.json) and [accessibility.json](../.taste-skill/after/accessibility.json).
- Empty sign-in, signup and recovery submissions retained native validation (2, 5 and 1 invalid fields). No account creation, authenticated learner mutation, screenshot upload, real feedback send or external support contact was performed. The external support link was preserved, not used to message anyone.
- Axe with WCAG 2 A/AA and 2.1 AA tags found zero violations on the public homepage at 1440px and 390px in both light and dark themes. All 38 checked keyboard stops remained in view with visible focus. Reduced-motion content remained visible. This is limited automated evidence, not whole-site or assistive-technology compliance.
- Feedback empty-submit prevention and Escape draft preservation, font increase to 105% in an isolated browser context, and theme switching were exercised. The latest widget walkthrough recorded zero console errors and zero page errors. See [widgets.json](../.taste-skill/after/widgets.json).
- The final capture review exposed a hydration warning caused by changing the root entrance class before hydration. Rendering that class on the server and scheduling only the completion flag after hydration resolved the runtime error in the follow-up check.

### Source and repository verification

| Check | Executed result |
| --- | --- |
| Initial source lint | Failed in installed third-party taste files; [raw output](../.taste-skill/before/source-lint.txt) |
| Final project lint, max warnings zero | Passed after excluding local caches and unchanged third-party skill assets |
| App and Worker TypeScript checks | Passed |
| Unit tests | 113 files, 875 tests passed |
| Security tests | 21 files, 288 tests passed |
| Integration tests | 15 files, 120 tests passed |
| Coverage gate | Passed: 82% lines, 88.19% functions, 72.95% branches, 78.61% statements; password metrics meet the separate threshold |
| \`docs:validate\` and \`verify\` | Passed |
| Local database benchmark | Completed; no hosted capacity claim |
| Dependency audit | Exit 0 at high threshold; 8 findings remain (2 low, 6 moderate) |
| Runner native ASSETS check | Failed: missing Pyodide asset returned HTTP 503 |
| Configured runner-input command | Failed: Node 26 rejects \`--experimental-wasm-jspi\`; direct invocation then failed because the pinned local Pyodide assets are absent |
| Configured a11y/runner browser fixtures | Attempted in an isolated source fixture, blocked by dependency resolution before acceptance |
| Cloudflare build/bundle/analyse/Worker checks | Attempted in the isolated fixture, did not produce a valid deployable Worker; no Worker acceptance claimed |
| SBOM generation | Failed in configured command environment: \`bash\` unavailable on PATH |
| Configured secrets scan | Failed: \`python3\` unavailable; no clean scan claimed |

Raw command records live under [verification](../.taste-skill/verification/). An early sandboxed suite run had subprocess failures; the recorded passing core results above used the required subprocess access. The isolated fixture's automatic pnpm setup rewrote dependency links through its junction. The original installation was repaired from the unchanged lockfile using an offline copy, missing files/internal links and command shims were restored, normal root pnpm lint passed, the full unit suite passed again and the homepage returned HTTP 200. Dependency versions and the lockfile were not changed. The benchmark's unrelated tracked JSON refresh was restored to its starting content.

Pre-existing changes to \`.claude/settings.json\`, \`CLAUDE.md\`, \`docs/AGENT_LOG.md\`, \`docs/TESTING_EVIDENCE.md\`, \`next-env.d.ts\`, \`skills-lock.json\` and the already-present untracked tool/review files were preserved.

### Gate limitations, waivers and open findings

The standalone layout checker crashed with \`TypeError: r.sections is not iterable\`; it was not treated as a pass or edited. The full baseline consistency walk stalled and was interrupted. The gate's quick browser walk did complete. Many remaining findings depend on the kit's direct \`main > section > .wrap\` scaffold, full-screen section rhythm and picture requirements, which conflict with preserving this application's existing layout. Other findings remain real design requirements or unwaived checker findings. The static focus-outline warnings remain open even though the separate browser keyboard check demonstrated visible rings and in-view focus. Nothing was hidden from the checker and the kit files were not modified; copied assets have source/hash manifests.

Accepted waivers:

${waivers}

Copy lint retained existing curriculum wording only. No assumed prices, hours, contact identity or proof figures were introduced. Existing in-page copy/heading/action findings remain listed below.

<details>
<summary>All 37 open findings from the final gate</summary>

${findingList}

</details>

The final gate also reports 27 warnings; [the full gate output](../.taste-skill/after/gate-final.txt) and [consistency report](../.taste-skill/gate/consistency/report.json) retain them. No further design-fix rounds were run after the gate exhausted its three rounds. Build integration for the entrance marker was reconciled with app lint afterward without changing the section design.

`;
const file='docs/TESTING_EVIDENCE.md',old=fs.readFileSync(file,'utf8');if(old.includes('## Addendum 2026-11-08: PyLabs visual restyle'))throw Error('Restyle addendum already exists');fs.writeFileSync(file,old.trimEnd()+'\n\n'+body.trim()+'\n');
console.log('Wrote evidence with',gate.open.length,'open gate findings');
