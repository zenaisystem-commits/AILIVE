import fs from 'node:fs';
import path from 'node:path';
/** Architecture boundary: the engine package contains no retired UI/worlds and no broken imports. */
const roots=['src','adapters','sandbox-web','scripts'];
const forbiddenNames=[/(?:^|\/)(?:game|worlds|studio|observer|audit|assets|rendering|public|office|kiez)(?:\/|$)/i];
const forbiddenReferences=/\.\.\/(?:studio|observer|game|worlds|public)\//i;
const forbiddenWords=/\b(?:officeWorld|kiezWorld|OFFICE_LAYOUT|llm-router|resident-intentions)\b/;
const errors=[];
for(const root of roots){
  if(!fs.existsSync(root))continue;
  function walk(base){for(const entry of fs.readdirSync(base,{withFileTypes:true})){
    const filename=path.join(base,entry.name);
    if(forbiddenNames.some(pattern=>pattern.test(filename))&&!/audit\.mjs$/.test(filename))errors.push(`Forbidden path: ${filename}`);
    if(entry.isDirectory())walk(filename);
    else if(/\.(?:mjs|js|ts|json|html|css|md)$/.test(entry.name)){
      const contents=fs.readFileSync(filename,'utf8');
      if(filename!=='scripts/verify-boundary.mjs'&&forbiddenReferences.test(contents))errors.push(`Retired-reference leak: ${filename}`);
      if(filename!=='scripts/verify-boundary.mjs'&&!filename.startsWith('src/')&&!filename.endsWith('verify-current-world.mjs')&&forbiddenWords.test(contents))errors.push(`Legacy symbol in host code: ${filename}`);
      for(const match of contents.matchAll(/(?:from\s*['"]|import\s*\(\s*['"]|new\s+URL\s*\(\s*['"])(\.\.?\/[^'"]+)/g)){
        const loc=path.resolve(path.dirname(filename),match[1]);
        if(!fs.existsSync(loc)&&!(filename.endsWith('.ts')&&loc.endsWith('.js')&&fs.existsSync(loc.slice(0,-3)+'.ts')))errors.push(`Broken relative import ${filename} -> ${match[1]}`);
      }
    }
  }}walk(root);
}
for(const folder of ['docs','.']){
  for(const name of fs.readdirSync(folder).filter(n=>n.endsWith('.md'))){
    const filename=path.join(folder,name);
    if(/\]\(file:\/\//i.test(fs.readFileSync(filename,'utf8')))errors.push(`Non-portable local file link: ${filename}`);
  }
}
if(errors.length){console.error(errors.join('\n'));process.exit(1);}
console.log('Boundary: engine package contains one world, no retired UI and no broken imports.');
