import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
const html=readFileSync('app/index.html','utf8');
mkdirSync('dist/server',{recursive:true});
mkdirSync('dist/.openai',{recursive:true});
writeFileSync('dist/server/index.js','const html='+JSON.stringify(html)+';\n'+readFileSync('app/worker.mjs','utf8'));
copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
