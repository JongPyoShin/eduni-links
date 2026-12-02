import * as THREE from 'three';
import { CROSSING, ISLAND, CAUSEWAY, DECK_Y } from './river_bridge.js?v=river-bridge-20261202';

export function createRiverBridge(scene,world) {
  const root = new THREE.Group(), squirrel = new THREE.Group(), logs = new THREE.Group();
  const box = new THREE.BoxGeometry(1,1,1), round = new THREE.SphereGeometry(1,10,8);
  const colors = new Map();
  function shape(parent, geometry, color, x,y,z, sx,sy,sz) {
    if (!colors.has(color)) colors.set(color,new THREE.MeshStandardMaterial({color, roughness:1}));
    const mesh = new THREE.Mesh(geometry,colors.get(color));
    mesh.position.set(x,y,z); mesh.scale.set(sx,sy,sz); parent.add(mesh); return mesh;
  }
  function platform(r, color) {
    return shape(root,box,color,(r.x0+r.x1)/2,DECK_Y-.18,(r.z0+r.z1)/2,r.x1-r.x0,.36,r.z1-r.z0);
  }
  const island = platform(ISLAND,0x9bb46c), path = platform(CAUSEWAY,0xa89e79);
  for (const z of [-7.85,-12.15]) for (const x of [-1.05,1.05]) {
    shape(root,box,0x845b3c,x,.38,z,.16,.8,.16);
    shape(root,box,0xe8c781,x,.66,z,.19,.10,.19);
  }
  shape(root,box,0xf5c35e,-1.05,.75,-7.85,.66,.37,.10);
  shape(root,box,0x684a39,-1.05,.75,-7.78,.38,.07,.04);
  // Front of the squirrel faces the near bank (+Z).
  shape(squirrel,round,0xb96232,0,.36,0,.31,.37,.39);
  shape(squirrel,round,0xd77c40,0,.64,.24,.27,.26,.26);
  shape(squirrel,round,0xf3c790,0,.54,.43,.19,.13,.12);
  for(const x of [-.15,.15]) {
    shape(squirrel,round,0xa55334,x,.88,.16,.09,.17,.08);
    shape(squirrel,round,0x282527,x,.69,.445,.035,.041,.032);
    shape(squirrel,round,0x874427,x,.12,.15,.13,.10,.16);
  }
  shape(squirrel,round,0xb6552e,0,.51,-.37,.22,.49,.22).rotation.x=-.40;
  shape(squirrel,round,0xb97d42,0,.33,.42,.14,.16,.12);
  shape(squirrel,round,0x6c4733,0,.43,.42,.16,.08,.13);
  root.add(logs,squirrel); scene.add(root);
  const shoreZ=-7.25, islandZ=-12.75, shoreY=world.sampleSurface(0,shoreZ).height;
  let phase=0, crossing=false;
  squirrel.position.set(0,DECK_Y,islandZ);
  const pickables=[island,path];
  return {
    pickables,
    finish(pieces, animate) {
      if(logs.children.length) return;
      for(const {start,length} of pieces) {
        const z=CROSSING.z1-start-length/2;
        for(const x of [-.68,0,.68]) {
          const log=shape(logs,box,start%2 ? 0xb47e4e : 0xd8a163,x,DECK_Y-.06,z,.65,.12,length-.025);
          pickables.push(log);
        }
        shape(logs,box,0x795840,0,DECK_Y+.012,z,2.02,.025,.085);
      }
      crossing=animate; phase=animate ? 0 : 1;
      squirrel.position.z=animate ? islandZ : shoreZ;
      squirrel.position.y=animate ? DECK_Y : shoreY;
    },
    update(dt) {
      if(!crossing) return;
      phase=Math.min(1,phase+dt/3.2);
      squirrel.position.z=islandZ+(shoreZ-islandZ)*phase;
      const landing=Math.max(0,(squirrel.position.z-CROSSING.z1)/(shoreZ-CROSSING.z1));
      squirrel.position.y=DECK_Y+(shoreY-DECK_Y)*landing+.20*Math.abs(Math.sin(phase*Math.PI*8));
      if(phase===1) crossing=false;
    },
    get crossing() { return crossing; },
    status: () => ({squirrelZ:squirrel.position.z,crossing}),
  };
}
