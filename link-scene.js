import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, mix } from './geography.js';
import { linkRoute, linkBounds, linkHeight, linkNearest, linkPoint, linkLength, linkBuildingSpots, linkGateAlong, linkTownLimit, linkTownLength, linkSceneryStart, linkSigns } from './link-layout.js';
import { LINK_SIGN_DEPTH, linkSignBoardPose } from './link-sign-mount.js';

// Aerial reference note: field parcel colours below are procedural and
// reference-derived only. No satellite or aerial imagery is shipped.
// See SOURCES.md for the licence evaluation.
const fieldPalette = [0x6d7f45, 0x7c8a4e, 0x5f7340, 0x87935a, 0x718552, 0x667a48, 0x7f8c55]
  .map(c => new T.Color(c));
const rand = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function box(list, w, h, d, x, y, z, yaw = 0) {
  const g = new T.BoxGeometry(w, h, d);
  g.applyMatrix4(new T.Matrix4().makeRotationY(yaw).setPosition(x, y, z));
  list.push(g);
}

function terrainMesh(heightAt, quality) {
  const step = quality ? 4 : 8;
  const nx = Math.ceil((linkBounds.x1 - linkBounds.x0) / step);
  const z0=linkTownLimit;
  const nz = Math.ceil((linkBounds.z1 - z0) / step);
  const geo = new T.PlaneGeometry(linkBounds.x1 - linkBounds.x0, linkBounds.z1 - z0, nx, nz);
  geo.rotateX(-Math.PI / 2);
  geo.translate((linkBounds.x0 + linkBounds.x1) / 2, 0, (z0 + linkBounds.z1) / 2);
  const p = geo.attributes.position, colours = new Float32Array(p.count * 3);
  const r = rand(90210), grain = new Float32Array(p.count).map(() => (r() - .5) * .09);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, heightAt(x, z) - .04);
    const near = linkNearest(x, z);
    // Field parcels either side of the road, changing along its length.
    const parcel = Math.abs(Math.floor(near.along / 46) * 3 + (near.side > 0 ? 1 : 0) +
      Math.floor(Math.abs(near.side) / 34)) % fieldPalette.length;
    const c = fieldPalette[parcel].clone();
    const verge = clamp(1 - Math.abs(near.distance - 5.4) / 3.2, 0, 1);
    c.lerp(new T.Color(0x8a8a5f), verge * .55);
    const shade = 1 + grain[i] + Math.sin(x * .11 + z * .07) * .025;
    colours.set([c.r * shade, c.g * shade, c.b * shade], i * 3);
  }
  geo.setAttribute('color', new T.BufferAttribute(colours, 3));
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  mesh.name = 'Road to Courtlough fields';
  mesh.receiveShadow = true;
  return mesh;
}

