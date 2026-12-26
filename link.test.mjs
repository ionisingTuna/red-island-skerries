import assert from 'node:assert/strict';
import test from 'node:test';
import { linkRoute, linkTownLength, linkTownLimit, linkDepartureHeight, linkLength, linkPoint, linkHeight, linkBlocked, linkSurface, inLink } from './link-layout.js';
import { manowarJunction, manowarMarker, inManowar, courtloughLinkHeight, manowarHeight, toManowar } from './manowar-layout.js';

test('link road joins Strand Street to the Old Coach Road junction', () => {
  assert.ok(Math.hypot(linkRoute[0][0] + 250, linkRoute[0][1] - 467) < 1);
  const end = linkRoute[linkRoute.length - 1];
  assert.ok(Math.hypot(end[0] - manowarJunction.x, end[1] - manowarJunction.z) < 1.5);
  assert.ok(linkLength > 380 && linkLength < 460, `link length ${linkLength}`);
  assert.ok(inManowar(manowarMarker.x, manowarMarker.z));
});

test('link road centreline is continuous, passable and gently graded', () => {
  let previous = null;
  for (let along = 0; along <= linkLength; along += 2) {
    const p = linkPoint(along, 0);
    assert.ok(inLink(p.x, p.z), `in link at ${along}`);
    assert.equal(linkBlocked(p.x, p.z), false, `blocked at ${along}`);
    assert.equal(linkSurface(p.x, p.z), 'asphalt', `surface at ${along}`);
    const h = linkHeight(p.x, p.z);
    if (previous !== null) assert.ok(Math.abs(h - previous) < .12, `grade at ${along}`);
    previous = h;
  }
});

test('link cottages and hedgerows block, driveways stay open', () => {
  const cottage = linkPoint(72, -17);
  assert.equal(linkBlocked(cottage.x, cottage.z), true);
  const driveway = linkPoint(72, -6.4);
  assert.equal(linkBlocked(driveway.x, driveway.z), false);
  const hedge = linkPoint(90, 6.4);
  assert.equal(linkBlocked(hedge.x, hedge.z), true);
});

test('Courtlough seam blends terrain below the movement step limit', () => {
  for (const side of [-6, -3, 0, 3, 6]) {
    let previous = null;
    for (let along = linkLength - 80; along <= linkLength; along += .5) {
      const p = linkPoint(along, side);
      const h = courtloughLinkHeight(p.x, p.z);
      if (previous !== null) assert.ok(Math.abs(h - previous) < .46, `seam step side ${side} at ${along}: ${h - previous}`);
      previous = h;
    }
  }
  for (const p of [manowarJunction, manowarMarker]) {
    assert.ok(Math.abs(courtloughLinkHeight(p.x, p.z) - manowarHeight(...toManowar(p.x, p.z))) < 1e-9);
  }
});

test('fly bounds keep the v0.32 envelope', async () => {
  const { readFile } = await import('node:fs/promises');
  const main = await readFile(new URL('./main.js', import.meta.url), 'utf8');
  assert.ok(main.includes('flyer.x=clamp(flyer.x+dx*dt,-2280,2280)'));
  assert.ok(main.includes('flyer.z=clamp(flyer.z+dz*dt,-2280,2280)'));
});


test('Strand departure follows the mapped centreline until the coastal edge',async()=>{
 const {readFile}=await import('node:fs/promises');
 const data=JSON.parse(await readFile(new URL('./osm-red-island.json',import.meta.url)));
 const road=data.paths.find(([id])=>id===6167651)[1];
 const {lineDistance}=await import('./geography.js');
 for(let at=0;at<=linkTownLength;at+=1){
  const {x,z}=linkPoint(at,0);
  assert.ok(lineDistance(x,z,road)<1e-6,`${at} m`);
  for(const side of [-6.4,6.4]){
   const p=linkPoint(at,side);
   assert.equal(linkBlocked(p.x,p.z),false);
  }
 }
 const land=()=>4.18;
 assert.equal(linkDepartureHeight(-239,linkTownLimit-.001,land,5),4.18);
 assert.equal(linkDepartureHeight(-239,linkTownLimit,land,5),4.18);
 assert.ok(linkDepartureHeight(-239,linkTownLimit+.001,land,5)-4.18<1e-6);
 assert.equal(linkDepartureHeight(-239,linkTownLimit+32,land,5),5);
});
