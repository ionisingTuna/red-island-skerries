import {BufferAttribute} from 'three';

// Metre-based UVs keep the same stone grain size on the shaft, plinth and steps.
// The texture already repeats; neither another texture nor a shader is needed.
export function monumentStoneFinish(geometry,lift=0,tint=1){
 const {position,normal}=geometry.attributes;
 const uv=new Float32Array(position.count*2),colour=new Float32Array(position.count*3);
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i)+lift,z=position.getZ(i);
  const nx=normal.getX(i),ny=normal.getY(i),nz=normal.getZ(i);
  const across=Math.hypot(nx,nz);
  if(Math.abs(ny)>.8||across<.001){uv[i*2]=x*.55;uv[i*2+1]=z*.55;}
  else {uv[i*2]=(x*nz-z*nx)/across*.55;uv[i*2+1]=y*.55;}
  // Damp near the pavement, with a small warm drift higher up the stone.
  const dry=Math.min(1,Math.max(0,(y+.03)/.93));
  colour[i*3]=(.73+dry*.29)*tint;colour[i*3+1]=(.76+dry*.24)*tint;colour[i*3+2]=(.73+dry*.245)*tint;
 }
 geometry.setAttribute('uv',new BufferAttribute(uv,2));
 geometry.setAttribute('color',new BufferAttribute(colour,3));
 return geometry;
}
