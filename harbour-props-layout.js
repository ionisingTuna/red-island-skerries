// Pure placement and budget data for the issue #47 harbour props pilot.
export const HARBOUR_PROP_PLACEMENTS=[
 {model:'barrel',x:-232.2,z:-177.65,yaw:.2,scale:.45},
 {model:'box',x:-230.85,z:-177.45,yaw:-.12,scale:.5},
 {model:'box',x:-230.82,z:-177.48,yaw:.18,scale:.46,lift:.75},
 {model:'table',x:-239.8,z:-177.25,yaw:.04,scale:.55},
 {model:'barrel',x:-241.15,z:-177.55,yaw:-.3,scale:.42},
 {model:'barrel',x:-258.4,z:-176.55,yaw:.45,scale:.45},
 {model:'box',x:-259.75,z:-176.45,yaw:.08,scale:.5},
 {model:'table',x:-267.8,z:-176.15,yaw:-.05,scale:.52},
];
export const HARBOUR_PROP_MODELS={
 barrel:{triangles:561,bytes:58854},
 box:{triangles:188,bytes:38128},
 table:{triangles:256,bytes:44926},
};
export function harbourPropBudget(placements=HARBOUR_PROP_PLACEMENTS){
 return {
  sourceModels:Object.keys(HARBOUR_PROP_MODELS).length,
  instances:placements.length,
  triangles:placements.reduce((sum,p)=>sum+HARBOUR_PROP_MODELS[p.model].triangles,0),
  modelBytes:Object.values(HARBOUR_PROP_MODELS).reduce((sum,m)=>sum+m.bytes,0),
 };
}
