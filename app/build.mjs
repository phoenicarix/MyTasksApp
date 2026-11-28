import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
const timestamps=readFileSync('app/timestamps.js','utf8');
const html=readFileSync('app/index.html','utf8').replace('/* shared timestamps */',()=>timestamps);
mkdirSync('dist/server',{recursive:true});
mkdirSync('dist/.openai',{recursive:true});
writeFileSync('dist/server/index.js','const html='+JSON.stringify(html)+';\n'+timestamps+'\n'+readFileSync('app/worker.mjs','utf8'));
copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
