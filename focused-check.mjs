import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const checks={
 unit:[['--test','test.mjs','release.test.mjs'],{}],
 release:[['--test','release.test.mjs'],{}],
 harbour:[['browser-test.mjs'],{TEST_GROUP:'harbour',SOFT_GL:'1'}],
 graphics:[['graphics-browser-test.mjs'],{}],
 shoals:[['shoals-browser-test.mjs'],{}],
 touch:[['browser-test.mjs'],{TEST_GROUP:'touch-options',SOFT_GL:'1'}],
 movement:[['browser-test.mjs'],{TEST_GROUP:'focus',SOFT_GL:'1'}],
 skate:[['browser-test.mjs'],{TEST_GROUP:'skate',SOFT_GL:'1'}],
};
const [name='unit',...extra]=process.argv.slice(2);
if(!Object.hasOwn(checks,name)||extra.length){console.error(`Choose one check: ${Object.keys(checks).join(', ')}`);process.exit(2);}
const [args,env]=checks[name],p=spawnSync(process.execPath,args,{cwd:fileURLToPath(new URL('./',import.meta.url)),env:{...process.env,...env},stdio:'inherit'});
if(p.error)throw p.error;
process.exitCode=p.status??1;
