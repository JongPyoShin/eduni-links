from __future__ import annotations


_ANALYZE_OLD = "function analyzeMove(source,row,col,color,koState=null){const shared=sharedCoachLogic().analyzeMove(source,row,col,color,koState);let summary=shared.summary;if(shared.legal&&levelId==='intermediate'&&!shared.captured)summary+=` 현재 활로 ${shared.ownLibertiesAfter}개를 확보해요.`;if(shared.legal&&levelId==='standard')summary+=` 연결 그룹 ${shared.connectedOwnGroups}개, 상대 단수 그룹 ${shared.opponentAtariGroups.length}개를 함께 확인하세요.`;return{...shared,reasonCode:shared.reasonCode==='self_atari_risk'?'self_atari':shared.reasonCode,summary,visual:{candidate:[row,col],liberties:shared.libertyPoints||[],captured:shared.capturedStones||[],atari:shared.opponentAtariStones||[]},boardAfter:shared.afterBoard}}"

_ANALYZE_NEW = "function analyzeMove(source,row,col,color,koState=null){const shared=sharedCoachLogic().analyzeMove(source,row,col,color,koState);const ownGroupSizeAfter=shared.legal&&shared.afterBoard?window.EDUNIBadukEngine.groupAt(shared.afterBoard,row,col).stones.length:0;const largeSelfAtariRisk=!!(shared.legal&&shared.selfAtariRisk&&ownGroupSizeAfter>=Math.max(6,Math.ceil(boardSize*boardSize*.12)));let title=shared.title,summary=shared.summary;if(shared.selfAtariRisk&&ownGroupSizeAfter>1){summary=`이 수를 두면 연결된 내 돌 ${ownGroupSizeAfter}개의 숨 쉴 곳이 1개만 남아요. 상대가 마지막 숨 쉴 곳에 두면 ${ownGroupSizeAfter}개가 한꺼번에 잡힐 수 있어요.`;if(largeSelfAtariRisk)title='🚨 큰 돌무리가 위험해요'}else{if(shared.legal&&levelId==='intermediate'&&!shared.captured)summary+=` 현재 활로 ${shared.ownLibertiesAfter}개를 확보해요.`;if(shared.legal&&levelId==='standard')summary+=` 연결 그룹 ${shared.connectedOwnGroups}개, 상대 단수 그룹 ${shared.opponentAtariGroups.length}개를 함께 확인하세요.`}return{...shared,reasonCode:shared.reasonCode==='self_atari_risk'?'self_atari':shared.reasonCode,title,summary,ownGroupSizeAfter,largeSelfAtariRisk,visual:{candidate:[row,col],liberties:shared.libertyPoints||[],captured:shared.capturedStones||[],atari:shared.opponentAtariStones||[]},boardAfter:shared.afterBoard}}"

_RULES_OLD = "function badukRuleGuide(){return sharedCoachLogic().ruleGuide(komi)}"
_RULES_NEW = "function badukRuleGuide(){return[...sharedCoachLogic().ruleGuide(komi),{code:'dont_fill_own_territory',title:'내 집은 끝까지 메우지 않아도 돼요',summary:'상대가 들어오기 어려운 내 영역을 계속 메우면 내 돌의 숨 쉴 곳이 줄어들 수 있어요. 둘 곳이 없으면 한 수 쉬기를 눌러도 돼요.'}]}"

_INVALIDATE_MARKER = "function invalidateAi(reason='state-change')"
_HELPERS = """function assessAiEndgame(source){
  const score=scoreBoard(source), total=boardSize*boardSize;
  const occupied=score.blackStones+score.whiteStones;
  const neutral=total-occupied-score.blackTerritory-score.whiteTerritory;
  if(occupied<total*.55||!score.blackStones||!score.whiteStones)return null;
  const seen=new Set();
  let blackAtRisk=0, whiteAtari=false, onlyIndependentEyes=true;
  for(let row=0;row<boardSize;row++)for(let col=0;col<boardSize;col++){
    const color=source[row][col];
    if(color===EMPTY||seen.has(row*boardSize+col))continue;
    const group=groupAt(source,row,col);
    for(const [r,c] of group.stones)seen.add(r*boardSize+c);
    // A chain with two separate one-point eyes survives even with just two liberties.
    if(onlyIndependentEyes){
      const chain=new Set(group.stones.map(([r,c])=>r*boardSize+c));
      const allEyes=group.liberties.length>=2 && group.liberties.every(([r,c])=>
        DIRS.every(([dr,dc])=>!inside(r+dr,c+dc)||chain.has((r+dr)*boardSize+c+dc)));
      if(!allEyes)onlyIndependentEyes=false;
    }
    if(color===BLACK&&group.liberties.length<=3)blackAtRisk+=group.stones.length;
    if(color===WHITE&&group.liberties.length===1)whiteAtari=true;
  }
  const deficit=score.black-score.white;
  // Neutral points and vulnerable black stones can still swing the result.
  const resign=deficit-neutral-3*blackAtRisk>=Math.ceil(total*.22);
  const settled=neutral===0&&blackAtRisk===0&&!whiteAtari;
  return {resign,settled,onlyIndependentEyes};
}
function finishAiResignation(){
  clearCoach();invalidateAi('ai-resign');undoHistory=[];updateUndoButton();gameOver=true;
  resultEl.textContent='AI 기권 — 흑 승!';resultEl.classList.add('active');
  setMessage('AI가 판세를 뒤집기 어렵다고 판단해 기권했어요.','ok');updateHud();saveCurrentGame();
}
"""