function roadRibbon(heightAt) {
  const texture = canvasTex(128, 256, (c, w, h) => {
    const r = rand(4411);
    c.fillStyle = '#5b5e60'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) {
      const g = 78 + Math.floor(r() * 42);
      c.fillStyle = `rgb(${g},${g + 2},${g})`;
      c.fillRect(r() * w, r() * h, 1.6, 1.6);
    }
    // Worn edge lines and a dashed centre line, Irish rural road style.
    c.fillStyle = '#d8d2bd'; c.fillRect(5, 0, 3, h); c.fillRect(w - 8, 0, 3, h);
    c.fillStyle = '#e8e2cc'; c.fillRect(w / 2 - 2, 18, 4, 74);
    c.fillStyle = 'rgba(40,42,40,.35)';
    c.fillRect(26, 0, 17, h); c.fillRect(w - 43, 0, 17, h);
  });
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  const pos = [], uv = [], index = [];
  const first=linkTownLength-9,samples=Math.floor((linkLength-first)/3);
  for (let i = 0; i <= samples; i++) {
    const along = mix(first,linkLength,i/samples);
    for (const side of [-3.1, 3.1]) {
      const p = linkPoint(along, side);
      pos.push(p.x, heightAt(p.x, p.z) + .055, p.z);
      uv.push(side < 0 ? 0 : 1, along / 9);
    }
    if (i) { const a = i * 2; index.push(a - 2, a, a - 1, a - 1, a, a + 1); }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(index); geo.computeVertexNormals();
  const surface=new T.MeshStandardMaterial({
    map:texture,roughness:.94,polygonOffset:true,polygonOffsetFactor:-1,
    transparent:true,depthWrite:false,
  });
  // Ease the rural asphalt onto the existing coastal asphalt before the
  // terrain ends. Both meshes use the same ground height in the overlap.
  surface.onBeforeCompile=s=>{
    s.uniforms.uLinkAsphaltFirst={value:first/9};
    s.uniforms.uLinkAsphaltJoin={value:(linkTownLength-.3)/9};
    s.fragmentShader='uniform float uLinkAsphaltFirst;\nuniform float uLinkAsphaltJoin;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',
      'diffuseColor.a *= smoothstep(uLinkAsphaltFirst,uLinkAsphaltJoin,vMapUv.y);\n#include <alphatest_fragment>');
  };
  const mesh=new T.Mesh(geo,surface);
  mesh.name = 'Road to Courtlough asphalt';
  mesh.receiveShadow = true;
  return mesh;
}

function footpath(heightAt) {
  const pos = [], index = [];
  const first=linkTownLength,samples=Math.floor((linkLength-first)/4);
  for (let i = 0; i <= samples; i++) {
    const along = mix(first,linkLength,i/samples);
    for (const side of [-4.75, -3.35, 3.35, 4.75]) {
      const p = linkPoint(along, side);
      pos.push(p.x, heightAt(p.x, p.z) + .07, p.z);
    }
    if (i) {
      const a = i * 4;
      index.push(a - 4, a, a - 3, a - 3, a, a + 1);
      index.push(a - 2, a + 2, a - 1, a - 1, a + 2, a + 3);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(index); geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ color: 0x9a958a, roughness: 1 }));
  mesh.name = 'Road to Courtlough footpaths';
  mesh.receiveShadow = true;
  return mesh;
}

function hedgesAndTrees(heightAt, quality) {
  const group = new T.Group();
  const hedgeGeos = [], trunkGeos = [], canopyGeos = [];
  const r = rand(7311);
  for (let along = linkSceneryStart+1.8; along < linkLength - 14; along += 3.4) {
    for (const side of [-6.4, 6.4]) {
      const driveway = linkBuildingSpots.some(b => Math.abs(b.along - along) < 5.5 && Math.sign(b.side) === Math.sign(side));
      const gate = linkGateAlong.some(gateAlong => Math.abs(gateAlong - along) < 3.8);
      if (driveway || gate) continue;
      const p = linkPoint(along + (r() - .5) * 1.4, side + (r() - .5) * .5);
      const h = .82 + r() * .5;
      box(hedgeGeos, 3.5, h, .92, p.x, heightAt(p.x, p.z) + h / 2 - .08, p.z, p.yaw);
    }
  }
  const treeCount = quality ? 64 : 34;
  for (let i = 0; i < treeCount; i++) {
    const along = mix(linkSceneryStart+10,linkLength-12,r());
    const side = (r() < .5 ? -1 : 1) * (10 + r() * 30);
    const p = linkPoint(along, side), y = heightAt(p.x, p.z);
    const trunkH = 2.1 + r() * 1.5;
    const trunk = new T.CylinderGeometry(.13, .2, trunkH, 5);
    trunk.translate(p.x, y + trunkH / 2, p.z); trunkGeos.push(trunk);
    const blobs = quality ? 3 : 2;
    for (let b = 0; b < blobs; b++) {
      const s = 1.35 + r() * 1.25;
      const blob = new T.IcosahedronGeometry(s, 1);
      blob.scale(1, .82, 1);
      blob.translate(p.x + (r() - .5) * 1.5, y + trunkH + s * .72 + b * .55, p.z + (r() - .5) * 1.5);
      canopyGeos.push(blob);
    }
  }
  const add = (geos, material, name) => {
    if (!geos.length) return;
    const mesh = new T.Mesh(mergeGeometries(geos), material);
    mesh.name = name; mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
  };
  add(hedgeGeos, new T.MeshStandardMaterial({ color: 0x46543a, roughness: 1, flatShading: true }), 'Link road hedgerows');
  add(trunkGeos, new T.MeshStandardMaterial({ color: 0x5a4632, roughness: 1 }), 'Link road tree trunks');
  add(canopyGeos, new T.MeshStandardMaterial({ color: 0x55663f, roughness: 1, flatShading: true }), 'Link road tree canopies');
  return group;
}

