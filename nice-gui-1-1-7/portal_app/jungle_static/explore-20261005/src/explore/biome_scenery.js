import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BIOMES = ['sun-grassland','shell-coast','mist-snowfield'];
const LANDMARK_REGIONS = ['river-meadow','camp','waterfall','cave','giant-tree','sky-ridge','prism-depths',...BIOMES];
const angleStep = Math.PI * (3 - Math.sqrt(5));

export function createBiomeScenery(scene, world) {
  const region = world.region, biome = region.id, occluders = [];
  if (!LANDMARK_REGIONS.includes(biome)) return {occluders,update() {}};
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
  const arrivals = passages.map(p=>p.arrival).filter(Boolean);
  const placed = [];
  const obstacles = region.obstacles || [];
  function clear(x,z,radius) {
    const {minX,maxX,minZ,maxZ}=region.bounds;
    if (x-radius<minX || x+radius>maxX || z-radius<minZ || z+radius>maxZ) return false;
    if (biome==='shell-coast' && z-radius<(region.water?.edgeZ ?? -12)+.2) return false;
    if (anchors.some(a=>Math.hypot(x-a.x,z-a.z)<radius+Math.max(a.radius || 0,2.9))) return false;
    if (arrivals.some(a=>Math.hypot(x-a.x,z-a.z)<radius+(biome==='camp'?1.2:2.9))) return false;
    if (placed.some(a=>Math.hypot(x-a.x,z-a.z)<radius+a.radius+.5)) return false;
    if (obstacles.some(a=>Math.hypot(x-a.x,z-a.z)<radius+a.radius*.55)) return false;
    return segments.every(({a,dx,dz,den,half})=>{
      const t=den ? Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/den)) : 0;
      return Math.hypot(x-a.x-dx*t,z-a.z-dz*t)>radius+half+.4;
    });
  }

  function addFeature(name,anchor,radius,reach,angle,draw,tall=true,scale=1) {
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
      mesh.position.set(x,point.height,z); mesh.rotation.y=h+.42; mesh.scale.setScalar(scale);
      mesh.castShadow=tall; mesh.receiveShadow=true; scene.add(mesh);
      if(tall) occluders.push(mesh);
      mesh.geometry.computeBoundingBox();
      if(mesh.geometry.boundingBox.max.y*scale >= .65) world.addObstacle(x,z,radius*scale*.82);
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
  function riverTerrace(p) {
    p(bough,0x715c44,0,.17,0,2.0,.43,1.20,0,.22);
    p(bough,0x6c894c,-.20,.47,-.10,1.74,.42,1.17,0,.22);
    p(bough,0x8dab5c,-.65,.77,-.23,.98,.48,.81,0,-.4);
    p(bough,0x47744a,.30,.76,-.36,1.09,.49,.69,0,.18);
    p(bough,0xa99b69,1.17,.20,.68,.47,.31,.33,0,.56);
    for (const [i,x] of [-1.25,-.92,-.62,.43,.62,.82,.99].entries()) {
      p(cone,i%2 ? 0xcfbe75 : 0x64834d,x,.31, .55+.19*Math.cos(i),.12,.58+.065*i,.11,-.18,.2);
    }
  }
  function campShelter(p) {
    p(box,0xad8857,0,.10,0,2.75,.18,2.02);
    p(box,0x7b9a83,0,.82,-.94,1.98,1.39,.13);
    for (const side of [-1,1]) {
      p(box,side<0 ? 0x347f71 : 0x5f9f83,.61*side,1.27,0,1.74,.11,2.47,0,0,-.73*side);
      p(box,0xe9c77d,.51*side,1.35,.73,1.54,.045,.18,0,0,-.73*side);
      p(post,wood,1.09*side,.78,-.93,.10,1.51,.10);
      p(post,wood,1.09*side,.78,.92,.10,1.51,.10);
    }
    p(post,wood,0,1.05,.92,.10,2.08,.10);
    p(box,0xdba962,-.62,.32,.71,.55,.40,.55);
    p(box,0x876041,.67,.25,.75,.61,.31,.50);
  }
  function campPennant(p) {
    p(facet,0x9d7650,0,.12,0,.55,.24,.48);
    p(post,wood,0,.95,0,.16,1.90,.16);
    p(box,0xddab54,.38,1.75,0,.80,.42,.075,0,0,-.13);
    p(box,0x397368,.51,1.68,.044,.22,.21,.02,0,0,-.13);
    p(bough,0xffe3a2,0,1.92,0,.11,.13,.11);
    p(box,0x997850,-.28,.22,-.43,.55,.34,.43);
  }
  function tideShelf(p) {
    p(facet,0x927c63,0,.22,0,2.33,.42,1.68,0,.2);
    p(facet,0xc2ab8a,-.04,.48,0,2.12,.22,1.51,0,.2);
    p(facet,0x579796,-.09,.59,-.10,1.70,.055,1.19,0,.2);
    p(facet,0x81bab0,.29,.62,-.15,.96,.028,.72,0,.2);
    p(bough,shell,-.90,.66,.43,.45,.17,.24,0,-.2);
    p(bough,coral,-.70,.67,.54,.20,.15,.31,0,.41);
    p(bough,0x8c7561,1.27,.64,-.30,.40,.27,.46,0,.32);
    p(bough,0xd5be98,1.01,.69,-.64,.48,.30,.39,0,.32);
  }
  function snowShelf(p) {
    p(bough,0x608b99,0,.24,0,2.28,.44,1.32,0,.23);
    p(bough,0x99c0cb,-.26,.53,-.08,2.07,.39,1.24,0,.23);
    p(bough,snow,-.39,.77,-.13,1.88,.35,1.08,0,.23);
    p(bough,0xc7e0e4,.88,.34,.74,.90,.33,.57,0,.47);
    p(bough,snow,1.16,.54,.76,.74,.26,.50,0,.47);
  }
  function campHearth(p) {
    p(facet,0xa6875e,0,.08,0,1.46,.16,1.26);
    for (let i=0; i<7; i++) {
      const a=i*2*Math.PI/7;
      p(bough,0x7e6b55,Math.cos(a)*.83,.20,Math.sin(a)*.83,.29,.19,.23,0,a);
    }
    p(post,0x694a32,0,.29,0,.19,1.12,.18,Math.PI/2,0,.62);
    p(post,0x9f6a3b,0,.31,0,.18,1.11,.18,Math.PI/2,0,-.62);
    p(facet,0xed883b,-.14,.44,.05,.25,.57,.29,.19);
    p(cone,0xffd37a,.09,.57,-.02,.24,.66,.24,-.24);
    for (const side of [-1,1]) p(post,0x7c5738,1.06*side,.24,.18,.28,1.38,.30,Math.PI/2,0,.8);
  }
  function basaltFall(p) {
    for (const [x,z,h] of [[-1,.16,1.2],[-.35,-.27,2.65],[.42,.11,2.18],[1.12,.25,1.43]]) {
      p(facet,0x4c6463,x,h*.47,z,.66,h,.80,.06,x);
      p(facet,0x90aea2,x,h*.93,z,.43,.16,.57,.06,x);
      p(box,0xcadfce,x+.13,h*.49,z+.56,.14,h*.81,.08,-.08);
    }
  }
  function caveFin(p) {
    p(facet,0x494762,0,.36,0,1.81,.76,1.34);
    for (const [x,z,h] of [[-.93,-.12,1.42],[-.43,.20,2.16],[.23,-.35,2.51],[.87,.30,1.19]]) {
      p(cone,0x696488,x,.58*h,z,.59,h,.53,.06,x);
      p(cone,0x9ba7c1,x+.12,.27*h,z+.36,.27,.48*h,.29,-.24,x);
    }
  }
  function ancientRoots(p) {
    p(post,0x6f4c36,0,1.12,0,.92,2.24,.84,.09);
    p(facet,0xd2ac76,0,2.14,0,.86,.14,.75,.09);
    p(post,0x93704d,-.81,.55,.16,.45,1.87,.42,-1.12);
    p(post,0x6d4d37,.83,.52,.22,.48,2.01,.48,1.15);
    p(bough,0x8f9e57,-.74,.81,.31,.71,.19,.42);
    p(bough,0xaabe68,.51,.84,.16,.58,.18,.39);
  }
  function ridgeCrest(p) {
    for (const [x,z,h] of [[-.94,.12,1.77],[-.31,-.11,2.67],[.52,.22,2.24],[1.06,.40,1.18]]) {
      p(cone,0x657b85,x,h*.5,z,.76,h,.74,.34,x);
      p(cone,0xe0edf0,x-.29,h*.81,z,.38,h*.39,.44,.34,x);
    }
  }
  function prismCluster(p) {
    p(facet,0x343a61,0,.29,0,1.61,.69,1.25);
    for (const [x,z,h] of [[-.8,.17,1.10],[0,-.18,2.88],[.79,.16,1.73]]) {
      p(facet,0x6269aa,x,h*.41,z,.51,h*.86,.48,.12*x,.37);
      p(cone,0x9cf5e2,x,h*.87,z,.51,h*.33,.49,.12*x,.37);
    }
  }
  const framing = {
    'river-meadow':['reed-bank',riverTerrace,2.25], camp:['canvas-shelter',campShelter,1.90],
    waterfall:['basalt-water-shelf',basaltFall,2.04], cave:['stalagmite-bank',caveFin,1.95],
    'giant-tree':['exposed-roots',ancientRoots,2.10], 'sky-ridge':['ridge-spires',ridgeCrest,1.98],
    'prism-depths':['crystal-wall',prismCluster,1.86], 'sun-grassland':['acacia-edge',umbrella,2.24],
    'shell-coast':['tide-shelf',tideShelf,1.99], 'mist-snowfield':['snow-cornice',snowShelf,1.96],
  };
  const [feature,draw,radius] = framing[biome];
  if (biome==='camp') {
    // The footpath enters here before the player ever sees the camp spawn.
    const arrival = passages[0]?.arrival || region.spawn;
    addFeature('arrival-shelter',arrival,1.46,3.75,-1.48,campShelter,true,1.04);
    addFeature('arrival-pennant',arrival,.65,3.08,.99,campPennant,true,.91);
    addFeature('arrival-hearth',arrival,1.05,3.68,1.28,campHearth,false,.82);
    addFeature('camp-centre-hearth',region.spawn,1.38,4.05,-1.50,campHearth,false,1.02);
    addFeature('camp-lookout',landmarks[1] || arrival,1.46,4.00,-2.25,campShelter,true,.92);
  }
  if (biome==='river-meadow') {
    addFeature('trailhead-thicket',region.spawn,1.95,4.35,-1.22,riverTerrace,true,1.07);
    addFeature('riverbend-thicket',landmarks[1],1.70,4.15,-.52,riverTerrace,true,1.06);
  }
  if (biome==='shell-coast' || biome==='mist-snowfield') {
    const arrival=passages[0]?.arrival || region.spawn;
    const shore=biome==='shell-coast';
    const shelf=shore ? tideShelf : snowShelf;
    addFeature('arrival-shelf',arrival,1.92,4.15,-2.10,shelf,false,1.04);
    addFeature('arrival-rim',arrival,1.36,3.95,-.12,shore ? drift : fir,false,.83);
    addFeature('side-trail-shelf',landmarks[1] || region.spawn,1.81,4.45,-1.63,shelf,false,1.04);
  }
  const routes = [...(region.trails || []), ...(region.passageTrails || [])].filter(path=>path.points.length>1);
  for (const [index, path] of routes.entries()) {
    const middle=Math.max(1,Math.floor(path.points.length/2)), a=path.points[middle-1], b=path.points[middle];
    const length=Math.hypot(b.x-a.x,b.z-a.z);
    if (length<4) continue;
    const bearing=Math.atan2(b.z-a.z,b.x-a.x);
    const shoulder={x:(a.x+b.x)/2,z:(a.z+b.z)/2};
    const side=index%2 ? 1 : -1;
    addFeature(feature+'-bend',shoulder,radius*.79,3.7,bearing+side*Math.PI/2,draw,false,.76);
    addFeature(feature+'-verge',b,radius*.72,4.0,bearing-side*Math.PI/2,draw,false,.67);
  }
  addFeature(feature,region.spawn,radius,5.5,.68,draw);
  addFeature(feature,region.spawn,radius*.65,4.15,-.48,draw,false,.65);
  addFeature(feature,landmarks.at(1) || region.spawn,radius,5.8,-1.1,draw);

  const features=biome==='sun-grassland'
    ? [['umbrella-acacia',2.24,umbrella],['woven-nest',1.52,grassNest],['wind-vane',1.45,vane]]
    : biome==='shell-coast' ? [['scallop-bank',1.87,beachShells],['driftwood-wrack',1.46,drift],['tide-watch',1.33,coastPost]]
    : [['layered-ice-fall',1.96,serac],['snow-firs',1.65,fir],['snow-gauge',1.18,snowGauge]];
  const stops=BIOMES.includes(biome) ? [...landmarks,...passages] : [];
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
