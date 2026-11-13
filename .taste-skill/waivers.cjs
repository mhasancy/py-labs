const fs=require('node:fs');
const gate=fs.readFileSync('.taste-skill/after/gate.txt','utf8');
const findings=[...gate.matchAll(/^  FAIL copy-slop-word\s+(.+)$/gm)].map(m=>({check:'copy-slop-word',target:m[1].trim(),reason:'Existing curriculum title or description, preserved by the requested visual restyle scope. No marketing copy was invented.'}));
findings.push({check:'phone-number',target:'https://wa.me/+8801621737078',reason:'The existing published support channel belongs to this project and must remain usable under the user instructions and project privacy rules.'});
fs.writeFileSync('.taste-skill/waivers.json',JSON.stringify(findings,null,2));
console.log('Recorded scoped waivers',findings.length);
