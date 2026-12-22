import {defineConfig} from 'vite';
import {applyReleaseVersion,readReleaseVersion} from './release-version.mjs';

export default defineConfig(async()=>{
 const version=await readReleaseVersion();
 return {plugins:[{
  name:'red-island-release-version',
  transformIndexHtml(html){return applyReleaseVersion(html,version);}
 }]};
});
