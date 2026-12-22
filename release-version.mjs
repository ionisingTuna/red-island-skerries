import {readFile} from 'node:fs/promises';

export const versionToken='__RED_ISLAND_VERSION__';
export async function readReleaseVersion(root=new URL('./',import.meta.url)){
 const read=async name=>JSON.parse(await readFile(new URL(name,root),'utf8'));
 const [pkg,lock]=await Promise.all([read('package.json'),read('package-lock.json')]);
 const version=pkg.version;
 if(typeof version!=='string'||!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version))throw new Error('package.json needs a valid release version');
 if(lock.version!==version||lock.packages?.['']?.version!==version)throw new Error(`package-lock.json does not match ${version}; use npm version --no-git-tag-version`);
 return version;
}
export function applyReleaseVersion(html,version){
 const hits=html.split(versionToken);
 if(hits.length!==2)throw new Error('Expected exactly one game version marker in the markup');
 return hits.join(version);
}
