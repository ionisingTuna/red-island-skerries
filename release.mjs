import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir,readdir,readFile,rm,writeFile} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readReleaseVersion,versionToken} from './release-version.mjs';

const root=fileURLToPath(new URL('./',import.meta.url));
const offline='Red-Island-Skerries.html';
const manifestName='release-manifest.json';
const hud=version=>`class="hud-version">V${version}</span>`;
const outputs=['dist','hosted-overlay',offline];
const hash=data=>createHash('sha256').update(data).digest('hex');
function run(script,args=[]){
 const proc=spawnSync(process.execPath,[script,...args],{cwd:root,stdio:'inherit'});
 if(proc.error)throw proc.error;
 if(proc.status!==0)throw new Error(`${script} stopped (${proc.signal||proc.status})`);
}
async function list(dir,prefix=''){
 const files=[];
 for(const entry of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name,'en'))){
  const key=prefix+entry.name,path=join(dir,entry.name);
  if(entry.isDirectory())files.push(...await list(path,key+'/'));
  else if(entry.isFile())files.push(key);
  else throw new Error(`Not a regular release file: ${key}`);
 }
 return files;
}
export async function releaseFiles(dir){
 return Promise.all((await list(dir)).filter(n=>n!==manifestName).map(async path=>{
  const bytes=await readFile(join(dir,path));return {path,size:bytes.length,sha256:hash(bytes)};
 }));
}
export async function verifyRelease(dir,version){
 const manifest=JSON.parse(await readFile(join(dir,manifestName),'utf8'));
 if(manifest.version!==version)throw new Error(`Expected release ${version}, found ${manifest.version}`);
 if(JSON.stringify(manifest.files)!==JSON.stringify(await releaseFiles(dir)))throw new Error('Artifacts no longer match the release manifest');
 return manifest;
}
async function verifyMarkup(dir,version){
 for(const name of [join('dist','index.html'),offline]){
  const html=await readFile(join(dir,name),'utf8');
  if(!html.includes(hud(version))||html.includes(versionToken))throw new Error(`${name} has the wrong game version`);
 }
 const markup=await readFile(join(dir,'hosted-overlay','walkMarkup.ts'),'utf8');
 if(!markup.includes(`export const releaseVersion = ${JSON.stringify(version)};`)||!markup.includes(JSON.stringify(hud(version)).slice(1,-1))||markup.includes(versionToken))throw new Error('Hosted overlay has the wrong game version');
}
async function prepare(dir,version){
 await mkdir(dirname(dir),{recursive:true});
 // Refuse to overwrite any existing directory or symlink, even on a retry.
 await mkdir(dir);
 try{
  await mkdir(join(dir,'hosted-overlay'));
  run('--test',['test.mjs','release.test.mjs']);
  run('node_modules/vite/bin/vite.js',['build','--outDir',join(dir,'dist')]);
  run('offline.mjs',[join(dir,offline)]);
  run('make-file-engine.mjs',[join(dir,'hosted-overlay')]);
  await verifyMarkup(dir,version);
  const manifest={version,outputs,files:await releaseFiles(dir)};
  await writeFile(join(dir,manifestName),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
  await verifyRelease(dir,version);
  console.log(`\nRelease ${version} prepared locally: ${dir}\nRun npm run check:release -- ${JSON.stringify(dir)} before uploading.\nCopy the hosted overlay into the existing hosted project; this command did not upload, merge, build remotely or publish.`);
 }catch(error){await rm(dir,{recursive:true,force:true});throw error;}
}
async function main([mode='prepare',directory,...extra]){
 const version=await readReleaseVersion();
 if(extra.length||!['prepare','verify'].includes(mode)||(mode==='verify'&&!directory))throw new Error('Usage: node release.mjs prepare [new-output-dir] | verify <output-dir>');
 const dir=resolve(directory||join(root,'dist-release',`v${version}`));
 if(mode==='prepare')await prepare(dir,version);
 else{const manifest=await verifyRelease(dir,version);await verifyMarkup(dir,version);console.log(`Verified ${manifest.files.length} staged files for ${version}`);}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 await main(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1;});
}
