export const LINK_SIGN_DEPTH = .07;
const POST_FACE = .07;
const BOARD_OVERLAP = .013;

// A board's +Z face carries the label. A northbound-facing label (yaw 0
// relative to the route) serves people walking towards Skerries.
export function linkSignBoardPose(heading, approachYaw, row){
 const yaw=heading+approachYaw,offset=POST_FACE+LINK_SIGN_DEPTH/2-BOARD_OVERLAP;
 return {x:Math.sin(yaw)*offset,y:2.42-row*.44,z:Math.cos(yaw)*offset,yaw};
}
