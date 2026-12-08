import test from 'node:test';
import assert from 'node:assert/strict';
import { activeMega, activateMega, megaEnergy, MEGA_COST, MEGA_DURATION_MS } from '../portal_app/jungle_static/explore-20261005/src/explore/mega_progress.js';
import { battlePartnerEntry, startPokemonBattle, playPokemonBattleTurn } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_battle.js';
import { buyPokemonItem } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_economy.js';
import { loadPokemonEncounters, savePokemonEncounters, resetPokemonDex, settleBattleCapture } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_encounters.js';

const now = 1000;
function expedition(energy = 6) {
  return { ...loadPokemonEncounters(null), caught:{6:{count:1}}, items:{megaEnergy:energy}, points:48,
    active:{fieldBallFlow:true, status:'question', ball:'몬스터볼', questionIds:['q'], choiceOrder:[['yes','no']], index:0,
      target:{id:'camp:animal:25:day1',mapId:'camp',role:'animal',speciesId:'25',name:'피카츄'}} };
}
function storage() {
  const items = new Map();
  return {getItem:key => items.get(key), setItem:(key,value) => items.set(key,value)};
}

test('the ten-minute form is purchased once, expires exactly, and can switch or reactivate', () => {
  assert.equal(MEGA_COST,3);
  assert.equal(MEGA_DURATION_MS,600000);
  const original = expedition();
  const x = activateMega(original,'6',2,now);
  assert.ok(x.ok);
  assert.equal(megaEnergy(x.save),3);
  assert.equal(megaEnergy(original),6);
  assert.equal(activeMega(x.save,now+599999).name,'메가리자몽X');
  assert.equal(activeMega(x.save,now+600000),null);
  const duplicate = activateMega(x.save,'6',2,now+599999);
  assert.equal(duplicate.reason,'already-active');
  assert.equal(duplicate.save,x.save);
  const y = activateMega(x.save,'6',3,now+1);
  assert.ok(y.ok);
  assert.equal(activeMega(y.save,now+1).art,'6-3.webp');
  assert.equal(megaEnergy(y.save),0);
  assert.equal(activateMega(x.save,'6',2,now+600000).ok,true);
  assert.equal(activeMega(resetPokemonDex(x.save),now),null);
  assert.deepEqual(x.save.caught,original.caught);
});

test('eligibility rejects invalid, unowned, unpaid and mid-battle form changes', () => {
  const save=expedition();
  for(const [state,id,form,reason] of [
    [save,'6',4,'invalid-form'], [save,'3',2,'not-owned'],
    [{...save,caught:{6:{count:0}}},'6',2,'not-owned'],
    [expedition(2),'6',2,'insufficient-energy'],
    [startPokemonBattle(save,'6',now),'6',2,'battle-active'],
  ]) {
    const result=activateMega(state,id,form,now);
    assert.equal(result.reason,reason);
    assert.equal(result.save,state);
  }
  assert.ok(activateMega({...save,caught:{6:{count:0,evolvedAt:1}}},'6',2,now).ok);
});

test('battle snapshots X/Y defense, base move element and Mega bonuses, including restored and legacy battles', () => {
  const save=expedition();
  const battleFor = form => {
    const activated=form ? activateMega(save,'6',form,now).save : save;
    return startPokemonBattle(activated,'6',now);
  };
  const base=battleFor(null), x=battleFor(2), y=battleFor(3);
  assert.deepEqual(battlePartnerEntry(x.active.battle).types,['불꽃','드래곤']);
  assert.deepEqual(battlePartnerEntry(y.active.battle).types,['불꽃','비행']);
  assert.equal(x.active.battle.playerMaxHp,base.active.battle.playerMaxHp+1);
  const restored=JSON.parse(JSON.stringify(x));
  assert.equal(activeMega(restored,now+MEGA_DURATION_MS),null);
  assert.equal(battlePartnerEntry(restored.active.battle).mega.formId,2);
  assert.equal(battlePartnerEntry(base.active.battle).id,battlePartnerEntry(x.active.battle).id);
  assert.equal(battlePartnerEntry(base.active.battle).mega,undefined);
  for (const b of [base,restored,y]) {
    b.active.battle.wildHp=40; b.active.battle.wildMaxHp=40;
    b.active.battle.enemyMove={...b.active.battle.enemyMove,type:'전기',power:4};
  }
  const damage=b=>playPokemonBattleTurn(b,'charged').active.battle.lastDamage;
  const originalHit=damage(base), xHit=damage(restored), yHit=damage(y);
  assert.equal(xHit.moveType,'불꽃');
  assert.equal(yHit.moveType,'불꽃');
  assert.equal(xHit.toWild,originalHit.toWild+1);
  assert.equal(xHit.toPlayer,2);
  assert.equal(yHit.toPlayer,8);
  assert.equal(startPokemonBattle({...save,mega:restored.mega},'6',now+MEGA_DURATION_MS).active.battle.megaFormId,undefined);
});

test('winning awards one energy even when the ball fails and stale settlement cannot repeat it', () => {
  for (const [roll,caught] of [[0,true],[.999999,false]]) {
    const start=expedition(0);
    start.caught={'7':{count:1}};
    start.active.target={...start.active.target,id:'camp:animal:4:day1',speciesId:'4',name:'파이리'};
    let won=startPokemonBattle(start,'7',now);
    won=playPokemonBattleTurn(won,'charged');
    won=playPokemonBattleTurn(won,'charged');
    assert.equal(won.active.status,'won');
    const store=storage();
    assert.ok(savePokemonEncounters(store,won));
    const snapshot=loadPokemonEncounters(store);
    const settled=settleBattleCapture(snapshot,now+1,()=>roll);
    assert.equal(settled.caught,caught);
    assert.equal(settled.rewards.megaEnergy,1);
    assert.equal(megaEnergy(settled.save),1);
    assert.ok(savePokemonEncounters(store,settled.save,JSON.stringify(snapshot.active),snapshot));
    assert.equal(savePokemonEncounters(store,settled.save,JSON.stringify(snapshot.active),snapshot),false);
    assert.equal(settleBattleCapture(loadPokemonEncounters(store),now+2,()=>0),null);
  }
});

test('legacy save gains no free energy and full-save CAS refuses a replayed store purchase', () => {
  const store=storage(), old=expedition();
  delete old.mega; delete old.items;
  assert.ok(savePokemonEncounters(store,old));
  const before=loadPokemonEncounters(store);
  assert.equal(megaEnergy(before),0);
  assert.equal(activeMega(before,now),null);
  const purchase=buyPokemonItem(before,'megaEnergy',2);
  assert.ok(purchase.ok);
  const expectedActive=JSON.stringify(before.active);
  assert.ok(savePokemonEncounters(store,purchase.save,expectedActive,before));
  assert.equal(savePokemonEncounters(store,purchase.save,expectedActive,before),false);
  const after=loadPokemonEncounters(store);
  assert.equal(after.points,24);
  assert.equal(megaEnergy(after),2);
});