function gatesAndMarkers(heightAt) {
  const group = new T.Group();
  const postGeos = [], capGeos = [];
  for (const along of linkGateAlong) {
    for (const side of [-6.4, 6.4]) {
      for (const offset of [-2.35, 2.35]) {
        const p = linkPoint(along + offset, side), y = heightAt(p.x, p.z);
        const post = new T.CylinderGeometry(.09, .11, 1.15, 6);
        post.translate(p.x, y + .57, p.z); postGeos.push(post);
        const cap = new T.SphereGeometry(.14, 8, 6);
        cap.translate(p.x, y + 1.18, p.z); capGeos.push(cap);
      }
    }
  }
  // Cream-topped waymarkers every 50 m make the compressed route read
  // as one continuous walk in both directions, even in fog or at night.
  for (let along = 100; along < linkLength - 20; along += 50) {
    const side = Math.floor(along / 50) % 2 ? -5.25 : 5.25;
    const p = linkPoint(along, side), y = heightAt(p.x, p.z);
    const post = new T.CylinderGeometry(.07, .09, .92, 6);
    post.translate(p.x, y + .46, p.z); postGeos.push(post);
    const cap = new T.BoxGeometry(.30, .16, .30);
    cap.applyMatrix4(new T.Matrix4().makeRotationY(p.yaw).setPosition(p.x, y + .98, p.z));
    capGeos.push(cap);
  }
  const posts = new T.Mesh(mergeGeometries(postGeos),
    new T.MeshStandardMaterial({ color: 0x5a4632, roughness: .95 }));
  posts.name = 'Link road gate and waymarker posts'; posts.castShadow = true; group.add(posts);
  const caps = new T.Mesh(mergeGeometries(capGeos),
    new T.MeshStandardMaterial({ color: 0xe8dcc0, roughness: .8 }));
  caps.name = 'Link road waymarker caps'; group.add(caps);
  return group;
}

