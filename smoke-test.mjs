// Unified smoke test: runs the production build, then checks dist output, asset links and package.json script targets. No browser, no network.
import {spawnSync} from 'node:child_process';
import {existsSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join, dirname} from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));
const failures = [];
const pass = (msg) => console.log(`PASS ${msg}`);
const fail = (msg) => { failures.push(msg); console.error(`FAIL ${msg}`); };

// 1. Production build.
const build = spawnSync('npm', ['run', 'build'], {cwd: root, stdio: 'inherit', shell: process.platform === 'win32'});
if (build.status === 0) pass('npm run build');
else fail(`npm run build exited with ${build.status ?? build.error?.message}`);

// 2. dist/index.html exists and every local asset it references exists in dist.
const dist = join(root, 'dist');
const indexPath = join(dist, 'index.html');
if (existsSync(indexPath)) {
  pass('dist/index.html exists');
  const html = readFileSync(indexPath, 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  const local = [...new Set(refs)].filter((r) => !/^(https?:|data:|mailto:|#)/.test(r));
  for (const ref of local) {
    const clean = ref.split(/[?#]/)[0].replace(/^\//, '');
    if (!clean) continue;
    if (existsSync(join(dist, clean))) pass(`asset link resolves: ${ref}`);
    else fail(`asset link missing in dist: ${ref}`);
  }
  if (local.length === 0) fail('dist/index.html has no local asset references to check');
} else {
  fail('dist/index.html missing after build');
}

// 3. Every .mjs file named in package.json scripts exists in the repo.
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
for (const [name, cmd] of Object.entries(pkg.scripts ?? {})) {
  for (const file of cmd.match(/[\w.-]+\.mjs/g) ?? []) {
    if (existsSync(join(root, file))) pass(`script ${name} target exists: ${file}`);
    else fail(`script ${name} references missing file: ${file}`);
  }
}

if (failures.length) {
  console.error(`\n${failures.length} smoke check(s) failed.`);
  process.exitCode = 1;
} else {
  console.log('\nAll smoke checks passed.');
}
