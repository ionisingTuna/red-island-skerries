import {build} from 'vite';
import {spawnChoices} from './spawn-places.js';import {resolve} from 'node:path';import {writeFile,readFile} from 'node:fs/promises';
const dir=resolve(process.argv[2]||'.');
const out=await build({build:{write:false,lib:{entry:resolve('main.js'),name:'RedIsland',formats:['es'],fileName:'red-engine'},minify:true,chunkSizeWarningLimit:3000}});
const js=out[0].output.find(x=>x.type==='chunk'&&x.isEntry);
if(!js?.exports.includes('mountWalk'))throw new Error('Game entry not exported');
await writeFile(resolve(dir,'red-engine.js'),js.code);
const html=(await readFile('index.html','utf8')).split('<body class="red-walk">')[1].split('<script type="module"')[0].trim();
await writeFile(resolve(dir,'walkMarkup.ts'),'export const walkMarkup = '+JSON.stringify(html)+';\nexport const spawnChoices = '+JSON.stringify(spawnChoices)+';\n');
