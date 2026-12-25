import {readFile} from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import {WATER,makeGrid} from './geography.js';
import {pierSurface,pierApproach} from './harbour.js';
import {quayCopingRows,quayDeckHeight,quayEdgePoints,quayWashBreaks,quayWashColour} from './quay-edge.js';

const data=JSON.parse(await readFile(new URL('./osm-red-island.json',import.meta.url),'utf8'));
const buf=await readFile(new URL('./red-island-height.bin',import.meta.url));
const grid=makeGrid(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);

test('quay coping follows the same deck grade along the existing outline',()=>{
 const pier=pierSurface(data),a=[-244.61,-178.22],b=[-222.11,-179.57];
 assert.equal(quayEdgePoints(a,b)[1][0],-237);
 assert.deepEqual(quayEdgePoints([-243,3],[-216,5]).map(p=>p[0]),[-243,-237,-221,-216]);
 assert.deepEqual(quayEdgePoints([-216,5],[-243,3]).map(p=>p[0]),[-216,-221,-237,-243]);
 const rows=quayCopingRows(a,b);assert.equal(rows.length,3);
 rows.forEach(([lo,l,r,ro])=>{near(l[1]-lo[1],.114);near(r[1]-ro[1],.114);near(l[1]-.057,quayDeckHeight(l[0]));near(r[1]-.057,quayDeckHeight(r[0]));});
 near(pier.height(-234,-175),quayDeckHeight(-234));
 assert.equal(quayCopingRows(a,a).length,0);
});

test('shore opening still joins the dock and has no visual coping across it',()=>{
 const pier=pierSurface(data),approach=pierApproach(data,pier,grid.terrain),a=approach.front,b=pier.ring[pier.ring.indexOf(a)+1];
 const [lo,hi]=approach.opening;
 const at=z=>[a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]),z];
 near(hi-lo,3.7);
 assert.ok(quayCopingRows(a,at(lo)).flat().every(p=>p[2]<lo+.01));
 assert.ok(quayCopingRows(at(hi),b).flat().every(p=>p[2]>hi-.01));
 const last=approach.rows.at(-1)[1];near(last[1],pier.height(last[0],last[2]));
});

test('tide staining stays at water level rather than climbing with the ramp',()=>{
 assert.ok(quayWashBreaks.every((y,i)=>i===0||y>quayWashBreaks[i-1]));
 assert.ok(quayWashColour(WATER)[0]<quayWashColour(WATER+.43)[0]);
 assert.deepEqual(quayWashColour(quayDeckHeight(-243)),[1,1,1]);
 assert.deepEqual(quayWashColour(quayDeckHeight(-220)),[1,1,1]);
 for(const y of quayWashBreaks){const l=quayWashColour(y-.000001),r=quayWashColour(y+.000001);assert.ok(l.every((v,k)=>Math.abs(v-r[k])<.00001));}
});
