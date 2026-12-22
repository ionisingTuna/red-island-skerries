// Nose highlights cross several tightly packed face islands in the original 768px CC0 UV atlas.
// Edit the skin chroma only; leave the knits, beard, lighting detail and all other maps alone.
const islands=[[577,452,22,17],[669,628,25,15],[554,638,10,8],[523,661,7,7],[322,67,13,8]];
export function softenNoseColour(bytes,width,height){
 if(width!==768||height!==768||bytes.length!==width*height*4)return false;
 for(const [cx,cy,rx,ry] of islands)for(let y=cy-ry;y<=cy+ry;y++)for(let x=cx-rx;x<=cx+rx;x++){
  const d=Math.hypot((x-cx)/rx,(y-cy)/ry);if(d>=1)continue;
  const i=(y*width+x)*4,[r,g,b]=[bytes[i],bytes[i+1],bytes[i+2]];
  const redness=r-g;if(r<89||g<42||b<30||redness<42||g-b>65)continue;
  const fade=Math.min(1,(1-d)/.53)**1.5, strength=fade*.93*Math.max(0,Math.min(1,(redness-36)/40));
  // Trade a small amount of red for green and blue, maintaining perceived brightness.
  const excess=Math.min(58,Math.max(0,redness-57)*strength);
  bytes[i]=r-excess*.37;bytes[i+1]=g+excess*.61;bytes[i+2]=b+excess*.38;
 }
 return true;
}
