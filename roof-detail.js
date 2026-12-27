import * as T from 'three';

// Roof helpers for the mapped building shells.
//
// Footprints are rectangles of a few metres to twenty, and the old roof was a
// slab just above the eaves, so every house in town read as a flat lid. The
// pitch below comes from the short side of the footprint, which keeps a deep
// terrace and a small cottage looking like the same kind of building.
export function roofPitch(vertices){
 if(vertices.length!==4)return 0;
 const area=Math.abs(vertices.reduce((a,[x,z],i)=>{const [u,v]=vertices[(i+1)%4];return a+x*v-u*z;},0))/2;
 let perimeter=0;
 for(let i=0;i<4;i++){const a=vertices[i],b=vertices[(i+1)%4];perimeter+=Math.hypot(b[0]-a[0],b[1]-a[1]);}
 if(!(area>6))return 0;
 const short=(perimeter-Math.sqrt(Math.max(0,perimeter*perimeter-16*area)))/4;
 if(!(short>2.4))return 0;
 // Roughly 30 degrees, capped so a wide shed does not become a spire.
 return Math.min(3.4,Math.max(1.05,short*.31));
}

// Overlapping slate courses: staggered rows, a dark shadow line under each
// course and a little per-slate tone drift. Tiles at about 3.2 m by 2 m with
// the UVs the roof geometry already carries.
export function slateTexture(quality){
 const size=quality?512:256,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
 const g=canvas.getContext('2d');
 let seed=820411;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 g.fillStyle='#6a7074';g.fillRect(0,0,size,size);
 const rows=16,cols=8,rh=size/rows,cw=size/cols;
 for(let row=0;row<rows;row++){
  const offset=(row%2)*cw*.5;
  for(let col=-1;col<cols;col++){
   const x=col*cw+offset,y=row*rh;
   const tone=96+rand()*40,green=rand()*.16;
   g.fillStyle=`rgb(${Math.round(tone*(1-green*.2))},${Math.round(tone*(1+green))},${Math.round(tone*1.02)})`;
   g.fillRect(x+.6,y+.8,cw-1.2,rh-1.1);
   // Slight bevel: pale top edge, dark under-course shadow.
   g.fillStyle='rgba(236,240,238,.14)';g.fillRect(x+.6,y+.8,cw-1.2,.9);
   g.fillStyle='rgba(22,26,28,.45)';g.fillRect(x+.6,y+rh-1.9,cw-1.2,1.6);
   if(rand()<.12){g.fillStyle='rgba(150,158,120,.10)';g.fillRect(x+cw*.18,y+rh*.35,cw*.32,rh*.28);}
  }
 }
 // Weathering streaks running down the pitch.
 for(let i=0;i<26;i++){
  const x=rand()*size,w=1+rand()*2.4;
  g.fillStyle=`rgba(12,16,18,${.05+rand()*.10})`;g.fillRect(x,0,w,size);
 }
 const tex=new T.CanvasTexture(canvas);
 tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=quality?8:4;
 return tex;
}
