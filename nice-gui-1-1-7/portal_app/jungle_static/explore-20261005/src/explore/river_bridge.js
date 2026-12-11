// The river broadcast and bird journals are independent of this construction record.
export const BRIDGE_KEY = 'eduni.explore.river-bridge.v1';
export const BRIDGE_SITE = { kind: 'bridge', id: 'riverBridge', name: '끊어진 숲길', x: 0, z: -6.5, radius: 2.3 };
export const DECK_Y = .15;
// Cell-aligned deck, island and the existing approach from the eastern bank.
export const CROSSING = { x0: -1, x1: 1, z0: -12, z1: -8 };
export const ISLAND = { x0: -2, x1: 7, z0: -15, z1: -12 };
export const CAUSEWAY = { x0: 5, x1: 7, z0: -12, z1: -8 };
const inside = (x, z, r) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1;
export function onBridgeGround(x, z, complete) {
  return inside(x,z,ISLAND) || inside(x,z,CAUSEWAY) || (complete && inside(x,z,CROSSING));
}
export function placeLog(pieces, start, length) {
  if (!Number.isInteger(start) || ![1,2,3].includes(length) || start < 0 || start + length > 4 ||
      pieces.some(p => start < p.start + p.length && start + length > p.start)) return null;
  return [...pieces, { start, length }];
}
export const filled = pieces => pieces.reduce((sum, p) => sum + p.length, 0);
export function readBridge(storage) {
  try {
    const raw = storage?.getItem(BRIDGE_KEY);
    if (raw == null) return { pieces: [], writable: true };
    const data = JSON.parse(raw);
    if (data?.version === 1 && Array.isArray(data.pieces) && data.pieces.length <= 4) {
      let valid = [];
      for (const piece of data.pieces) {
        valid = placeLog(valid, piece?.start, piece?.length);
        if (!valid) break;
      }
      if (valid && filled(valid) === 4) return { pieces: valid, writable: true };
    }
  } catch { /* Keep unreadable or newer records intact. */ }
  return { pieces: [], writable: false };
}
export function saveBridge(storage, pieces) {
  const previous = readBridge(storage);
  if (previous.pieces.length) return previous.pieces;
  if (!storage || !previous.writable || filled(pieces) !== 4) return null;
  try { storage.setItem(BRIDGE_KEY, JSON.stringify({ version: 1, pieces })); return pieces; }
  catch { return null; }
}

const BLUEPRINTS = [
  { title: '급류 위 이음새', rule: '통나무 두 개로 네 칸을 덮어요. 🌊 표시 위에서 두 통나무가 만나면 안 돼요. 통나무 하나로 그 위를 덮어 봐요.', middleJoint: false },
  { title: '받침돌 위 이음새', rule: '통나무 두 개로 네 칸을 덮어요. 이번에는 🪨 받침돌 위에서 두 통나무의 끝이 꼭 만나야 해요.', middleJoint: true },
];

export function bridgePanel(mode, pieces, selected, message, plan = null, atSite = false) {
  const action = (label, type, value) => ({ label, action: { type, value } });
  if (mode === 'radio') return { icon: '📋', title: '강가에서 다리 수리',
    body: '강가의 금색 고리까지 가요. 도착한 뒤 수리할 수 있어요.',
    actions: [action('수리 현장으로 가기', 'BRIDGE_GO'),
      ...(atSite ? [action('설계 연습 시작', 'BRIDGE_PLAN', 0)] : []), action('나중에 하기', 'CLOSE')] };
  if (mode === 'finished') return { icon: '🐿️', kicker: '강가 미션 완료', title: '강가 숲길이 열렸어!',
    body: '네 통나무 다리가 여기에 있어. 강 건너 작은 섬으로 걸어가 봐!',
    actions: [...(atSite ? [action('설계 연습 시작', 'BRIDGE_PLAN', 0)] : []), action('탐험으로', 'CLOSE')] };
  if (mode === 'approved') return { icon: '🦫', kicker: '설계 연습', title: '설계 연습 성공!',
    body: BLUEPRINTS[plan].middleJoint ? '두 통나무의 끝이 받침돌 위에서 만났어. 두 가지 설계를 모두 해냈어!' : '통나무 하나가 가운데 급류를 통째로 덮었어. 이번에는 가운데에 받침돌이 생기면 어떨까?',
    actions: [...(plan === 0 ? [action('받침돌 연습', 'BRIDGE_PLAN', 1)] : []), action('탐험으로', 'CLOSE')] };
  const slots = selected !== null;
  const rule = plan === null ? '통나무로 다리의 네 칸을 채워요.' : BLUEPRINTS[plan].rule;
  const instruction = slots ? `${selected}칸 통나무를 놓을 첫 칸을 눌러요.`
    : '통나무 길이를 고른 뒤, 놓을 첫 칸을 눌러요.';
  return { icon: '🪵', kicker: plan === null ? '현장 미션' : `설계 연습 ${plan + 1}/2`,
    title: plan === null ? '강가 다리 수리' : BLUEPRINTS[plan].title,
    body: rule + '\n' + (message || instruction),
    actions: [...(slots ? [] :
      [1,2,3].map(n => action(`${n}칸 통나무`, 'BRIDGE_PICK', n))),
      ...(slots || pieces.length ? [action('되돌리기', 'BRIDGE_UNDO')] : []), action(plan === null ? '잠시 쉬기' : '연습 끝내기', 'CLOSE')] };
}

