import test from 'node:test';
import assert from 'node:assert/strict';
import { BRIDGE_KEY, createBridgeQuest, filled, placeLog, readBridge } from '../portal_app/jungle_static/explore-20261005/src/explore/river_bridge.js';
import { MAPS, REGION } from '../portal_app/jungle_static/explore-20261005/src/explore/region.js';
import { createWorld } from '../portal_app/jungle_static/explore-20261005/src/explore/world.js';

function makeQuest(store = new Map(), atSite = () => true) {
  const storage = { getItem:key=>store.get(key), setItem:(k,v)=>store.set(k,v) };
  const animations=[];
  const world=createWorld(REGION);
  const model={finish:(pieces,animate)=>animations.push(animate)};
  return { quest:createBridgeQuest(storage,world,model,()=>{},atSite), animations, world, store };
}
test('repair is reversible until complete, and rejects overlap and an overhanging log', () => {
  const {quest,store}=makeQuest();
  quest.handle('BRIDGE_RADIO'); quest.handle('BRIDGE_GO');
  assert.equal(quest.q.active,true);
  quest.handle('BRIDGE_BUILD'); quest.handle('BRIDGE_PICK',3); quest.handle('BRIDGE_PLACE',2);
  assert.equal(filled(quest.q.pieces),0);
  quest.handle('BRIDGE_PLACE',0); quest.handle('BRIDGE_PICK',2); quest.handle('BRIDGE_PLACE',1);
  assert.equal(filled(quest.q.pieces),3);
  quest.handle('BRIDGE_UNDO');
  assert.equal(quest.q.selected,null);
  quest.handle('BRIDGE_UNDO'); assert.equal(filled(quest.q.pieces),0);
  quest.handle('CLOSE'); assert.equal(quest.q.active,false);
  assert.equal(store.has(BRIDGE_KEY),false);
  assert.equal(placeLog([],1.5,2),null);
});
for (const lengths of [[1,3],[2,2],[3,1],[1,2,1]]) {
  test(`a ${lengths.join('+')} bridge is restored without replaying the crossing`, () => {
    const {quest,store,animations}=makeQuest();
    store.set('eduni.explore.progression.v1','unchanged');
    quest.handle('BRIDGE_BUILD');
    let start=0;
    for(const length of lengths) {
      quest.handle('BRIDGE_PICK',length); quest.handle('BRIDGE_PLACE',start); start+=length;
    }
    assert.ok(quest.q.complete); assert.deepEqual(animations,[true]);
    const reload=makeQuest(store);
    assert.ok(reload.quest.q.complete); assert.deepEqual(reload.animations,[false]);
    assert.deepEqual(reload.quest.q.pieces,quest.q.pieces);
    assert.equal(store.get('eduni.explore.progression.v1'),'unchanged');
  });
}
test('unreadable saves are preserved and completion can continue for this session', () => {
  const data=new Map([[BRIDGE_KEY,'new format']]); const {quest}=makeQuest(data);
  quest.handle('BRIDGE_BUILD');
  for(const i of [2,0]) { quest.handle('BRIDGE_PICK',2); quest.handle('BRIDGE_PLACE',i); }
  assert.ok(quest.q.complete); assert.equal(data.get(BRIDGE_KEY),'new format');
  assert.deepEqual(readBridge(null).pieces,[]);
});
test('unbuilt water blocks movement, repaired shortcut joins both banks, other maps retain their water', () => {
  const world=createWorld(REGION);
  const walk=(world,from,to) => world.resolveMove(from,{x:to.x-from.x,z:to.z-from.z},.25).position;
  const bank={x:0,z:-6.5}, island={x:0,z:-13}, east={x:6,z:-13}, shore={x:6,z:-7};
  assert.ok(walk(world,bank,island).z > -8);
  world.openRiverBridge();
  for(const [from,to] of [[bank,island],[island,east],[east,shore]]) {
    assert.ok(Math.hypot(walk(world,from,to).x-to.x,walk(world,from,to).z-to.z) < .001);
  }
  assert.equal(world.canStand(2,-10,.25),false);
  const other=createWorld(MAPS.waterfall.region); other.openRiverBridge();
  assert.equal(other.canStand(0,-11,.25),false);
});

test('bridge guide away from the site opens no practice or repair, including stale actions', () => {
  let atSite = false;
  const {quest,store} = makeQuest(new Map(), () => atSite);
  quest.handle('BRIDGE_RADIO');
  assert.deepEqual(quest.view().actions.map(item=>item.action.type), ['BRIDGE_GO','CLOSE']);
  quest.handle('BRIDGE_PLAN',0);
  quest.handle('BRIDGE_BUILD');
  assert.equal(quest.q.mode,'radio');
  quest.handle('BRIDGE_GO');
  assert.equal(quest.q.mode,null);
  atSite = true;
  quest.handle('BRIDGE_RADIO');
  assert.ok(quest.view().actions.some(item=>item.action.type==='BRIDGE_PLAN'));
  quest.handle('BRIDGE_PLAN',0);
  assert.equal(quest.q.mode,'build');
  quest.handle('CLOSE');
  quest.handle('BRIDGE_BUILD');
  quest.handle('BRIDGE_PICK',3);
  atSite = false;
  quest.handle('BRIDGE_PLACE',0);
  assert.equal(quest.q.pieces.length,0);
  assert.equal(store.has(BRIDGE_KEY),false);
});

test('placed solid scenery stops the shared movement and swept path checks', () => {
  const world = createWorld(REGION);
  const {x,z} = REGION.spawn;
  const obstacle = { x:x-1.6, z:z+3.5 };
  const before = world.canStand(obstacle.x,obstacle.z,.25);
  assert.equal(before,true);
  world.addObstacle(obstacle.x,obstacle.z,.81);
  assert.equal(world.canStand(obstacle.x,obstacle.z,.25),false);
  assert.equal(world.clearSegment({x,z},obstacle,.25),false);
  assert.equal(world.clearSegment({x,z},{ x:-16,z:9 },.25),true);
  const moved = world.resolveMove({x,z},{x:obstacle.x-x,z:obstacle.z-z},.25);
  assert.ok(Math.hypot(moved.position.x-obstacle.x,moved.position.z-obstacle.z)>=1.06);
  assert.equal(createWorld(REGION).canStand(obstacle.x,obstacle.z,.25),true);
});
