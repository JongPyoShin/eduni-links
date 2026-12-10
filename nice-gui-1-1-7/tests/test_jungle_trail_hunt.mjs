import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../portal_app/jungle_static/explore-20261005/src/explore/region.js';
import { createWorld } from '../portal_app/jungle_static/explore-20261005/src/explore/world.js';
import { createTrailHunt, trailAlbum } from '../portal_app/jungle_static/explore-20261005/src/explore/trail_hunt.js';

test('the camp exit requires the river tracks and arrives on walkable ground', () => {
  const river = MAPS['river-meadow'].region;
  const camp = MAPS.camp.region;
  const exit = river.passages.find(passage => passage.to === 'camp');
  const entrance = camp.passages.find(passage => passage.to === 'river-meadow');
  assert.equal(exit.requiresDiscovery, river.landmarks.riverTracks.id);
  assert.ok(createWorld(river).canStand(exit.x, exit.z, .25));
  assert.ok(createWorld(camp).canStand(entrance.arrival.x, entrance.arrival.z, .25));
  assert.ok(Math.hypot(exit.x-exit.arrival.x, exit.z-exit.arrival.z) > 1.1);
});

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