export function createBridgeQuest(storage, world, model, announce, atSite) {
  if (!model) return null;
  const q = { active: false, complete: false, mode: null, selected: null, pieces: [], message: '', plan: null, draft: [], jointError: false };
  const currentPieces = () => q.plan === null ? q.pieces : q.draft;
  function finish(pieces, animate) {
    q.pieces=pieces; q.complete=true; q.active=false; q.selected=null; q.mode=null; q.plan=null;
    world.openRiverBridge(); model.finish(pieces,animate);
  }
  function sync() {
    const old = readBridge(storage);
    if (!q.complete && old.pieces.length) finish(old.pieces,false);
  }
  sync();
  function handle(type, value) {
    if (!atSite() && ['BRIDGE_PLAN','BRIDGE_BUILD','BRIDGE_PICK','BRIDGE_PLACE','BRIDGE_UNDO'].includes(type)) return;
    q.jointError=false;
    if (type === 'BRIDGE_PLAN' && ['radio','finished','approved'].includes(q.mode) && (value === 0 || value === 1)) {
      q.plan=value; q.draft=[]; q.mode='build'; q.selected=null; q.message=''; return;
    }
    if (type === 'BRIDGE_RADIO') { q.mode=q.complete ? 'finished' : 'radio'; return; }
    if (type === 'BRIDGE_BUILD' && !q.complete) { q.active=true; q.plan=null; q.selected=null; q.mode='build'; q.message=''; return; }
    if (type === 'CLOSE' || type === 'BRIDGE_GO') {
      if (q.plan === null) q.active=type === 'BRIDGE_GO';
      if (type === 'BRIDGE_GO') { q.active=true; announce('금색 고리가 있는 강가에서 다리를 고쳐 줘!'); }
      q.mode=null; q.selected=null; q.plan=null; return;
    }
    if (q.mode !== 'build') return;
    const key = q.plan === null ? 'pieces' : 'draft';
    q.message='';
    if (type === 'BRIDGE_UNDO') {
      if (q.selected !== null) q.selected=null;
      else if (q[key].length) q[key]=q[key].slice(0,-1);
      else { q.mode=null; if (q.plan === null) q.active=false; q.plan=null; }
    } else if (type === 'BRIDGE_PICK') q.selected=value;
    else if (type === 'BRIDGE_PLACE') {
      const next=placeLog(q[key],value,q.selected);
      if (!next) { q.message='여기에는 안 들어가네. 다른 칸을 고르거나 되돌려 봐.'; return; }
      if (q.plan !== null && next.length === 2) {
        const middleJoint = next.some(piece => piece.start === 2);
        if (filled(next) !== 4 || middleJoint !== BLUEPRINTS[q.plan].middleJoint) {
          q.selected=null;
          q.jointError = filled(next) === 4;
          q.message = !q.jointError ? '빈칸이 남아요. 통나무 길이를 다시 골라요.'
            : middleJoint ? '2번과 3번 사이 🌊에서 두 통나무가 만나요. 한 통나무로 그 위를 덮어 봐요.'
              : '두 통나무가 🪨 위에서 만나지 않아요. 2번과 3번 사이에서 이어 봐요.';
          return;
        }
      }
      q.selected=null; q[key]=next;
      if (filled(next) === 4) {
        if (q.plan !== null) { q.mode='approved'; return; }
        const saved=saveBridge(storage,next);
        finish(saved || next,true);
        announce(saved ? '다리를 고쳤어요! 다음 미션 안내를 따라가요.' : '다리가 열렸어! 저장할 수 없어 이번 탐험에서만 남아.');
      }
    }
  }
  return { q, sync, handle, currentPieces, view: () => bridgePanel(q.mode,currentPieces(),q.selected,q.message,q.plan,atSite()) };
}