function cottages(heightAt, lit) {
  const group = new T.Group();
  for (const b of linkBuildingSpots) {
    const y = heightAt(b.x, b.z);
    const house = new T.Group();
    house.position.set(b.x, y - .12, b.z);
    house.rotation.y = b.yaw + (b.side > 0 ? Math.PI : 0);
    const walls = new T.Mesh(new T.BoxGeometry(b.w, b.h, b.d),
      new T.MeshStandardMaterial({ color: b.wall, roughness: .92 }));
    walls.position.y = b.h / 2; walls.castShadow = walls.receiveShadow = true; house.add(walls);
    const roofGeo = new T.CylinderGeometry(0, Math.hypot(b.w / 2 + .45, b.d / 2 + .45), 2.1, 4, 1);
    const roof = new T.Mesh(roofGeo, new T.MeshStandardMaterial({ color: b.roof, roughness: .95, flatShading: true }));
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1, 1, (b.d + .9) / (b.w + .9));
    roof.position.y = b.h + 1.02; roof.castShadow = true; house.add(roof);
    const chimney = new T.Mesh(new T.BoxGeometry(.62, 1.5, .62),
      new T.MeshStandardMaterial({ color: 0x8a7a68, roughness: 1 }));
    chimney.position.set(b.w * .28, b.h + 1.7, 0); house.add(chimney);
    const windowMat = new T.MeshStandardMaterial({
      color: 0x2c3a3c, roughness: .25, metalness: .1,
      emissive: 0xffb45e, emissiveIntensity: 0,
    });
    windowMat.onBeforeCompile = s => {
      s.uniforms.uLinkLit = lit;
      s.fragmentShader = 'uniform float uLinkLit;\n' + s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(.55,.30,.10) * uLinkLit;');
    };
    windowMat.customProgramCacheKey = () => 'link-window';
    for (const wx of [-b.w * .3, 0, b.w * .3]) {
      const win = new T.Mesh(new T.PlaneGeometry(1.05, 1.25), windowMat);
      win.position.set(wx, b.h * .55, b.d / 2 + .03); house.add(win);
    }
    const door = new T.Mesh(new T.PlaneGeometry(1.0, 2.1),
      new T.MeshStandardMaterial({ color: 0x39514a, roughness: .8 }));
    door.position.set(b.w * .16, 1.05, b.d / 2 + .03); house.add(door);
    group.add(house);
  }
  return group;
}

function signpost(heightAt, along, side, lines) {
  const p = linkPoint(along, side), y = heightAt(p.x, p.z);
  const group = new T.Group();
  group.position.set(p.x, y, p.z);
  const post = new T.Mesh(new T.CylinderGeometry(.07, .09, 2.7, 6),
    new T.MeshStandardMaterial({ color: 0x4c4438, roughness: .9 }));
  post.position.y = 1.35; post.castShadow = true; group.add(post);
  const boardGeo = new T.BoxGeometry(2.5, .36, LINK_SIGN_DEPTH);
  const uv = boardGeo.attributes.uv;
  // Keep a single material: only the +Z face samples the labelled panel.
  // Sides and back sample the dark painted metal swatch at the left edge.
  for(let i=0;i<uv.count;i++){
    const front=i>=16&&i<20;
    uv.setXY(i,front?(16+uv.getX(i)*495)/512:4/512,front?uv.getY(i):.5);
  }
  lines.forEach(([text, yaw], i) => {
    const tex = canvasTex(512, 72, (c, w, h) => {
      c.fillStyle = '#343d37'; c.fillRect(0, 0, w, h);
      const enamel=c.createLinearGradient(0,0,0,h);
      enamel.addColorStop(0,'#f5edd7');enamel.addColorStop(1,'#dbd1b7');
      c.fillStyle=enamel;c.fillRect(21,5,w-26,h-10);
      c.fillStyle = '#22302a'; c.font = 'bold 38px system-ui';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(text, 264, h / 2 + 2);
      c.fillStyle='#696b5d';
      for(const y of [11,61]){c.beginPath();c.arc(264,y,2.2,0,2*Math.PI);c.fill();}
    });
    const board = new T.Mesh(boardGeo,new T.MeshStandardMaterial({ map: tex, roughness: .85 }));
    const pose=linkSignBoardPose(p.yaw,yaw,i);
    board.position.set(pose.x,pose.y,pose.z);
    board.rotation.y = pose.yaw;
    board.castShadow = true;
    group.add(board);
  });
  return group;
}

