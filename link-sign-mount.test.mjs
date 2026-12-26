import assert from 'node:assert/strict';
import test from 'node:test';
import {linkLength,linkPoint,linkSigns} from './link-layout.js';
import {LINK_SIGN_DEPTH,linkSignBoardPose} from './link-sign-mount.js';

for(const along of [linkSigns.town,linkSigns.middle,linkLength-26]){
 test(`link sign at ${Math.round(along)} m mounts both boards and faces both approaches`,()=>{
  const {ux,uz,yaw}=linkPoint(along,0);
  const northFacing=linkSignBoardPose(yaw,Math.PI,0),southFacing=linkSignBoardPose(yaw,0,1);
  for(const [board,polarity] of [[northFacing,-1],[southFacing,1]]){
   assert.ok(Math.abs(Math.sin(board.yaw)-polarity*ux)<1e-9);
   assert.ok(Math.abs(Math.cos(board.yaw)-polarity*uz)<1e-9);
   // Every board reaches well into the minimum post radius at its row.
   assert.ok(Math.hypot(board.x,board.z)-LINK_SIGN_DEPTH/2<.07);
  }
  assert.ok(northFacing.y-southFacing.y>.36);
 });
}
