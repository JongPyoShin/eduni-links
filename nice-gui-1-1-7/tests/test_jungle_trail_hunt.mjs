import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../portal_app/jungle_static/explore-20261005/src/explore/region.js';
import { createWorld } from '../portal_app/jungle_static/explore-20261005/src/explore/world.js';
import { createTrailHunt, trailAlbum } from '../portal_app/jungle_static/explore-20261005/src/explore/trail_hunt.js';

for (const [map, { region }] of Object.entries(MAPS)) {
  test(map + ' has three reachable, distinct treasures that persist separately', () => {
    const world = createWorld(region);
    const values = new Map();
    const storage = {getItem:k=>values.get(k), setItem:(k,v)=>values.set(k,v)};
    const markers = [];
    const hunt = createTrailHunt(world, {add:m=>markers.push(m)}, storage);
    assert.equal(markers.length,3);
    const events = [];
    for (const marker of markers) {
      const {x,z} = marker.position;
      assert.ok(world.canStand(x,z,.25));
      hunt.update({x,z},0,false,true,text=>events.push(text));
      assert.equal(marker.visible,true);
      hunt.update({x,z},0,true,true,text=>events.push(text));
      assert.equal(marker.visible,false);
      hunt.update({x,z},1,true,true,text=>events.push(text));
    }
    assert.equal(events.length,3);
    assert.match(events[2], /배지 완성/);
    assert.match(trailAlbum(storage,map), /배지 획득/);
    const reloaded=[];
    createTrailHunt(world,{add:m=>reloaded.push(m)},storage);
    assert.ok(reloaded.every(m=>!m.visible));
  });
}
