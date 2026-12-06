import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BIOMES = ['sun-grassland','shell-coast','mist-snowfield'];
const angleStep = Math.PI * (3 - Math.sqrt(5));

export function createBiomeScenery(scene, world) {
  const region = world.region, biome = region.id, occluders = [];
  if (!BIOMES.includes(biome)) return {occluders,update() {}};
  const wood = 0x866346, straw = 0xdbb65e, leaf = 0x719854, pine = 0x416768;
  const snow = 0xf2faf8, ice = 0x8cbec9, coral = 0xe99278, shell = 0xf6dcc0;
  const box = new THREE.BoxGeometry(1,1,1), post = new THREE.CylinderGeometry(.42,.50,1,7);
  const bough = new THREE.IcosahedronGeometry(1,0), cone = new THREE.ConeGeometry(1,1,7);
  const ring = new THREE.TorusGeometry(1,.20,4,11);
  const facet = new THREE.CylinderGeometry(.68,1,1,5);
  const material = new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.77});
  const dummy = new THREE.Object3D(), tint = new THREE.Color();
  const landmarks = Object.values(region.landmarks || {}), passages = region.passages || [];
  const anchors = [region.spawn,...landmarks,...passages,region.bird,region.bonusEncounterAt,
    ...(region.wildSpots || []),region.specialRoute?.destination].filter(Boolean);
  const segments = [region.trail,...(region.trails || []),...(region.passageTrails || []),region.specialRoute]
    .filter(Boolean).flatMap(path => path.points.slice(1).map((b,i)=> {
      const a=path.points[i], dx=b.x-a.x, dz=b.z-a.z;
      return {a,dx,dz,den:dx*dx+dz*dz,half:(path.width || 2.8)/2};
    }));
  const placed = [];
  function clear(x,z,radius) {
    const {minX,maxX,minZ,maxZ}=region.bounds;
    if (x-radius<minX || x+radius>maxX || z-radius<minZ || z+radius>maxZ) return false;
    if (biome==='shell-coast' && z-radius<(region.water?.edgeZ ?? -12)+.2) return false;
    if (anchors.some(a=>Math.hypot(x-a.x,z-a.z)<radius+Math.max(a.radius || 0,2.9))) return false;
    if (placed.some(a=>Math.hypot(x-a.x,z-a.z)<radius+a.radius+.5)) return false;
    return segments.every(({a,dx,dz,den,half})=>{
      const t=den ? Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/den)) : 0;
      return Math.hypot(x-a.x-dx*t,z-a.z-dz*t)>radius+half+.4;
    });
  }

  function addFeature(name,anchor,radius,reach,angle,draw,tall=true) {
    for (const extra of [0,2.5,5.0]) for (const step of [0,1,-1,2,-2,3,-3,4]) {
      const h=angle+step*Math.PI/4;
      const x=anchor.x+Math.cos(h)*(reach+extra), z=anchor.z+Math.sin(h)*(reach+extra);
      if (!clear(x,z,radius)) continue;
      const point=world.sampleSurface(x,z);
      if (!point) continue;
      const pieces=[];
      function part(shape,color,px,py,pz,sx,sy,sz,rz=0,ry=0,rx=0) {
        const g=shape.index ? shape.toNonIndexed() : shape.clone();
        g.deleteAttribute('uv');
        dummy.position.set(px,py,pz);
        dummy.rotation.set(rx,ry,rz);
        dummy.scale.set(sx,sy,sz); dummy.updateMatrix(); g.applyMatrix4(dummy.matrix);
        tint.setHex(color);
        const colors=new Float32Array(g.attributes.position.count*3);
        for(let i=0;i<colors.length;i+=3) tint.toArray(colors,i);
        g.setAttribute('color',new THREE.BufferAttribute(colors,3));
        pieces.push(g);
      }
      draw(part);
      const mesh=new THREE.Mesh(mergeGeometries(pieces),material);
      pieces.forEach(g=>g.dispose());
      mesh.name=biome+'-'+name;
      mesh.position.set(x,point.height,z); mesh.rotation.y=h+.42;
      mesh.castShadow=tall; mesh.receiveShadow=true; scene.add(mesh);
      if(tall) occluders.push(mesh);
      placed.push({x,z,radius});
      return;
    }
  }

  function umbrella(p) {
    p(post,wood,0,1.15,0,.53,2.4,.49,.09);
    p(post,wood,-.50,2.04,0,.24,1.18,.22,.93);
    p(post,wood,.47,2.13,.19,.20,1.14,.21,-.94);
    p(bough,0x628448,-.79,2.59,-.02,1.27,.48,1.12);
    p(bough,0x87a859,.67,2.67,.14,1.38,.49,1.19);
    p(bough,0xa6b666,-.02,2.94,-.22,1.28,.40,1.13);
  }
  function grassNest(p) {
    for(let i=0;i<17;i++) {
      const a=angleStep*i, r=.67+.58*(i%4)/3, height=.59+.42*(i%3);
      p(cone,i%3===0?straw:leaf,Math.cos(a)*r,height*.49,Math.sin(a)*r,.08,height,.13,-.21+.12*(i%2),a);
    }
    p(ring,0xb78b4c,0,.27,0,.55,.47,.83,0,0,Math.PI/2);
    p(bough,0xffedbd,-.11,.27,-.05,.16,.21,.14);
    p(bough,0xefdeb0,.15,.26,.06,.15,.19,.14);
  }
  function vane(p) {
    p(bough,0xbb9b71,0,.15,0,.73,.29,.60);
    p(post,wood,0,1.00,0,.17,1.85,.17);
    p(box,straw,.45,1.86,0,1.07,.21,.08,-.1);
    p(box,coral,.55,1.85,0,.24,.23,.10,-.1);
    p(box,coral,1.05,1.70,.04,.43,.14,.08,-.38);
  }
  function beachShells(p) {
    for(let j=0;j<3;j++) {
      const x=(j-1)*.83, z=j%2 ? -.34 : .26, size=j===1 ? 1.05 : .72;
      // Fan ribs share a hinge and widen to a scalloped edge.
      for(let i=-3;i<=3;i++) {
        const a=i*.215, length=size*(.95-.035*Math.abs(i));
        p(bough,(i+j)%2===0?shell:coral,x+Math.sin(a)*length*.50,.17+.04*(3-Math.abs(i)),z+Math.cos(a)*length*.5,
          .15*size,.13*size,length*.59,0,a);
      }
      p(bough,0xb97c65,x,.14,z,.20*size,.13,.19);
    }
  }
  function drift(p) {
    p(post,0xb79575,0,.29,0,.57,2.29,.53,1.45,-.13);
    p(post,0xcab091,-.25,.42,-.36,.24,.99,.23,-.84,0,-.72);
    p(post,0xad886d,.71,.51,.24,.15,.86,.17,-.73,.19,.42);
    p(bough,0x779b83,-.91,.16,.53,.54,.14,.30);
    p(bough,shell,.67,.12,-.56,.46,.10,.32);
  }
  function coastPost(p) {
    for(const x of [-.66,.66]) for(const z of [-.48,.48]) p(post,wood,x,.66,z,.15,1.32,.15);
    p(box,0xc6a982,0,.65,0,1.52,.16,1.17);
    p(box,0x669d9a,0,1.52,0,1.84,.16,1.51,.085);
    p(box,shell,-.13,.97,-.46,1.22,.42,.11);
    p(ring,coral,.67,.96,.49,.31,.31,.31);
  }
  function fir(p) {
    for(const [x,z,h] of [[-.47,.02,2.95],[.70,.37,1.61]]) {
      p(post,wood,x,.23,z,.25,.50,.24);
      for(let i=0;i<3;i++) {
        const y=.27+h*(.25+i*.211), radius=h*(.34-i*.068);
        p(cone,pine,x,y,z,radius,h*.48,radius,0,.30*i);
        p(cone,snow,x,y+.10,z,radius*.90,h*.44,radius*.90,0,.30*i);
      }
    }
  }
  function serac(p) {
    for(const [x,z,h,w] of [[-.98,-.14,1.38,.67],[-.22,0,2.31,.73],[.68,.09,1.88,.69],[1.16,.42,.80,.43]]) {
      p(facet,ice,x,h*.5,z,w,h,w*.82,.07,x);
      p(facet,0xc1e1e1,x-.025,h*.78,z,w*.84,.20,w*.70,.07,x);
      p(facet,snow,x-.05,h+.07,z,w*.74,.17,w*.62,.07,x);
    }
  }
  function snowGauge(p) {
    p(bough,snow,0,.16,0,.93,.34,.62);
    p(box,0xe2bb70,0,1.03,0,.27,1.90,.13);
    for(let i=0;i<5;i++) p(box,0x754737,.04,.39+i*.29,.075,.18,.072,.04);
    p(box,0x47778a,.76,.64,.03,.50,1.11,.42);
    p(facet,ice,.76,1.23,.03,.46,.19,.39);
    p(box,snow,.76,.83,.265,.29,.19,.05);
  }
  const features=biome==='sun-grassland'
    ? [['umbrella-acacia',2.24,umbrella],['woven-nest',1.52,grassNest],['wind-vane',1.45,vane]]
    : biome==='shell-coast' ? [['scallop-bank',1.87,beachShells],['driftwood-wrack',1.46,drift],['tide-watch',1.33,coastPost]]
    : [['layered-ice-fall',1.96,serac],['snow-firs',1.65,fir],['snow-gauge',1.18,snowGauge]];
  const stops=[region.spawn,...landmarks,...passages];
  for(const [i,anchor] of stops.entries()) {
    for(const [j,k] of [[0,i%3],[1,(i+1)%3]]) {
      const [name,rad,draw]=features[k];
      addFeature(name,anchor,rad,j ? 5.4 : 7.1,-2.46+i*.22+j*1.59,draw,
        name!=='scallop-bank' && name!=='driftwood-wrack');
    }
  }

  let foam;
  if(biome==='shell-coast') {
    const edge=region.water?.edgeZ ?? -12, level=region.water?.surfaceY ?? .08;
    const {minX,maxX}=region.bounds;
    const count=Math.max(1,Math.floor((maxX-minX-4)/2.4));
    foam=new THREE.InstancedMesh(box.clone(),new THREE.MeshBasicMaterial({color:0xb5e1db}),count*2);
    foam.name='shell-coast-tidal-ripples';
    for(let i=0;i<count;i++) for(let j=0;j<2;j++) {
      dummy.position.set(minX+2+i*2.4+j*.70,level+.022,edge-1.5-j*1.3-.40*Math.sin(i*.71));
      dummy.rotation.set(0,.08*Math.cos(i+j),0); dummy.scale.set(j?.51:1.12,.012,.055);
      dummy.updateMatrix(); foam.setMatrixAt(i*2+j,dummy.matrix);
    }
    foam.instanceMatrix.needsUpdate=true; foam.computeBoundingSphere(); scene.add(foam);
  }
  for(const geometry of [box,post,bough,cone,ring,facet]) geometry.dispose();
  return {occluders,update(time,reducedMotion) {
    if(foam) foam.position.z=reducedMotion ? 0 : Math.sin(time*.70)*.11;
  }};
}
