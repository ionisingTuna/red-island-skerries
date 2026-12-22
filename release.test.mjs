import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {applyReleaseVersion,readReleaseVersion,versionToken} from './release-version.mjs';
import {releaseFiles,verifyRelease} from './release.mjs';

const scratch=async fn=>{
 const p=await mkdtemp(join(tmpdir(),'red-release-test-'));
 try{await fn(p);}finally{await rm(p,{recursive:true,force:true});}
};
test('one release marker produces the package version',async()=>{
 const version=await readReleaseVersion();
 assert.equal(applyReleaseVersion(`<span>V${versionToken}</span>`,version),`<span>V${version}</span>`);
 assert.throws(()=>applyReleaseVersion('missing',version),/exactly one/);
 assert.throws(()=>applyReleaseVersion(versionToken.repeat(2),version),/exactly one/);
 const source=await readFile(new URL('./index.html',import.meta.url),'utf8');
 assert.ok(applyReleaseVersion(source,version).includes(`class="hud-version">V${version}`));
});
test('package lock version drift prevents staging',()=>scratch(async dir=>{
 await writeFile(join(dir,'package.json'),JSON.stringify({version:'0.22.0'}));
 await writeFile(join(dir,'package-lock.json'),JSON.stringify({version:'0.21.0',packages:{'':{version:'0.21.0'}}}));
 await assert.rejects(readReleaseVersion(pathToFileURL(dir+'/')),/does not match/);
}));
test('staged hash verification rejects drift and unexpected extra outputs',()=>scratch(async dir=>{
 const p=join(dir,'game.html');await writeFile(p,'release bytes');
 await writeFile(join(dir,'release-manifest.json'),JSON.stringify({version:'0.22.0',files:await releaseFiles(dir)}));
 await verifyRelease(dir,'0.22.0');
 await assert.rejects(verifyRelease(dir,'0.23.0'),/Expected release/);
 await writeFile(p,'changed bytes');await assert.rejects(verifyRelease(dir,'0.22.0'),/no longer match/);
 await writeFile(p,'release bytes');await writeFile(join(dir,'extra'),'extra');
 await assert.rejects(verifyRelease(dir,'0.22.0'),/no longer match/);
}));
