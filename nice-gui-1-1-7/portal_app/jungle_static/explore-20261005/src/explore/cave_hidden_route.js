import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Each outcrop is one draw call and can disappear independently behind the battle camera.
export function createCaveSecretRoute(scene, world) {
  const { specialRoute, landmarks, spawn, id } = world.region;
  const occluders = [];
  if (id !== 'cave' || !specialRoute?.points?.length) return { occluders, update() {} };
  const basalt = 0x373f61, slate = 0x566485, rim = 0x9296ad;
  const teal = 0x36c8ca, ice = 0xacf7ef, amber = 0xf6ab52, lilac = 0xa498ed;
  const rock = new THREE.CylinderGeometry(.77, 1, 1, 7);
  const plate = new THREE.CylinderGeometry(1, 1, 1, 12);
  const shard = new THREE.LatheGeometry([
    new THREE.Vector2(.46, 0), new THREE.Vector2(.58, .16),
    new THREE.Vector2(.48, .70), new THREE.Vector2(.03, 1),
  ], 5);
  const material = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.61, flatShading:true});
  const glow = new THREE.MeshBasicMaterial({vertexColors:true});
  const ground = (x,z) => world.sampleSurface(x,z)?.height ?? 0;
  const transform = new THREE.Object3D();
  const tint = new THREE.Color();

  function cluster(name, x, z, pieces, tall = true, surface = material) {
    const buffers = pieces.map(([shape,px,py,pz,sx,sy,sz,color,yaw = 0,tilt = 0]) => {
      const g = shape.toNonIndexed();
      g.deleteAttribute('uv');
      transform.position.set(px,py,pz);
      transform.scale.set(sx,sy,sz);
      transform.rotation.set(0,yaw,tilt);
      transform.updateMatrix();
      g.applyMatrix4(transform.matrix);
      const colors = new Float32Array(g.attributes.position.count * 3);
      tint.setHex(color);
      for (let i = 0; i < colors.length; i += 3) tint.toArray(colors,i);
      g.setAttribute('color',new THREE.BufferAttribute(colors,3));
      return g;
    });
    const geometry = mergeGeometries(buffers);
    for (const buffer of buffers) buffer.dispose();
    const mesh = new THREE.Mesh(geometry,surface);
    mesh.name = name;
    mesh.position.set(x,ground(x,z),z);
    mesh.receiveShadow = surface === material;
    mesh.castShadow = tall;
    scene.add(mesh);
    if (tall) occluders.push(mesh);
  }

  // The entrance reads like a split, mineral-banded rock face from the meadow camera.
  const door = landmarks.glowTrail;
  for (const side of [-1,1]) {
    cluster('cave-mouth-strata',door.x + side * 3,door.z - 1.8,[
      [rock,0,.41,0,1.54,.82,1.16,basalt,.24],
      [rock,-side*.10,1.02,0,1.31,.51,1.01,slate,.22],
      [rock,-side*.13,1.32,0,1.21,.12,.94,amber,.22],
      [rock,-side*.18,1.60,-.09,1.10,.50,.87,basalt,.23],
      [shard,side*.74,.42,.66,.46,.86,.38,teal,.4,side*.24],
    ]);
  }
  cluster('cave-entrance-beacons',spawn.x - .4,spawn.z - 2.1,[
    [rock,0,.16,0,.38,.32,.37,basalt], [shard,0,.30,0,.44,.66,.42,amber],
    [rock,-1.1,.11,-.55,.27,.22,.24,slate], [shard,-1.1,.19,-.55,.32,.45,.30,teal],
  ]);

  const echo = landmarks.echoCrystal;
  for (const [index,offset] of [[0,-2.6],[1,1.5]]) {
    cluster('cave-passage-cut',echo.x + offset,echo.z - 3.7,[
      [rock,0,.52,0,2.25,1.04,1.16,basalt,.21],
      [rock,-.18,1.24,-.26,1.83,.54,1,slate,.27],
      [rock,-.28,1.57,-.29,1.62,.12,.91,rim,.27],
      [shard,-.65,.43,.72,.59,1.2,.5,index ? lilac : teal,.6,-.24],
      [shard,.46,.35,.78,.41,.95,.41,ice,.3,.18],
    ]);
  }
  const bridge = landmarks.crystalBridge;
  cluster('cave-mirror-pool',bridge.x - 2.8,bridge.z + 1.6,[
    [plate,0,.09,0,2.10,.17,1.04,slate,.15],
    [plate,0,.19,0,1.89,.06,.88,0x367682,.15],
    [plate,-.48,.229,.13,.73,.014,.085,0x88c2be,.16],
    [plate,.68,.229,-.16,.39,.014,.065,ice,.16],
    [rock,-1.30,.23,.53,.43,.32,.26,basalt,.55],
    [shard,-1.32,.32,.52,.22,.39,.21,teal,.18,-.22],
  ],false);

  const points = specialRoute.points;
  const end = specialRoute.destination;
  const approach = [...points].reverse().find(p => Math.hypot(p.x-end.x,p.z-end.z)>1) || bridge;
  const entryAngle = Math.atan2(approach.z-end.z,approach.x-end.x);
  // Leave an eighty-degree opening on the arrival side and a clear central battle floor.
  for (const degrees of [60,112,164,216,268]) {
    const angle = entryAngle + degrees * Math.PI/180;
    const rear = degrees === 164 || degrees === 216;
    cluster('cave-secret-shelf',end.x+Math.cos(angle)*6.65,end.z+Math.sin(angle)*6.65,[
      [rock,0,.30,0,1.80,.60,1.30,basalt,angle],
      [rock,-.12,.72,.02,1.41,.36,1.04,slate,angle+.08],
      [shard,0,.88,0,.94,rear ? 2.42 : 1.27,.83,rear ? lilac : teal,angle,.12],
      [shard,-.68,.58,.20,.58,rear ? 1.55 : .85,.51,ice,angle,-.25],
      [shard,.72,.50,-.02,.46,.87,.44,teal,angle,.27],
    ]);
  }

  // Low paired shards follow the actual authored route; keep the destination open.
  const lights = [], floorCrystals = [];
  const floor = ground(0,0);
  for (let i=1;i<points.length;i++) {
    const a=points[i-1], b=points[i], dx=b.x-a.x, dz=b.z-a.z;
    const length=Math.hypot(dx,dz);
    const count=Math.ceil(length/2.8);
    for (let j=0;j<count;j++) {
      const t=(j+.5)/count, x=a.x+dx*t-dz/length*.83, z=a.z+dz*t+dx/length*.83;
      if (Math.hypot(x-end.x,z-end.z)<4.65) continue;
      lights.push([shard,x,ground(x,z)+.06,z,.26,.18,.23,i%3===0 ? lilac : ice,Math.atan2(dx,dz)]);
      const side = j % 2 ? 1 : -1;
      const bankX = a.x + dx*t - dz/length*3.4*side, bankZ = a.z + dz*t + dx/length*3.4*side;
      const y = ground(bankX,bankZ) - floor;
      floorCrystals.push([rock,bankX,y+.12,bankZ,.71,.24,.52,slate,j*.91],
        [shard,bankX,y+.20,bankZ,.43,.60,.39,i<4 ? teal : lilac,j*.73,.26],
        [shard,bankX+.36,y+.14,bankZ+.25,.28,.34,.24,ice,j*.27,-.23]);
    }
  }
  if (lights.length) {
    for (const light of lights) light[2]-=floor;
    cluster('cave-route-light-trail',0,0,lights,false,glow);
  }
  if (floorCrystals.length) cluster('cave-mineral-beds',0,0,floorCrystals,false);
  rock.dispose(); plate.dispose(); shard.dispose();
  return { occluders, update(time,reducedMotion) {
    glow.color.setScalar(reducedMotion ? .95 : .94 + .06*Math.sin(time*1.6));
  } };
}
