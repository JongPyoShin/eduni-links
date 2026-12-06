import * as THREE from '../../node_modules/three/build/three.module.js';

const TRAILS = {
  'river-meadow': ['물결', '물방울', 0x46bdf2],
  camp: ['모닥불', '불씨', 0xffa938],
  waterfall: ['무지개', '빛방울', 0xef80cd],
  cave: ['반딧불', '빛조각', 0x97ed59],
  'giant-tree': ['황금 나무', '호박석', 0xf9be48],
  'sky-ridge': ['별바람', '별조각', 0xbba2ff],
  'echo-canyon': ['바람 결', '붉은 돌', 0xf6a05a],
  'prism-depths': ['빛의 성소', '프리즘 조각', 0x72ede0],
  'sun-grassland': ['바람 씨앗', '들씨', 0xf1d364],
  'shell-coast': ['밀물의 선물', '조개 조각', 0xf3adad],
  'mist-snowfield': ['눈길 탐험', '서리 조각', 0x79d9ff],
};

const key = (map, id) => 'eduni.explore.trail.v1.' + map + '.' + id;
function collected(storage, map, id) {
  try { return storage?.getItem(key(map, id)) === '1'; } catch { return false; }
}

export function trailAlbum(storage, map) {
  const count = [0, 1, 2].filter(id => collected(storage, map, id)).length;
  return count === 3 ? TRAILS[map][0] + ' 배지 획득' : TRAILS[map][1] + ' ' + count + '/3';
}

// Each treasure sits on a different authored path. Prefer the inner approach so
// players encounter it before opening a landmark's question panel.
export function createTrailHunt(world, scene, storage) {
  const map = world.region.id;
  const [badge, item, color] = TRAILS[map];
  // Use silhouettes as well as colour so the themes read at phone scale.
  let gem;
  switch (map) {
    case 'camp': gem = new THREE.ConeGeometry(.29,.65,5); break;
    case 'giant-tree': gem = new THREE.DodecahedronGeometry(.34); break;
    case 'sky-ridge': {
      const star = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const angle = Math.PI/2 + i*Math.PI/5;
        const radius = i%2 ? .18 : .38;
        const x = radius*Math.cos(angle), y = radius*Math.sin(angle);
        if (i === 0) star.moveTo(x,y); else star.lineTo(x,y);
      }
      star.closePath();
      gem = new THREE.ExtrudeGeometry(star, {depth:.09, bevelEnabled:false});
      break;
    }
    case 'river-meadow': gem = new THREE.SphereGeometry(.30,10,8); break;
    default: gem = new THREE.OctahedronGeometry(.34);
  }
  const material = new THREE.MeshStandardMaterial({ color, emissive:color, emissiveIntensity:.45, roughness:.3 });
  const ring = new THREE.TorusGeometry(.41,.045,6,16);
  const outline = new THREE.MeshBasicMaterial({color:0xffedb3});
  const treasures = world.region.trails.map((trail, id) => {
    const last = world.region.landmarks[trail.id];
    const anchor = trail.points[1];
    const candidates = [.65, .8, .45, 1, .25, 0];
    let x, z;
    for (const t of candidates) {
      x = anchor.x + (last.x-anchor.x)*t;
      z = anchor.z + (last.z-anchor.z)*t;
      if (world.canStand(x,z,.25)) break;
    }
    const y = world.sampleSurface(x,z).height;
    const marker = new THREE.Group();
    marker.position.set(x,y+.62,z);
    marker.add(new THREE.Mesh(gem, material), new THREE.Mesh(ring, outline));
    marker.visible = !collected(storage,map,id);
    scene.add(marker);
    return {marker,id,y};
  });
  return {
    sync() {
      for (const {marker,id} of treasures) marker.visible = !collected(storage,map,id);
    },
    album() {
      const count = treasures.filter(t => !t.marker.visible).length;
      return count === 3 ? badge+' 배지 획득' : item+' '+count+'/3';
    },
    update(position, elapsed, moving, reducedMotion, reward) {
      for (const {marker,id,y} of treasures) {
        if (!marker.visible) continue;
        marker.rotation.y = reducedMotion ? .3 : elapsed*1.4 + id;
        marker.position.y = y+.62+(reducedMotion ? 0 : Math.sin(elapsed*2.8+id)*.09);
        if (!moving || Math.hypot(position.x-marker.position.x,position.z-marker.position.z) > 1.15) continue;
        marker.visible = false;
        try { storage?.setItem(key(map,id),'1'); } catch { /* Keep session progress when storage is full. */ }
        const count = treasures.filter(t => !t.marker.visible).length;
        const next = treasures.find(t => t.marker.visible);
        const nextTrail = next && world.region.trails[next.id];
        const hint = nextTrail ? '다음은 '+world.region.landmarks[nextTrail.id].name+' 가는 길!' : '';
        reward(count === 3 ? badge+' 배지 완성!' : item+' '+count+'/3 · '+hint, marker.position, id);
      }
    },
  };
}
