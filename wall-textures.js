// Wall surfaces for the mapped building shells.
//
// The shells borrowed a concrete tile from the terrain atlas, so every house
// read as the same smooth slab. These two surfaces are drawn once at load and
// reused by every material: a roughcast render with trowel mottling and grit,
// and a brick course with mortar joints and per-brick tone drift. Wall UVs are
// in metres, so one tile covers roughly 2.9 m of wall.
import * as T from 'three';

const lcg=(seed)=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);

export function roughcastTexture(quality){
 const size=quality?256:128,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
 const g=canvas.getContext('2d'),r=lcg(77311);
 g.fillStyle='#e7e2d6';g.fillRect(0,0,size,size);
 // Broad trowel mottling, then fine grit.
 for(let i=0;i<size*1.6;i++){
  const x=r()*size,y=r()*size,rad=1.5+r()*7,tone=r();
  g.fillStyle=tone>.5?`rgba(255,252,244,${.05+r()*.09})`:`rgba(120,112,98,${.04+r()*.08})`;
  g.beginPath();g.ellipse(x,y,rad,rad*(.5+r()*.7),r()*3,0,7);g.fill();
 }
 for(let i=0;i<size*5;i++){
  const x=r()*size,y=r()*size;
  g.fillStyle=r()>.5?`rgba(255,255,250,${.10+r()*.22})`:`rgba(84,80,70,${.08+r()*.20})`;
  g.fillRect(x,y,1,1);
 }
 // Weather streaks below the top of the tile.
 for(let i=0;i<10;i++){
  const x=r()*size,w=1+r()*2.5;
  g.fillStyle=`rgba(96,94,86,${.03+r()*.05})`;g.fillRect(x,0,w,size);
 }
 const tex=new T.CanvasTexture(canvas);
 tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=quality?8:4;
 return tex;
}

export function brickTexture(quality){
 const size=quality?256:128,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
 const g=canvas.getContext('2d'),r=lcg(31415);
 g.fillStyle='#b7ada0';g.fillRect(0,0,size,size);
 const rows=12,courses=size/rows,bricks=6,bw=size/bricks;
 for(let row=0;row<rows;row++){
  const offset=(row%2)*bw*.5;
  for(let col=-1;col<bricks;col++){
   const x=col*bw+offset,y=row*courses;
   const tone=118+r()*46,warm=r()*.22;
   g.fillStyle=`rgb(${Math.round(tone*(1+warm))},${Math.round(tone*.72)},${Math.round(tone*.58)})`;
   g.fillRect(x+1.1,y+1.1,bw-2.2,courses-2.2);
   g.fillStyle=`rgba(255,240,225,${.05+r()*.07})`;g.fillRect(x+1.1,y+1.1,bw-2.2,1);
   if(r()<.10){g.fillStyle='rgba(60,44,36,.16)';g.fillRect(x+1.1,y+1.1,bw-2.2,courses-2.2);}
  }
 }
 const tex=new T.CanvasTexture(canvas);
 tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=quality?8:4;
 return tex;
}
