import { normalizeBattle } from './pokemon_battle.js?v=field-potion-20261205';
import { pokemonDexEntry } from './pokemon_dex.js?v=national-dex-1025';
import { createBattleModels } from './battle_models.js?v=habitat-duel-1';
import { battleMove, createMoveEffects } from './battle_moves.js?v=guard-contact-20261205';

// The saved battle is authoritative. A turn is committed once, then shown in two beats.
export function createBattleArena(root, redraw) {
  const fighter = side => `<div class="arena-fighter ${side}" data-fighter="${side}"><div class="arena-shadow"></div><div class="arena-pose"><img alt=""><i class="arena-shield"></i></div></div>`;
  const card = (side, tag) => `<div class="arena-status ${side}"><small>${tag}</small><strong></strong><div class="arena-health"><meter data-hp="${side}" min="0" aria-label="${tag} 기운"></meter><span></span></div></div>`;
  root.innerHTML = `<div class="arena-field"><div class="arena-horizon"></div><div class="arena-court"></div>${fighter('wild')}${fighter('partner')}${card('wild','야생 포켓몬')}${card('partner','내 동료')}</div><p class="arena-call" aria-live="polite"></p>`;
  const field = root.querySelector('.arena-field');
  const models = createBattleModels(field);
  const effects = createMoveEffects(field, side => models.anchor(side));
  const call = root.querySelector('.arena-call');
  const damage = document.createElement('b');
  damage.className = 'arena-damage'; damage.setAttribute('aria-hidden', 'true');
  root.querySelector('.arena-field').append(damage);
  const hp = (side, value, max) => {
    const meter = root.querySelector('[data-hp="'+side+'"]');
    value = Math.max(0, value);
    meter.max = max; meter.value = value;
    meter.nextElementSibling.textContent = value+' / '+max;
  };
  const names = {};
  let timers=[], running = false, identity = '', previousTurn = null;
  let readyTimer=0, readyKey='', preparationUntil=0, preparing=false;
  const poses = ['partner','wild'].map(side=>field.querySelector('[data-fighter="'+side+'"] .arena-pose'));
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const keyOf = active => active.target.id + ':' + active.battle.turn + ':' + active.status;
  function stopTurn() {
    timers.forEach(clearTimeout); timers=[];
    poses.forEach(p=>p.getAnimations().forEach(animation=>animation.cancel()));
    damage.getAnimations().forEach(animation=>animation.cancel());
    effects.clear();
    running = false;
    previousTurn = null;
    identity = '';
    delete root.dataset.beat;
    damage.textContent='';
  }
  function clear() {
    if (root.hidden) return;
    stopTurn();
    clearTimeout(readyTimer); readyTimer=0; readyKey=''; preparing=false;
    models.clear();
    root.hidden = true;
    delete root.dataset.outcome;
  }
  function paint(active) {
    const battle = active.battle;
    for (const [side, id] of [['partner', battle.partnerId], ['wild', active.target.speciesId]]) {
      const entry = pokemonDexEntry(id);
      const img = root.querySelector('[data-fighter="'+side+'"] img');
      if (img.dataset.species !== String(id)) {
        img.dataset.species = id;
        img.src = new URL('../../assets/pokemon-dex/' + entry.portrait, import.meta.url).href;
        img.alt = entry.name;
      }
      names[side] = entry.name;
      const status = root.querySelector('.arena-status.' + side);
      status.querySelector('strong').textContent = entry.name;
      status.querySelector('small').textContent = (side === 'partner' ? '내 동료 · ' : '야생 · ') + entry.types.join('/');
    }
    hp('partner', battle.playerHp, battle.playerMaxHp); hp('wild', battle.wildHp, battle.wildMaxHp);
  }
  function show(active, view, catchChance) {
    active = normalizeBattle(active);
    const key = keyOf(active);
    if (running && key === identity) return;
    stopTurn();
    identity = key; root.hidden = false;
    paint(active);
    models.sync(active);
    models.pose('partner',active.status==='lost'?'down':'idle');
    models.pose('wild',active.status==='won'?'down':'idle');
    root.dataset.phase = active.status === 'battle' ? 'ready' : 'result';
    root.dataset.outcome = active.status;
    call.textContent = active.status === 'battle'
      ? view.enemyNextMoveHint
      : {won:`${active.ball}로 잡을 확률 ${Math.round(100 * catchChance)}%`, lost:active.battle.playerHp>0?'시간이 다 되어 상대가 물러났어요.':'동료가 지쳤어요. 다음에 다시 도전해요.', retreated:'동료와 함께 물러났어요.'}[active.status];
    const pair=active.target.id+':'+active.battle.partnerId;
    if (readyKey!==pair) {readyKey=pair; preparationUntil=performance.now()+3500;}
    preparing=active.status==='battle' && performance.now()<preparationUntil && models.loading();
    clearTimeout(readyTimer); readyTimer=0;
    if (preparing) {
      root.dataset.phase='preparing'; call.textContent='배틀 준비 중…';
      const poll=()=>{
        if (!models.loading() || performance.now()>=preparationUntil) { preparing=false; redraw(); }
        else readyTimer=setTimeout(poll,100);
      };
      readyTimer=setTimeout(poll,100);
    }
  }
  function play(previous, next, move, finished) {
    previous = normalizeBattle(previous);
    next = normalizeBattle(next);
    stopTurn();
    root.hidden = false; identity=keyOf(next);
    models.sync(previous);
    running = true;
    previousTurn = previous;
    delete root.dataset.outcome;
    paint(previous);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timing = reduced ? {wind:65,fly:90,settle:125} : {wind:235,fly:365,settle:310};
    const duration=timing.wind+timing.fly+timing.settle;
    const guard=move==='defend';
    const last = next.battle.lastDamage;
    const enemy = previous.battle.enemyMove;
    const canCounter = next.battle.wildHp > 0 && enemy.power > 0 && !last.interrupted;
    const healed = last.healed || 0;
    const partnerDamage = last.toPlayer;
    const finish=()=>{ running=false; finished(); };
    const motion=(element,frames,ms)=>{
      if (!reduced) element.animate(frames,{duration:ms,easing:'ease-in-out'});
    };
    function strike(side, blocked) {
      const own=side==='partner', other=own?'wild':'partner';
      const pose=poses[own?0:1], recipient=poses[own?1:0];
      const profile=battleMove({types:[own ? last.moveType : enemy.type]});
      const from=effects.point(side), to=effects.point(other);
      const dx=to.x-from.x, dy=to.y-from.y;
      const travel=profile.style==='dash'?.86:.19;
      const place=(t,s,r=0)=>`translate(${dx*t}px,${dy*t}px) rotate(${r}deg) scale(${s})`;
      root.dataset.phase=own?'strike':blocked?'blocked':'counter';
      root.dataset.beat='windup';
      root.dataset.move=profile.style;
      root.style.setProperty('--move-light',profile.light);
      call.textContent=names[side]+' · '+(own ? profile.name : enemy.label+'!');
      models.pose(side,'windup');
      motion(pose,[{transform:place(0,1)},{offset:.23,transform:place(-.085,.91,own?-8:8)},
        {offset:.64,transform:place(travel,1.07,own?6:-6)},{transform:place(0,1)}],duration);
      const guarding = !own && guard;
      effects.start(side,profile,blocked,timing,reduced,guarding,enemy.id === 'feint');
      later(timing.wind,()=>{
        models.pose(side,profile.style==='dash'?'lunge':'cast');
        root.dataset.beat='flight';
      });
      later(timing.wind+timing.fly,()=>{
        root.dataset.beat='contact';
        const oldHp=own?previous.battle.wildHp:previous.battle.playerHp+healed;
        const newHp=own?next.battle.wildHp:next.battle.playerHp;
        hp(other,newHp,own?next.battle.wildMaxHp:next.battle.playerMaxHp);
        const braced = guarding && enemy.id !== 'feint';
        models.pose(other,newHp<=0?'down':braced?'guard':newHp<oldHp?'hit':'idle');
        const kick=newHp===oldHp ? 0 : braced?.03:.084;
        motion(recipient,[{transform:'none'},{offset:.27,transform:place(kick,.92,own?9:-9)},
          {offset:.6,transform:place(kick*.44,1.01,own?-3:3)},{transform:'none'}],timing.settle);
        const target=effects.point(other), size=field.getBoundingClientRect();
        damage.style.left=Math.max(10,Math.min(size.width-54,target.x-10))+'px';
        damage.style.top=Math.max(20,Math.min(size.height-48,target.y-size.height*.12))+'px';
        const delta = Math.max(0,oldHp)-Math.max(0,newHp);
        damage.textContent = delta ? '−'+delta : blocked?'방어!':'효과 없음';
        damage.style.color=blocked?'#cffff0':profile.light;
        damage.animate([{opacity:1,transform:'translateY(0) scale(1.15)'},{opacity:1,offset:.72},{opacity:0,transform:reduced?'none':'translateY(-60%)'}],{duration:timing.settle,fill:'none'});
        if (blocked) call.textContent='막아냈어요!';
        else if (!own && guard && enemy.id === 'feint') call.textContent='속임수가 방어를 뚫었어요!';
        else if (braced && delta) call.textContent='방어해서 피해를 줄였어요!';
        else if (own && last.interrupted) call.textContent='큰 공격을 끊었어요!';
        else if (own && last.effectiveness > 1) call.textContent='타입 효과가 좋아요!';
        else if (own && last.effectiveness === 0) call.textContent='이 타입에는 통하지 않아요.';
      });
    }
    if (move === 'potion') {
      root.dataset.phase='heal'; root.dataset.beat='recovery';
      call.textContent=names.partner+' · 회복약으로 체력 +'+healed+'!';
      hp('partner',previous.battle.playerHp+healed,next.battle.playerMaxHp);
      const hold=reduced?150:600;
      if (canCounter) later(hold,()=>strike('wild',false));
      later(hold+(canCounter?duration:timing.settle),finish);
    } else if (guard) {
      root.dataset.phase='guard';root.dataset.beat='windup'; models.pose('partner','guard');
      if (canCounter) {
        strike('wild',partnerDamage===0 && enemy.id !== 'feint');
        call.textContent=names.partner+' 방어! · '+names.wild+'의 '+enemy.label;
        later(duration,finish);
      } else {
        effects.shield();
        call.textContent='상대가 숨을 고르는 동안 집중했어요.';
        later((reduced?100:385)+timing.settle,finish);
      }
    } else {
      strike('partner',false);
      const counter=canCounter;
      if (counter) later(duration,()=>{models.pose('partner','idle'); strike('wild',false);});
      later(counter?duration*2:duration,finish);
    }
  }
  return {show, play, clear, displayed(active) {
    return running && active?.battle && keyOf(active) === identity ? previousTurn : active;
  }, get busy() { return running; }, get preparing() { return preparing; }};
}
