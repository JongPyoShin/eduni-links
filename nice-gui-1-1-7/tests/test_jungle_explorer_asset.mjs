import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const url = new URL('../portal_app/jungle_static/explore-20261005/assets/explorer/scout.glb', import.meta.url);
const glb = readFileSync(url);
const end = 20 + glb.readUInt32LE(12);
const model = JSON.parse(glb.toString('utf8', 20, end));
const bin = glb.subarray(end + 8);

test('explorer ships local geometry and animated idle, walking and throwing poses', () => {
  assert.equal(glb.toString('ascii',0,4),'glTF');
  assert.equal(glb.readUInt32LE(8),glb.length);
  assert.ok(model.buffers.every(b => !b.uri));
  assert.ok(model.nodes.some(node => node.name === 'ThrowHandAnchor'));
  for (const name of ['Idle','Walk','Throw']) {
    const clip = model.animations.find(c => c.name === name);
    assert.ok(clip && clip.channels.length > 1, name);
  }
});

test('visible faces of the scout point in the direction of their shading normals', () => {
  function values(id) {
    const accessor = model.accessors[id], view = model.bufferViews[accessor.bufferView];
    const start = (view.byteOffset || 0) + (accessor.byteOffset || 0);
    const count = accessor.count * (accessor.type === 'VEC3' ? 3 : 1);
    const kind = {5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[accessor.componentType];
    return new kind(bin.buffer,bin.byteOffset+start,count);
  }
  const checked = new Set();
  for (const mesh of model.meshes) for (const prim of mesh.primitives) {
    if (checked.has(prim.indices)) continue;
    checked.add(prim.indices);
    const pos=values(prim.attributes.POSITION), norm=values(prim.attributes.NORMAL), idx=values(prim.indices);
    for(let tri=0;tri<idx.length;tri+=3) {
      const [a,b,c]=idx.slice(tri,tri+3).map(i=>i*3);
      const u=[0,1,2].map(k=>pos[b+k]-pos[a+k]),v=[0,1,2].map(k=>pos[c+k]-pos[a+k]);
      const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      if(Math.hypot(...cross)<1e-8)continue;
      const projection=cross.reduce((sum,n,k)=>sum+n*(norm[a+k]+norm[b+k]+norm[c+k]),0);
      assert.ok(projection >= -1e-7, mesh.name+' has an inward-facing triangle');
    }
  }
});

test('the imported explorer uses a local skin and the three required gameplay clips', () => {
  const newModel = readFileSync(new URL('./scout-animated.glb',url));
  assert.equal(newModel.toString('ascii',0,4),'glTF');
  assert.equal(newModel.readUInt32LE(8),newModel.length);
  const data = JSON.parse(newModel.toString('utf8',20,20+newModel.readUInt32LE(12)));
  assert.ok(data.skins[0].joints.length>10);
  assert.ok(data.images.every(image=>image.bufferView!==undefined));
  assert.ok(data.nodes.some(node=>node.name==='ThrowHandAnchor'));
  assert.deepEqual(data.animations.map(clip=>clip.name).sort(),['Idle','Throw','Walk']);
});