function lamps(heightAt, lit) {
  const group = new T.Group();
  const poleGeos = [], heads = [];
  for (let along = linkSceneryStart+26; along < linkLength - 20; along += 58) {
    const side = Math.floor(along / 58) % 2 ? -5.3 : 5.3;
    const p = linkPoint(along, side), y = heightAt(p.x, p.z);
    const pole = new T.CylinderGeometry(.06, .08, 4.4, 6);
    pole.translate(p.x, y + 2.2, p.z); poleGeos.push(pole);
    heads.push([p.x, y + 4.45, p.z]);
  }
  const poles = new T.Mesh(mergeGeometries(poleGeos),
    new T.MeshStandardMaterial({ color: 0x3c4442, roughness: .7, metalness: .35 }));
  poles.name = 'Link road lamp posts'; group.add(poles);
  const headMat = new T.MeshStandardMaterial({ color: 0xfff2cf, emissive: 0xffc978, emissiveIntensity: 0 });
  headMat.onBeforeCompile = s => {
    s.uniforms.uLinkLit = lit;
    s.fragmentShader = 'uniform float uLinkLit;\n' + s.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0,.72,.38) * uLinkLit * 1.6;');
  };
  headMat.customProgramCacheKey = () => 'link-lamp';
  for (const [x, y, z] of heads) {
    const head = new T.Mesh(new T.SphereGeometry(.17, 10, 8), headMat);
    head.position.set(x, y, z); group.add(head);
  }
  return group;
}

