import * as THREE from 'three';

// A trail of seed husks gives way to lantern flowers in the hidden grove.
export function createGiantTreeSecretRoute(scene, world) {
  const {region} = world, route = region.specialRoute;
  if (!route) return {occluders: [], update() {}};
  const root = new THREE.Group(), occluders = [];
  root.name = 'giant-tree-secret-grove';
  scene.add(root);
  const geometry = {
    bark: new THREE.CylinderGeometry(.75,1,1,7),
    crown: new THREE.IcosahedronGeometry(1,0),
    plank: new THREE.BoxGeometry(1,1,1),
    petal: new THREE.SphereGeometry(1,7,4),
  };
  const matte = new THREE.MeshLambertMaterial({flatShading:true});
  const light = new THREE.MeshLambertMaterial({emissive:0xffcf62,emissiveIntensity:.32});
  const batch = new Map(), pen = new THREE.Object3D();
  const ground = (x,z) => world.sampleSurface(x,z)?.height ?? region.heightAtVertex(x,z);
  function put(group, shape, x,y,z, sx,sy,sz, color, rx=0,ry=0,rz=0, glow=false) {
    if (!batch.has(group)) batch.set(group,new Map());
    const kinds = batch.get(group), key = shape+(glow?'Light':'');
    if (!kinds.has(key)) kinds.set(key,{shape,glow,items:[]});
    pen.position.set(x-group.position.x,y-group.position.y,z-group.position.z);
    pen.scale.set(sx,sy,sz); pen.rotation.set(rx,ry,rz); pen.updateMatrix();
    kinds.get(key).items.push([pen.matrix.clone(),color]);
  }
  const glade = route.destination;
  const stations = [region.spawn,region.bird,region.bonusEncounterAt,...Object.values(region.landmarks),glade].filter(Boolean);
  const paths = [region.trail,...region.trails,route];
  function open(x,z,r=0) {
    if (Math.abs(x)>31-r || Math.abs(z)>23-r) return false;
    if (stations.some(p=>Math.hypot(x-p.x,z-p.z)<4+r)) return false;
    return paths.every(path=>path.points.slice(1).every((b,i)=>{
      const a=path.points[i],dx=b.x-a.x,dz=b.z-a.z;
      const t=THREE.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
      return Math.hypot(x-a.x-t*dx,z-a.z-t*dz)>(path.width||2.5)/2+r;
    }));
  }
  function flower(x,z,size) {
    if (!open(x,z,size*.35)) return;
    const y=ground(x,z);
    put(root,'bark',x,y+.25*size,z,.045*size,.52*size,.045*size,0x538352);
    for(let i=0;i<3;i++){
      const a=i*2*Math.PI/3;
      put(root,'petal',x+Math.cos(a)*.11*size,y+.5*size,z+Math.sin(a)*.11*size,.13*size,.13*size,.13*size,0xffc769);
    }
    put(root,'petal',x,y+.62*size,z,.12*size,.16*size,.12*size,0xffed99,0,0,0,true);
  }
  // Roots rise from two banks. Keeping the passage between them open makes a natural gate.
  const bark = region.landmarks.barkPattern;
  const seeds = region.landmarks.seedTrail, hollow = region.landmarks.hollowEcho;
  const banks = [[bark.x-5.7,bark.z+1.8],[bark.x+2.8,bark.z-5.4],
    [glade.x-5.8,glade.z-4.7],[glade.x+5.7,glade.z-4.2],[glade.x+5.4,glade.z+4.1]];
  for (const [x,z] of banks) {
    if (!open(x,z,1.25)) continue;
    const group = new THREE.Group(), y = ground(x,z);
    group.name = 'grove-root-bank'; group.position.set(x,y,z); root.add(group); occluders.push(group);
    for(let i=0;i<4;i++){
      const a=i*1.55+.36,dx=Math.cos(a),dz=Math.sin(a);
      put(group,'crown',x+dx*.62,y+.38,z+dz*.62,1.12,.66,.43,0x806344,0,-a,0);
      put(group,'crown',x+dx*.78,y+.68,z+dz*.78,.6,.32,.39,0x92ad66,0,-a,0);
    }
    put(group,'bark',x,y+1.44,z,.54,3.1,.6,0x785a3a,0,0,.14);
    put(group,'bark',x-.44,y+2.8,z,.32,1.73,.33,0x896d43,0,0,.53);
    put(group,'crown',x-.86,y+3.65,z,1.65,.84,1.31,0x62894c);
    put(group,'crown',x+.53,y+3.14,z+.2,1.18,.68,1.15,0x83a95b);
  }
  for (const p of [seeds,hollow]) {
    for(let i=0;i<17;i++){
      const a=i*.37, r=4.7+.52*Math.sin(i*2.4),x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;
      if (!open(x,z,.58)) continue;
      const y=ground(x,z);
      put(root,'plank',x,y+.105,z,.92,.17,.24,i%2?0xb59466:0xa08358,0,-a+Math.PI*.5);
      put(root,'petal',x+.15,y+.22,z,.12,.16,.1,0xbe843d);
    }
  }
  for(let i=1;i<route.points.length;i++){
    const a=route.points[i-1],b=route.points[i],dx=b.x-a.x,dz=b.z-a.z;
    const len=Math.hypot(dx,dz);
    for(let d=1;d<len;d+=2.6){
      const side=Math.floor(d/2.6)%2?1:-1, edge=(route.width||2.5)/2+.55;
      flower(a.x+(dx*d-dz*edge*side)/len,a.z+(dz*d+dx*edge*side)/len,.68);
    }
  }
  for(let i=0;i<31;i++){
    const a=i*2.39996,r=4.8+(i%4)*.47;
    flower(glade.x+Math.cos(a)*r,glade.z+Math.sin(a)*r,1+(i%3)*.16);
  }
  for(const [group,kinds] of batch) for(const {shape,glow,items} of kinds.values()){
    const mesh=new THREE.InstancedMesh(geometry[shape],glow?light:matte,items.length);
    const tint=new THREE.Color();
    items.forEach(([matrix,color],index)=>{mesh.setMatrixAt(index,matrix);mesh.setColorAt(index,tint.setHex(color));});
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return {occluders,update(time,reducedMotion){
    light.emissiveIntensity = reducedMotion ? .32 : .34 + .12 * Math.sin(time * 1.35);
  }};
}
