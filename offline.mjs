import { build } from 'vite';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// Build the same game as a completely offline HTML file. No CDN or local server.
const temp = await mkdtemp(join(tmpdir(), 'red-island-'));
const out = resolve(process.argv[2] || 'red-island-offline.html');
try {
  // This script embeds only the entry and stylesheet. Inline dynamic imports too.
  await build({mode:'offline',build:{outDir:temp,emptyOutDir:true,assetsInlineLimit:3_000_000,chunkSizeWarningLimit:4600,rolldownOptions:{output:{codeSplitting:false}}}});
  let html=await readFile(join(temp,'index.html'),'utf-8');
  const js=html.match(/<script\s+type="module"[^>]*\bsrc="([^"]+)"[^>]*><\/script>/);
  const style=html.match(/<link\s+rel="stylesheet"[^>]*\bhref="([^"]+)"[^>]*>/);
  if(!js||!style)throw new Error('Unexpected Vite output. Offline copy was not written.');
  const script=await readFile(join(temp,js[1]),'utf-8'),css=await readFile(join(temp,style[1]),'utf-8');
  html=html.replace(js[0],'').replace(style[0],()=>`<style>${css}</style>`).replace('</body>',()=>`<script type="module">${script.replace(/<\/script/gi,'<\\/script')}</script>\n</body>`);
  await writeFile(out,html);
  console.log(`Offline build: ${out} (${Buffer.byteLength(html)} bytes)`);
}finally{await rm(temp,{recursive:true,force:true});}