// Standing crops either side of the road. Parcels follow the same pattern as the
// ground colours, so a wheat field lines up with the ground under it, fallow
// parcels stay bare, and the rows run along the road like a drilled field.
function cropFields(heightAt) {
  const r = rand(778213);
  const quad = new T.PlaneGeometry(1.06, .9, 1, 1);
  quad.translate(0, .42, 0);
  const crossed = mergeGeometries([quad, quad.clone().rotateY(Math.PI / 2)]);
  // Alpha cut stalks rather than solid cards, so the crop reads as stems up close.
  const stalks = canvasTex(96, 128, (c, w, h) => {
    const q = rand(5521);
    c.clearRect(0, 0, w, h);
    for (let i = 0; i < 30; i++) {
      const x = 3 + q() * (w - 6), lean = (q() - .5) * 12, tall = h * (.58 + q() * .42);
      const g = 150 + Math.floor(q() * 50);
      c.strokeStyle = `rgba(${g + 46},${g + 18},${Math.floor(g * .55)},${.8 + q() * .2})`;
      c.lineWidth = 1.2 + q() * 1.6;
      c.beginPath(); c.moveTo(x, h); c.quadraticCurveTo(x + lean * .4, h - tall * .6, x + lean, h - tall); c.stroke();
      c.fillStyle = c.strokeStyle;
      for (let k = 0; k < 4; k++) c.fillRect(x + lean - 1.5, h - tall + k * 4.4, 3, 2.4);
    }
  });
  const material = new T.MeshStandardMaterial({ map: stalks, alphaTest: .42, roughness: 1, side: T.DoubleSide });
  const wheat = new T.Color(0xcfae5c), straw = new T.Color(0xa79a51);
  const nearHouse = (x, z) => linkBuildingSpots.some(b => Math.hypot(b.x - x, b.z - z) < 9);
  const places = [], colours = [];
  for (let along = linkSceneryStart + 12; along < linkLength - 12; along += 1.0) {
    for (const sideSign of [-1, 1]) {
      for (let off = 9; off < 42; off += 1.1) {
        const parcel = Math.abs(Math.floor(along / 46) * 3 + (sideSign > 0 ? 1 : 0) + Math.floor(off / 34)) % fieldPalette.length;
        if (parcel % 3 === 2 || r() < .12) continue;
        const p = linkPoint(along, sideSign * (off + (r() - .5) * .7));
        if (nearHouse(p.x, p.z) || heightAt(p.x, p.z) < .35) continue;
        places.push([p.x, heightAt(p.x, p.z), p.z, r()]);
        colours.push(parcel % 3 === 0 ? wheat : straw);
      }
    }
  }
  const mesh = new T.InstancedMesh(crossed, material, places.length);
  const o = new T.Object3D(), c = new T.Color();
  places.forEach(([x, y, z, k], i) => {
    o.position.set(x, y - .05, z);
    o.rotation.set(0, k * Math.PI, (k - .5) * .06);
    const tall = .72 + k * .55;
    o.scale.set(.85 + k * .4, tall, .85 + k * .4);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    c.copy(colours[i]).multiplyScalar(.88 + k * .24);
    mesh.setColorAt(i, c);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.name = 'Field crops';
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

// Irish rural roads drain into a shallow ditch inside the hedge. Three points per
// station give the inner lip, the wet bottom and the outer lip.
function roadsideDitches(heightAt) {
  const r = rand(33017);
  const pos = [], col = [], idx = [];
  const grass = new T.Color(0x7b8850), earth = new T.Color(0x2b2a20), wet = new T.Color(0x121715);
  const first = linkTownLength - 6, last = linkLength - 14, step = 2.2;
  const skip = along => linkBuildingSpots.some(b => Math.abs(b.along - along) < 6 && b.side !== 0)
    || linkGateAlong.some(g => Math.abs(g - along) < 4);
  for (const sign of [-1, 1]) {
    let start = pos.length / 3;
    for (let along = first; along <= last; along += step) {
      if (skip(along)) {
        if (pos.length / 3 - start >= 4) idx.push(...strip(start, pos.length / 3, 3));
        start = pos.length / 3;
        continue;
      }
      const lip = linkPoint(along, sign * 4.75), mid = linkPoint(along, sign * 5.5), out = linkPoint(along, sign * 6.55);
      const jitter = (r() - .5) * .06;
      pos.push(lip.x, heightAt(lip.x, lip.z) + .035, lip.z);
      pos.push(mid.x, heightAt(mid.x, mid.z) - .11 + jitter, mid.z);
      pos.push(out.x, heightAt(out.x, out.z) + .035, out.z);
      col.push(grass.r, grass.g, grass.b);
      col.push(wet.r, wet.g, wet.b);
      col.push(earth.r, earth.g, earth.b);
    }
    if (pos.length / 3 - start >= 4) idx.push(...strip(start, pos.length / 3, 3));
  }
  function strip(from, to, width) {
    const out = [];
    for (let i = from; i + width * 2 - 1 < to; i += width) {
      for (let k = 0; k < width - 1; k++) {
        const a = i + k, b = i + k + 1, c = i + width + k, d = i + width + k + 1;
        out.push(a, c, b, b, c, d);
      }
    }
    return out;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: .62, side: T.DoubleSide }));
  mesh.name = 'Roadside ditches';
  mesh.receiveShadow = true;
  return mesh;
}

export function makeLinkRoad(scene, quality, lit, heightAt = linkHeight) {
  const root = new T.Group();
  root.name = 'Road to Courtlough';
  const terrain = terrainMesh(heightAt, quality);
  const hedges = hedgesAndTrees(heightAt, quality);
  const houses = cottages(heightAt, lit);
  const lampGroup = lamps(heightAt, lit);
  root.add(terrain);
  root.add(roadRibbon(heightAt));
  root.add(footpath(heightAt));
  root.add(hedges);
  root.add(roadsideDitches(heightAt));
  root.add(cropFields(heightAt));
  root.add(gatesAndMarkers(heightAt));
  root.add(houses);
  root.add(lampGroup);
  root.add(signpost(heightAt, linkSigns.town, 5.6, [['Man O\'War', Math.PI], ['Skerries', 0]]));
  root.add(signpost(heightAt, 224, 5.8, [['Man O\'War', Math.PI], ['Skerries', 0]]));
  root.add(signpost(heightAt, linkLength - 26, -5.6, [['Skerries', 0], ['Man O\'War', Math.PI]]));
  scene.add(root);
  // Around the pub the surveyed Courtlough ground already covers the
  // fields, so cull only the duplicate link terrain there. Hedges,
  // cottages, lamps, gates and the blended road stay visible through
  // the junction instead of vanishing as a group.
  const setNearPub = near => { terrain.visible = !near; };
  return { root, setNearPub };
}
export { linkRoute };