_PASS_OLD = "function passTurn(source='human'){if(gameOver||(aiThinking&&source==='human'))return;if(source==='human')recordUndoSnapshot(mode==='ai'?'decision':'action');clearCoach();previousPosition=boardKey(board);consecutivePasses++;moveCount++;const passed=currentPlayer;currentPlayer=currentPlayer===BLACK?WHITE:BLACK;lastMove=null;setMessage(`${playerName(passed)}이 한 수 쉬었어요.`);updateHud();saveCurrentGame();updateUndoButton();if(consecutivePasses>=2){finishByScore();return}if(mode==='ai'&&currentPlayer===WHITE)scheduleAi()}"
_PASS_NEW = "function passTurn(source='human',messageOverride=null){if(gameOver||(aiThinking&&source==='human'))return;if(source==='human')recordUndoSnapshot(mode==='ai'?'decision':'action');clearCoach();previousPosition=boardKey(board);consecutivePasses++;moveCount++;const passed=currentPlayer;currentPlayer=currentPlayer===BLACK?WHITE:BLACK;lastMove=null;setMessage(messageOverride||`${playerName(passed)}이 한 수 쉬었어요.`);updateHud();saveCurrentGame();updateUndoButton();if(consecutivePasses>=2){finishByScore();return}if(mode==='ai'&&currentPlayer===WHITE)scheduleAi()}"

_SCHEDULE_OLD = "const move=aiPickMove(board,previousPosition);aiThinking=false;if(!move){passTurn('ai');return}playMove(move.row,move.col,WHITE,'ai',move)"
_SCHEDULE_NEW = """const endgame=assessAiEndgame(board);aiThinking=false;
if(consecutivePasses===1 && board.some(row=>row.includes(WHITE)) && !board.some(row=>row.includes(BLACK))){passTurn('ai');return}
if(endgame?.onlyIndependentEyes&&consecutivePasses===1){passTurn('ai');return}
if(endgame?.resign){finishAiResignation();return}
const move=aiPickMove(board,previousPosition);
if(!move){passTurn('ai','AI가 둘 수 있는 자리가 없어 패스했어요.');return}
if(endgame?.settled&&consecutivePasses===1&&!move.result.captured){
  passTurn('ai','AI도 패스했어요.');return;
}
playMove(move.row,move.col,WHITE,'ai',move)"""

_POINTER_OLD = "canvas.addEventListener('pointerup',e=>{if(gameOver)return;if(aiThinking){setMessage('AI가 생각 중이에요. 잠깐만 기다려 주세요.');return}if(mode==='ai'&&currentPlayer===WHITE){setMessage('AI 차례가 이어지고 있어요. 곧 둘게요.');scheduleAi();return}const p=pointFromEvent(e);if(!p)return;if(coachEnabled())previewMove(p.row,p.col);else if(playMove(p.row,p.col,currentPlayer)&&mode==='ai'&&currentPlayer===WHITE)scheduleAi()});"
_POINTER_NEW = "canvas.addEventListener('pointerup',e=>{if(gameOver)return;if(aiThinking){setMessage('AI가 생각 중이에요. 잠깐만 기다려 주세요.');return}if(mode==='ai'&&currentPlayer===WHITE){setMessage('AI 차례가 이어지고 있어요. 곧 둘게요.');scheduleAi();return}const p=pointFromEvent(e);if(!p)return;if(coachEnabled()){previewMove(p.row,p.col);return}const risk=analyzeMove(board,p.row,p.col,currentPlayer,previousPosition);if(risk.legal&&risk.largeSelfAtariRisk){preview={row:p.row,col:p.col,color:currentPlayer,analysis:risk,source:cloneBoard(board)};showCoach(preview,'preview');setMessage(`🚨 이 수를 두면 내 돌 ${risk.ownGroupSizeAfter}개가 숨 쉴 곳 1개만 남아요. 그래도 두려면 설명을 보고 '여기에 두기'를 눌러 주세요.`,'error');return}if(playMove(p.row,p.col,currentPlayer)&&mode==='ai'&&currentPlayer===WHITE)scheduleAi()});"

def integrate_endgame_safety(source: str) -> str:
    """Add conservative AI resignation and large-group self-atari teaching guards.

    This post-processes the already integrated Baduk v2 runtime. Every required
    marker must match exactly; otherwise the original integrated source is
    returned unchanged so a partial safety patch is never served.
    """
    if not source:
        return source

    replacements = (
        (_ANALYZE_OLD, _ANALYZE_NEW),
        (_RULES_OLD, _RULES_NEW),
        (_INVALIDATE_MARKER, _HELPERS + _INVALIDATE_MARKER),
        (_PASS_OLD, _PASS_NEW),
        (_SCHEDULE_OLD, _SCHEDULE_NEW),
        (_POINTER_OLD, _POINTER_NEW),
    )
    if any(old not in source for old, _ in replacements):
        return source

    patched = source
    for old, new in replacements:
        patched = patched.replace(old, new, 1)

    return patched
