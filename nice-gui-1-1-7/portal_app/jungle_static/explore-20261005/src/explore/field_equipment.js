import * as THREE from 'three';

// Low props leave the centre of the trail clear, including on portrait screens.
export function addFieldEquipment(scene, world) {
  const { id, spawn } = world.region;
  const {x,z} = id === 'river-meadow' ? {x:spawn.x-1.6,z:spawn.z+3.5}
    : {x:spawn.x-2.5,z:spawn.z+1};
  const surface = world.sampleSurface(x, z);
  const footprint = { 'river-meadow':.81, camp:.81, waterfall:.40, cave:.49, 'giant-tree':.72, 'sky-ridge':.14 }[id];
  if (!surface || !footprint) return;
  world.addObstacle(x,z,footprint);
  const station = new THREE.Group();
  station.name = 'field-equipment-' + id;
  station.position.set(x, surface.height, z);
  station.rotation.y = Math.PI / 4;
  scene.add(station);
  const materials = new Map();
  function piece(geometry, color, x, y, z) {
    if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: .83 }));
    const mesh = new THREE.Mesh(geometry, materials.get(color));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    station.add(mesh);
    return mesh;
  }
  const box = (w, h, d, color, x, y, z) => piece(new THREE.BoxGeometry(w,h,d),color,x,y,z);
  const rod = (radius, height, color, x, y, z) => piece(new THREE.CylinderGeometry(radius,radius,height,8),color,x,y,z);
  const ring = (radius, tube, color, x, y, z) => piece(new THREE.TorusGeometry(radius,tube,6,20),color,x,y,z);
  if (id === 'river-meadow' || id === 'camp') {
    // The silent radio on its packing crate becomes a listening post at camp.
    box(1.35,.44,.78,0x916344,0,.23,0);
    box(1.40,.07,.82,0xc99c65,0,.49,0);
    box(.83,.45,.37,0x3a625c,-.08,.75,0);
    box(.34,.18,.025,0xffcc70,-.23,.78,.20);
    for (let i=0;i<3;i++) box(.21,.035,.03,0x253936,.12,.70+i*.085,.20);
    rod(.025,.56,0x465258,.20,1.20,-.10).rotation.z = id === 'river-meadow' ? -.60 : -.14;
    if (id === 'camp') ring(.19,.045,0xcd864c,.58,.57,.1).rotation.x = Math.PI/2;
  } else if (id === 'waterfall') {
    // A field camera on three splayed legs signals the photo assignment.
    for (let i=0;i<3;i++) {
      const a=i*Math.PI*2/3;
      const leg=rod(.04,.78,0x815d48,Math.cos(a)*.15,.38,Math.sin(a)*.15);
      leg.rotation.z=Math.cos(a)*.44;leg.rotation.x=-Math.sin(a)*.44;
    }
    box(.69,.41,.32,0x465d63,0,.89,0);
    rod(.15,.22,0x203e4a,.08,.88,.22).rotation.x=Math.PI/2;
    rod(.10,.025,0x73c7cf,.08,.88,.34).rotation.x=Math.PI/2;
  } else if (id === 'cave') {
    // Survey crystals grow in a cluster rather than standing like signposts.
    for (const [dx,dz,height,color,lean] of [[-.25,.04,.81,0x63c8aa,.32],[.10,0,1.14,0x95e4d4,-.1],[.36,.16,.52,0x839dd9,-.38]]) {
      const crystal=piece(new THREE.CylinderGeometry(.09,.17,height,5),color,dx,height/2,dz);
      crystal.rotation.z=lean;
      piece(new THREE.ConeGeometry(.10,.25,5),color,dx-Math.sin(lean)*height/2,height*.94+.1,dz).rotation.z=lean;
    }
  } else if (id === 'giant-tree') {
    const log=rod(.26,1.35,0x704731,0,.26,0); log.rotation.z=Math.PI/2;
    rod(.21,.035,0xd4a46c,.69,.26,0).rotation.z=Math.PI/2;
    for (const [dx,dz] of [[-.34,.38],[.08,.54],[.48,.40]]) {
      rod(.05,.22,0xf3ddb2,dx,.15,dz);
      piece(new THREE.SphereGeometry(.16,9,5,0,Math.PI*2,0,Math.PI/2),0xdf805b,dx,.26,dz);
    }
  } else if (id === 'sky-ridge') {
    rod(.065,1.22,0x916744,0,.61,0);
    box(.96,.06,.07,0xcd9453,0,1.16,0);
    for (const [dx,h] of [[-.34,.51],[-.1,.34],[.14,.45],[.36,.28]])
      rod(.055,h,0xe5bd60,dx,1.10-h/2,0);
    piece(new THREE.ConeGeometry(.24,.18,8),0x4b8999,0,1.33,0);
  }
}
