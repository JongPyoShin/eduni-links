import { buyPokemonItem, claimTrailLoot, supplyPoints } from './pokemon_economy.js?v=mega-evolution-1';
import { POKEMON_BALLS } from './pokemon_balls.js?v=linked-maps-1';
import { SPECIAL_ENCOUNTERS, MEW_SEED_IDS, mewSeeds, prismClues, specialStatus, specialTarget } from './special_encounters.js?v=prism-clues-1';
import { canEnterMap, crossedPassage, loadPrismClues, prismClueStep, prismRouteHint, PRISM_CANYON_IDS } from './map_passages.js?v=gate-resume-1';
import { mountCareScene } from './care_scene.js?v=care-continuity-1';
import { careView, mealStatus, ownsCarePet, petPlayControls, updatePetCare } from './pokemon_care.js?v=direction-clues-1';
import { discoveryRetry, questionExplanation, questionHint, questionRetry, retryChoiceOrder } from './question_retry.js?v=river-track-clues-1';
import { pokemonShopPanel } from './pokemon_shop.js?v=mega-evolution-1';
import { createTrailHunt, trailAlbum } from './trail_hunt.js?v=biomes-1';
import { MAPS, getMap } from './region.js?v=prism-clues-1';
import { createWorld } from './world.js?v=expedition-landmarks-1';
import { BRIDGE_KEY, BRIDGE_SITE, createBridgeQuest } from './river_bridge.js?v=first-expedition-1';
import { movePlayer } from './movement.js';
import { planMissionWalk } from './mission_navigation.js';
import { createInput } from './input.js?v=field-story-20261202';
import { createMinimap } from './minimap.js?v=passage-signs-1';
import { createCamera } from './camera.js?v=arrival-gates-1';
import { createScene } from './scene.js?v=landmark-battle-visibility-2';
import { createUI, TRACK_CLUES } from './ui.js?v=river-track-clues-1';
import { createExploreState, EXPLORE_SAVE_KEY, reduceExplore, getView, loadExploreSave, saveExploreSave } from './encounters.js?v=learning-coach-1';
import { createMapEncounterState, reduceMapEncounter, mapEncounterView, loadMapSave, saveMapSave, mapEncounterKey } from './map_encounters.js?v=learning-coach-1';
import { discoveryConfig, loadDiscoveries, mergeDiscoveries, recordDiscovery, saveDiscoveries } from './discoveries.js?v=river-track-clues-1';
import { createFrameClock } from './frame_clock.js';
import { createFrameDiagnostics } from './frame_diagnostics.js';
import { classifyCanvasSize, isPrimaryCanvasTap, ownsCanvasTap } from './mobile_events.js';
import { BIRD_LEARNING_KEY, birdRound, birdSessionVersion, buildBirdSession, buildMixedQuestionSet, canStartBirdSession, getBirdQuestion, getLearningBirds, loadBirdLearning, reduceBirdLearning, saveBirdLearning, setBirdDifficulty } from './bird_learning.js?v=first-expedition-2';
import { LEARNING_BIRDS } from './bird_learning_content.js?v=jungle-discovery-20261205';
import { addMapStamp, addPhotoId, deriveProgression, hasPersistedMapCompletion, isWithinBinocularRange, loadProgressionJournal, MAX_PHOTO_DISTANCE, mergeProgressionJournals, PROGRESSION_SAVE_KEY, saveProgressionJournal, selectPhotoCandidate } from './progression.js?v=biomes-1';
import { Vector3 } from 'three';
import { deriveFieldStory } from './field_story.js?v=ridge-finale-1';

import { ballEligibility, POKEMON_ENCOUNTER_KEY, BALL_TYPES, availableTarget, ballStock, caughtRole, encounterSlot,
  encounterTargets, loadPokemonEncounters, savePokemonEncounters, resetPokemonDex,
  startFieldEncounter, castFieldBall, resolveFieldAnswer, retryFieldQuestion, battleCatchChance, settleBattleCapture, partnerProgress, useEvolutionItem } from './pokemon_encounters.js?v=camp-companion-settlement-2';
import { captureRadius, livePokemonTarget } from './pokemon_roaming.js?v=jungle-expedition-20261205';
import { POKEMON_DEX_ENTRIES, pokemonDexEntry, pokemonDexEvolutionCards } from './pokemon_dex.js?v=dex-wooper-1';
import { dexFieldNotes } from './dex_field_notes.js?v=jungle-discovery-20261205';
import { appendOfficialForms } from './official_forms.js?v=jungle-30-game-20261202';
import { ownedBattlePartners, startPokemonBattle, playPokemonBattleTurn, retreatPokemonBattle, finishPokemonBattle, pokemonBattleView, BATTLE_TURN_LIMIT } from './pokemon_battle.js?v=battle-first-1';
import { createBattleArena } from './battle_arena.js?v=battle-first-1';
import { answerEvolutionExam, canResumeEvolutionExam, claimEvolutionExam, evolutionExamActions, evolutionExamOptions, evolutionReadiness,
  evolutionExamView, retryEvolutionQuestion, startEvolutionExam } from './pokemon_evolution_exam.js?v=evolution-stone-1';
import { megaForms, mountMegaPreview } from './pokemon_mega.js?v=mega-evolution-1';
import { MEGA_COST, MEGA_DURATION_MS, activateMega, activeMega, megaEnergy, megaForm } from './mega_progress.js';

const ROUTE_PARAMS = new URLSearchParams(location.search);
let storage;
try { storage = window.localStorage; } catch { storage = null; }
const requestedMap = getMap(ROUTE_PARAMS.get('map'));
const redirectedFromPrism = !canEnterMap(requestedMap.id, storage);
const MAP = redirectedFromPrism ? MAPS['echo-canyon'] : requestedMap;
const REGION = MAP.region;
const LEARNING_BIRDS_FOR_MAP = getLearningBirds(REGION);
const LEARNING_BIRD_BY_ID = new Map(LEARNING_BIRDS.map(bird => [bird.id, bird]));
const POKEMON_CATALOG = POKEMON_DEX_ENTRIES;
const POKEMON_BY_ID = new Map(POKEMON_CATALOG.map(form => [form.id, form]));
const DEX_PAGE_SIZE = 30;
const INITIAL_GUIDE_BIRD = LEARNING_BIRD_BY_ID.get(ROUTE_PARAMS.get('bird'))?.mapId === MAP.id ? ROUTE_PARAMS.get('bird') : null;
const DISCOVERY_MISSIONS = discoveryConfig(MAP.id).missions.map(mission => {
  const offset = Math.floor(Math.random() * mission.choices.length);
  return { ...mission, choices: [...mission.choices.slice(offset), ...mission.choices.slice(0, offset)] };
});
const DISCOVERY_KEY = discoveryConfig(MAP.id).key;
const MAP_ART = {
  'river-meadow': ['🌊', '#d9eee5'], camp: ['🏕️', '#e5efd1'], waterfall: ['💧', '#dcebf4'],
  cave: ['✨', '#e8e2f1'], 'giant-tree': ['🌳', '#e8edcf'], 'sky-ridge': ['⛰️', '#e5e9f1'],
  'echo-canyon': ['🏜️', '#f3dcc1'], 'prism-depths': ['💎', '#d1e8ef'],
  'sun-grassland': ['🌾', '#f3e5bd'], 'shell-coast': ['🐚', '#d2eeea'], 'mist-snowfield': ['❄️', '#deebf8'],
};

const canvas = document.querySelector('#world');
const loading = document.querySelector('#loading');
const interact = document.querySelector('#interact');
const codex = document.querySelector('#codex-button');
const worldmapButton = document.querySelector('#worldmap-button');
const storyButton = document.querySelector('#field-story-button');
const specialMissionButton = document.querySelector('#special-mission-button');
const storyHeading = document.querySelector('#field-story-title');
const storyDirection = document.querySelector('#field-story-direction');
document.querySelector('#field-location').textContent = MAP.title;
const storyGoal = document.querySelector('#field-story-goal');
const storyAlbum = document.querySelector('#field-album');
const equipmentButton = document.querySelector('#equipment-button');
const guideButton = document.querySelector('#guide-button');
const discoveryCount = document.querySelector('#discovery-count');
const learningCount = document.querySelector('#learning-count');
const learningDifficulty = document.querySelector('#learning-difficulty');
const legacyCount = document.querySelector('#count');
const adventureCounts = document.querySelector('#adventure-counts');
const adventureTarget = document.querySelector('#adventure-target');
const soundToggle = document.querySelector('#sound-toggle');
const toast = document.querySelector('#toast');
const secretRouteGuide = document.querySelector('#secret-route-guide');
const worldCatch = document.querySelector('#world-catch');
const worldCatchActions = document.querySelector('#world-catch-actions');
const qa = document.querySelector('#qa');
const mapSelect = document.querySelector('#map-select');
const toolView = document.querySelector('#tool-view');
const toolViewStatus = document.querySelector('#tool-view-status');
const toolViewShutter = document.querySelector('#tool-view-shutter');
const toolViewClose = document.querySelector('#tool-view-close');
const qaEnabled = new URLSearchParams(location.search).get('qa') === '1';
let runtime;
try { runtime = boot(); }
catch (error) {
  console.error('Explore boot failed:', error);
  loading.hidden = false;
  loading.querySelector('h2').textContent = '숲을 열지 못했어요';
  loading.querySelector('p').textContent = '탐험을 시작하지 못했어요. 페이지를 새로고침해 주세요.';
  const reload = document.querySelector('#reload'); reload.hidden = false; reload.onclick = () => location.reload();
}

function boot() {
  if (redirectedFromPrism) {
    const url = new URL(location.href);
    url.searchParams.set('map', MAP.id); url.searchParams.delete('via');
    history.replaceState(history.state, '', url);
  }
  if (ROUTE_PARAMS.has('pokemonPreview') || ROUTE_PARAMS.has('earned')) {
    const url = new URL(location.href);
    url.searchParams.delete('pokemonPreview');
    url.searchParams.delete('earned');
    history.replaceState(history.state, '', url);
  }
  const world = createWorld(REGION);
  const requestedQuality = new URLSearchParams(location.search).get('quality') || document.documentElement.dataset.renderQuality || 'standard';
  const renderProfile = requestedQuality === 'tablet' ? 'tablet' : 'standard';
  const presentation = createScene(canvas, world, { quality: renderProfile });
  const fieldBattle = presentation.fieldBattle;
  const pokemonLabelLayer = document.createElement('div');
  pokemonLabelLayer.id = 'wild-pokemon-labels';
  document.querySelector('#game').append(pokemonLabelLayer);
  const pokemonLabels = new Map();
  function updatePokemonLabels() {
    const actors = presentation.wildPokemon;
    const liveIds = new Set(actors.map(({ target }) => target.id));
    for (const [id, label] of pokemonLabels) if (!liveIds.has(id)) {
      label.remove(); pokemonLabels.delete(id);
    }
    const rect = canvas.getBoundingClientRect();
    const gateLabel = passageSign.hidden ? null : passageSign.getBoundingClientRect();
    const canMeet = isExploring() && !missionWalk;
    for (const { target, position: actorPosition } of actors) {
      let label = pokemonLabels.get(target.id);
      if (!label) {
        label = document.createElement('button');
        label.type = 'button';
        label.className = 'wild-pokemon-name';
        label.addEventListener('click', () => dispatch({type:'TOUCH_POKEMON', id:target.id}));
        label.dataset.targetId = target.id;
        pokemonLabelLayer.append(label);
        pokemonLabels.set(target.id, label);
      }
      const labelText = target.special ? '특별 · ' + target.name : target.name;
      if (label.textContent !== labelText) {
        label.textContent = labelText;
        label.setAttribute('aria-label', labelText + ' 만나기');
      }
      const available = canMeet && Math.hypot(position.x-actorPosition.x, position.z-actorPosition.z) <= captureRadius(target);
      setDisabled(label, !available);
      const projected = actorPosition.clone().add(new Vector3(0, .42, 0)).project(camera.camera);
      const inView = projected.z >= -1 && projected.z <= 1 && Math.abs(projected.x) <= 1 && Math.abs(projected.y) <= 1;
      if (inView) {
        label.hidden = false;
        label.style.left = `${rect.left + (projected.x + 1) * rect.width / 2}px`;
        label.style.top = `${rect.top + (1 - projected.y) * rect.height / 2}px`;
      }
      const labelRect = label.getBoundingClientRect();
      label.hidden = !inView || labelRect.left < rect.left || labelRect.right > rect.right ||
        labelRect.top < rect.top || labelRect.bottom > rect.bottom ||
        !!gateLabel && labelRect.left < gateLabel.right && labelRect.right > gateLabel.left &&
          labelRect.top < gateLabel.bottom && labelRect.bottom > gateLabel.top;
    }
  }
  const trailHunt = createTrailHunt(world, presentation.scene, storage);
  const trailMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  function trailReward(text, spot, treasureId) {
    dispatch({type:'TRAIL_LOOT',text,treasureId});
    presentation.emitFeedback("collection", spot.x, spot.y, spot.z);
  }
  const bridge = createBridgeQuest(storage,world,presentation.riverBridge,notify,() =>
    Math.hypot(position.x-BRIDGE_SITE.x,position.z-BRIDGE_SITE.z) <= BRIDGE_SITE.radius);
  const radio = document.querySelector('#bridge-radio');
  radio.hidden = !bridge;
  const onRadio = () => dispatch({type:'BRIDGE_RADIO'});
  radio.addEventListener('click',onRadio);
  let gpu = null;
  if(qaEnabled) {
    const gl=presentation.renderer.getContext(), debug=gl.getExtension('WEBGL_debug_renderer_info');
    gpu={renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)};
  }
  const localExpedition = ['shell-coast', 'mist-snowfield'].includes(MAP.id);
  const arrival = !redirectedFromPrism && REGION.passages?.find(passage => passage.to === ROUTE_PARAMS.get('via'))?.arrival;
  const arrivalPosition = arrival && world.canStand(arrival.x, arrival.z, .25) ? arrival : null;
  const entryDirection = (localExpedition || MAP.id === 'camp') && arrivalPosition
    ? directionFromArrival(arrivalPosition) : null;
  const camera = createCamera(localExpedition && entryDirection
    ? { ...arrivalPosition, lookX:entryDirection.x * 2.15, lookZ:entryDirection.z * 2.15 }
    : MAP.id === 'camp' && arrivalPosition ? { ...arrivalPosition, lookX:-1.65, lookZ:-.55 } : null);
  function directionFromArrival(from) {
    const dx = REGION.spawn.x - from.x, dz = REGION.spawn.z - from.z;
    const length = Math.hypot(dx, dz);
    return length > .05 ? {x:dx/length, z:dz/length} : null;
  }
  if (entryDirection) presentation.actor.faceDirection(entryDirection.x, entryDirection.z);
  let crossingFocus = false;
  function endCrossingFocus() {
    if (crossingFocus) { crossingFocus=false; camera.clearFocus(); }
  }
  let position = { ...(arrivalPosition || REGION.spawn) }, velocity = { x: 0, z: 0 };
  const minimap = createMinimap(document.querySelector('#minimap'), REGION);
  const passageSign = document.querySelector('#passage-sign');
  const passageLegend = document.querySelector('#minimap-passages');
  const passageAnchor = new Vector3();
  let passageViews = [];
  function refreshPassageSigns() {
    passageViews = (REGION.passages ?? []).map(passage => {
      const companionLock = MAP.id === 'camp' && passage.to === 'river-meadow' && awaitingCampCompanion();
      const locked = companionLock || (passage.requiresPrism ? prismStep !== 'open'
        : !!passage.requiresDiscovery && !discoverySave.visitedIds.includes(passage.requiresDiscovery));
      const clue = companionLock ? '캠프에서 첫 동료를 만나면 돌아갈 수 있어요'
        : passage.requiresPrism ? (prismStep === 'cave' ? '동굴 벽의 빛 단서가 필요해요' : '협곡 단서를 더 찾아요')
        : (REGION.landmarks[passage.requiresDiscovery]?.name ?? '먼저 미션 단서를 기록해요');
      return { ...passage, title:MAPS[passage.to].title, locked, clue };
    });
    presentation.setPassageLights(passageViews);
    minimap.setPassages(passageViews);
    const labels = passageViews.map(passage => {
      const label = document.createElement('li');
      label.textContent = (passage.locked ? '🔒 ' : '↓ ') + passage.title;
      return label;
    });
    passageLegend.replaceChildren(...labels);
    passageLegend.hidden = labels.length === 0;
  }
  function updatePassageSign() {
    let nearest = null;
    let closest = 9;
    let projectedX, projectedY;
    if (isExploring()) for (const passage of passageViews) {
      const distance = Math.hypot(position.x - passage.x, position.z - passage.z);
      if (distance > closest) continue;
      const ground = world.sampleSurface(passage.x, passage.z)?.height ?? 0;
      passageAnchor.set(passage.x, ground + 1.15, passage.z).project(camera.camera);
      if (Math.abs(passageAnchor.x) > 1.08 || Math.abs(passageAnchor.y) > 1.05 || Math.abs(passageAnchor.z) > 1) continue;
      passageAnchor.set(passage.x, ground + 3.55, passage.z).project(camera.camera);
      closest = distance;
      nearest = passage;
      projectedX = passageAnchor.x;
      projectedY = passageAnchor.y;
    }
    passageSign.hidden = !nearest;
    if (!nearest) return;
    const rect = canvas.getBoundingClientRect();
    passageSign.dataset.state = nearest.locked ? 'locked' : 'open';
    setText(passageSign.firstElementChild, (nearest.locked ? '🔒 ' : '↓ ') + nearest.title + ' 입구');
    setText(passageSign.lastElementChild, nearest.locked ? '잠김 · ' + nearest.clue : '가운데로 걸어가거나 이동을 눌러요');
    const half = passageSign.offsetWidth / 2;
    const height = passageSign.offsetHeight;
    const projectedLeft = rect.left + (projectedX + 1) * rect.width / 2;
    const left = Math.min(rect.right - half - 8, Math.max(rect.left + half + 8, projectedLeft));
    const mapRect = passageLegend.closest('figure').getBoundingClientRect();
    const mapBottom = left - half < mapRect.right && left + half > mapRect.left ? mapRect.bottom : 0;
    const hudBottom = Math.max(storyButton.getBoundingClientRect().bottom, mapBottom);
    const projectedTop = rect.top + (1 - projectedY) * rect.height / 2;
    passageSign.style.left = left + 'px';
    passageSign.style.top = Math.min(rect.bottom - 10, Math.max(hudBottom + height + 7, projectedTop)) + 'px';
  }
  let groundY = world.sampleSurface(position.x, position.z).height;
  let destination = null, destinationPointerId = null, missionWalk = null, disposed = false, contextLost = false;
  let autoWalkNeedsManualStep = false;
  let canvasSize = null;
  let previousTime = null, elapsed = 0, rafId;
  const frameClock = createFrameClock();
  const frameDiagnostics = qaEnabled ? createFrameDiagnostics() : null;
  let messageUntil = 0;
  let hudFocusGuard = false;
  const legacyMap = MAP.id === 'river-meadow';
  const loadEncounter = () => legacyMap ? loadExploreSave(storage) : loadMapSave(storage, MAP);
  const saveEncounter = (save, expectedActiveQuiz = null) => legacyMap ? saveExploreSave(save, storage, expectedActiveQuiz) : saveMapSave(save, storage, MAP, expectedActiveQuiz);
  const reduceEncounter = (current, action, now) => {
    const selected = action.type === 'OBSERVE_CONFIRM' ? { ...action, difficulty: learningSave.difficulty } : action;
    return legacyMap ? reduceExplore(current, selected, { now }) : reduceMapEncounter(current, selected, now, MAP);
  };
  const encounterView = current => legacyMap ? getView(current) : mapEncounterView(current, MAP);
  const loaded = loadEncounter();
  const loadedDiscoveries = loadDiscoveries(storage, MAP.id);
  const loadedLearning = loadBirdLearning(storage);
  let pokemonTargets = encounterTargets(MAP, LEARNING_BIRDS_FOR_MAP);
  let pokemonSave = loadPokemonEncounters(storage);
  const loadedProgression = loadProgressionJournal(storage);
  let discoverySave = loadedDiscoveries.save;
  let learningSave = loadedLearning.save;
  let progressionJournal = loadedProgression.save;
  let progression = null;
  let story, storyTarget;
  let storyOpen = false;
  let selectedTargetId = null;
  let guideOpen = false;
  let discoveryPanel = null;
  let learningPanel = null;
  const restored = pokemonSave.active?.fieldBallFlow && pokemonSave.active.target.mapId === MAP.id ? pokemonSave.active : null;
  const battlePending = active => active?.fieldBallFlow && active.target.mapId === MAP.id &&
    ['battle-ready', 'battle', 'won', 'lost', 'retreated'].includes(active.status);
  const resumeBattleButton = document.querySelector('#resume-battle');
  let pokemonPanel = ['question', 'quiz-feedback'].includes(restored?.status) ? { kind:'encounter' }
    : !restored && pokemonSave.evolutionExam?.status === 'active' ? { kind: 'evolution', tab: 'caught' } : null;
  const pendingCatch = pokemonSave.lastBattleCapture;
  let catchMode = !pokemonPanel && !restored && pendingCatch?.target?.mapId === MAP.id ? {kind:'result', result:pendingCatch} : null;
  const requestedMission = SPECIAL_ENCOUNTERS.find(mission => mission.speciesId === ROUTE_PARAMS.get('specialMission'));
  if (ROUTE_PARAMS.has('specialMission')) {
    const url = new URL(location.href);
    url.searchParams.delete('specialMission');
    history.replaceState(null, '', url.href);
    if (requestedMission && (requestedMission.mapId === MAP.id ||
        (requestedMission.speciesId === '1024' && ['cave','echo-canyon'].includes(MAP.id))) && !restored && !catchMode && !pokemonPanel)
      pokemonPanel = {kind:'special-mission', id:requestedMission.speciesId};
  }
  let notifiedPokemon = null;
  let summonedSpecial = null;
  const localMew = MAP.id === 'giant-tree' ? SPECIAL_ENCOUNTERS.find(mission => mission.speciesId === '151') : null;
  const mewLootId = 'star-seed-grove';
  const prismMission = SPECIAL_ENCOUNTERS.find(mission => mission.speciesId === '1024');
  const localPrism = MAP.id === prismMission.mapId ? prismMission : null;
  const localTrailMission = localMew || localPrism;
  const groveLootId = localMew ? mewLootId : 'prism-sanctuary';
  let followDiscoveryTrail = false, followPrismClue = false, followingMewMission = false;
  let prismStep, prismHint;
  let catchVisual = null;
  let mapPanel = false, equipmentPanel = null, toolMode = null, photoCandidate = null;
  let previousToolFocus = null, previousToolHudInert = false, toolWarningShown = false;
  let codexTab = 'birds';
  let selectedLearningBirdId = INITIAL_GUIDE_BIRD;
  let companionOpen = !!document.querySelector('#eduni-companion-panel')?.classList.contains('open');
  let state = legacyMap ? createExploreState(loaded.save) : createMapEncounterState(loaded.save, MAP);
  const visiblePokemonTargets = () => {
    let targets = pokemonTargets.map(target =>
    pokemonSave.active?.target.mapId === MAP.id && pokemonSave.active.target.role === target.role
      ? pokemonSave.active.target : target).filter(target => availableTarget(pokemonSave, target, Date.now(), true));
    const active = pokemonSave.active?.target;
    const special = active?.special && active.mapId === MAP.id ? active : summonedSpecial;
    if (special && availableTarget(pokemonSave, special, Date.now())) {
      targets = targets.filter(target => Math.hypot(target.x - special.x, target.z - special.z) >= 3.5);
      targets.push(special);
    }
    if (catchVisual && !targets.some(target => target.id === catchVisual.target.id)) targets.push(catchVisual.target);
    return targets;
  };
  const liveTarget = target => livePokemonTarget(target, presentation.wildPokemon);
  const livePokemonTargets = () => visiblePokemonTargets().map(liveTarget);
  const liveStoryTarget = () => {
    if (!storyTarget) return null;
    const target = visiblePokemonTargets().find(item => item.id === storyTarget.id || item.sourceId === storyTarget.id);
    return target ? liveTarget(target) : storyTarget;
  };
  const syncWildPokemon = () => {
    const targets = visiblePokemonTargets();
    if (selectedTargetId?.startsWith('special-') && !targets.some(target => target.sourceId === selectedTargetId))
      selectedTargetId = null;
    presentation.setWildPokemon(targets);
    minimap.setTargets(targets);
  };
  let lastWildIds = '';
  function refreshPokemonTargets(now = Date.now()) {
    const next = encounterTargets(MAP, LEARNING_BIRDS_FOR_MAP, now);
    if (next[0]?.id !== pokemonTargets[0]?.id) pokemonTargets = next;
    const ids = visiblePokemonTargets().map(target => target.id).join('|');
    if (ids === lastWildIds) return;
    lastWildIds = ids;
    syncWildPokemon();
    syncHud();
    if (guideOpen || mapPanel || equipmentPanel || storyOpen) renderPanel();
  }
  syncWildPokemon();
  lastWildIds = visiblePokemonTargets().map(target => target.id).join('|');
  const ui = createUI(dispatch);
  const arenaElement = document.createElement('div');
  arenaElement.id = 'battle-arena'; arenaElement.hidden = true;
  document.querySelector('#panel-title').after(arenaElement);
  const arena = createBattleArena(arenaElement, {
    clear: fieldBattle.clear, pose: fieldBattle.pose, strike: fieldBattle.strike, loading: fieldBattle.loading,
    sync: active => fieldBattle.sync(active, liveTarget(active.target), position, groundY),
    anchor: side => fieldBattle.anchor(side, camera.camera),
  }, () => { if (!disposed) renderPanel(); });
  function canOfferFirstMeal(result) {
    const id = result.target.speciesId;
    return result.caught === true && pokemonSave.caught[id]?.count === 1 && !pokemonSave.careBySpecies?.[id]?.meals;
  }
  function specialRematchText(mission) {
    const target = specialTarget(mission, MAPS[mission.mapId]);
    const deadline = target && pokemonSave.cooldowns[encounterSlot(target)];
    const place = `${MAPS[mission.mapId].title} · ${MAPS[mission.mapId].region.specialRoute.title}`;
    if (!(deadline > Date.now())) return `${place}에서 다시 만날 수 있어요.`;
    const when = new Intl.DateTimeFormat('ko-KR', {
      month:'long', day:'numeric', hour:'numeric', minute:'numeric',
    }).format(Math.ceil(deadline / 60000) * 60000);
    return `${when}부터 ${place}에서 다시 만날 수 있어요.`;
  }

  function renderWorldCatch() {
    worldCatch.hidden = !catchMode;
    worldCatch.classList.toggle('ball-wheel', catchMode?.kind === 'choose');
    worldCatch.classList.remove('ball-wheel-expanded');
    worldCatchActions.replaceChildren();
    if (!catchMode) return;
    const active = pokemonSave.active;
    let title, body, actions;
    if (catchMode.kind === 'choose' && active) {
      const stock = ballStock(pokemonSave);
      const usable = BALL_TYPES.some(ball => stock[ball] > 0 && ballEligibility(active, ball).eligible);
      title = usable ? '볼 선택 · 배틀 승리 후 포획률' : '맞는 볼이 없어요 · 상점에서 준비해요';
      body = '';
      const battleAvailable = ownedBattlePartners(pokemonSave).length > 0;
      if (usable && !battleAvailable) title = '던질 볼을 골라요';
      actions = BALL_TYPES.filter(type => stock[type] > 0).map(ball => {
        const { eligible, reason } = ballEligibility(active, ball);
        const odds = eligible && battleAvailable ? Math.round(100 * battleCatchChance(active, ball)) + '%' : '';
        return {label:ball + ' ×' + stock[ball] + (eligible ? '' : ' 🔒'), type:'POKEMON_THROW', ball, odds,
          hint: reason || POKEMON_BALLS[ball].description};
      });
      actions.push(usable ? {label:'취소', type:'CATCH_LATER'} : {label:'상점', type:'OPEN_SHOP'});
    } else if (catchMode.kind === 'capture') {
      title = catchMode.field ? '포획 시도!' : '포획!';
      body = catchMode.field ? '' : catchMode.result.target.name + '이 볼 속으로 들어가요.';
      actions = [];
    } else if (catchMode.kind === 'throw') {
      title = '공이 날아가요!'; body = '포켓몬을 향해 날아간 공이 빛나고 있어요.'; actions = [];
    } else {
      const { target, ball, rewards } = catchMode.result;
      title = catchMode.result.caught === false ? target.name + ' 도망갔어요!' : `포획 성공! ${target.name}`;
      const megaReward = rewards?.megaEnergy ? '배틀 승리 · 메가 에너지 +1' : '';
      const bonus = [rewards?.points ? '탐험 +' + rewards.points + '포인트' : '', rewards?.treasure ? '행운의 아이템! 몬스터볼 1개' : '', megaReward].filter(Boolean);
      body = [catchMode.result.evolved, partnerProgress(pokemonSave), ball + '로 잡아 도감에 기록했어요.', ...bonus].filter(Boolean).join('\n');
      actions = [
        ...(canOfferFirstMeal(catchMode.result) ? [{ label:'첫 밥 주기', type:'CATCH_FIRST_MEAL', primary:true }] : []),
        { label:'도감 보기', type:'POKEMON_DEX_OPEN' }, { label:'탐험 계속하기', type:'CATCH_DONE' },
      ];
      if (catchMode.result.caught === false) {
        const retry = !catchMode.result.battleId && awaitingCampCompanion() && target.role === 'animal';
        const mission = target.special && SPECIAL_ENCOUNTERS.find(item => item.speciesId === target.speciesId);
        body = [catchMode.result.explanation, mission
          ? `${ball} 1개를 썼어요.\n${specialRematchText(mission)}`
          : retry
          ? `남은 볼로 다시 도전할 수 있어요. ‘${target.name} 만나기’를 눌러요.`
          : ball + '에서 빠져나왔어요. 다음 만남에서 다시 도전해 봐요.', megaReward].filter(Boolean).join('\n');
        actions = [
          ...(mission ? [{label:'다시 만날 곳 보기', type:'CATCH_DONE', rematch:true}] : []),
          {label:'탐험 계속하기', type:'CATCH_DONE'},
        ];
      }
    }
    document.querySelector('#world-catch-title').textContent = title;
    document.querySelector('#world-catch-body').textContent = body;
    const ballCount = actions.filter(item => item.ball).length;
    const expanded = ballCount > 4;
    worldCatch.classList.toggle('ball-wheel-expanded', expanded);
    for (const [index, item] of actions.entries()) {
      const button = document.createElement('button'); button.type = 'button'; button.textContent = item.label;
      if (item.ball) {
        button.dataset.ball = item.ball;
        button.title = item.hint;
        button.setAttribute('aria-label', [item.label, item.odds && '포획률 ' + item.odds, item.hint].filter(Boolean).join(', '));
        const icon = document.createElement('span');
        icon.className = 'ball-icon';
        icon.dataset.ballStyle = POKEMON_BALLS[item.ball].style;
        icon.style.setProperty('--ball-color', POKEMON_BALLS[item.ball].color);
        icon.setAttribute('aria-hidden', 'true');
        button.prepend(icon);
        if (item.odds) {
          const chance = document.createElement('small');
          chance.className = 'ball-odds'; chance.textContent = item.odds;
          button.append(chance);
        }
        const angle = (ballCount === 1 ? -90 : -150 + index * 120 / (ballCount - 1)) * Math.PI / 180;
        button.style.setProperty('--dx', (expanded ? (index % 3 - 1) * 75 : Math.cos(angle) * 106) + 'px');
        button.style.setProperty('--dy', (expanded ? -131 + Math.floor(index / 3) * 62 : Math.sin(angle) * 112) + 'px');
      }
      button.classList.toggle('primary', !!item.primary);
      button.addEventListener('click', () => dispatch({ type:item.type, ball:item.ball, rematch:item.rematch })); worldCatchActions.append(button);
    }
    if (catchMode.kind === 'choose' || catchMode.kind === 'result')
      worldCatchActions.querySelector('button')?.focus({ preventScroll:true });
  }
  const input = createInput({ stick: document.querySelector('#stick'), interact,
    onStory: () => { if (!companionOpen) dispatch({ type: 'OPEN_STORY' }); },
    onInteract: modal => {
      if (companionOpen) return;
      if (modal === true && toolMode === 'camera') { dispatch({ type: 'PHOTO_SHUTTER' }); return; }
      if (catchMode && modal === true) { document.activeElement?.closest?.('#world-catch-actions button')?.click(); return; }
      if (modal === true) document.activeElement?.closest?.('#panel-actions button, #bridge-slots button')?.click();
      else dispatch({type:'INTERACT'});
    },
    onClose: () => { if (catchMode?.kind === 'choose') dispatch({type:'CATCH_LATER'});
      else if (!companionOpen && (toolMode || !document.querySelector('#panel').hidden)) dispatch({type:bridge?.q.mode === 'build' ? 'BRIDGE_UNDO' : 'CLOSE'}); },
    onNavigate: direction => {
      if (companionOpen) return;
      const buttons = catchMode ? [...worldCatchActions.querySelectorAll('button:not(:disabled)')]
        : [...document.querySelectorAll('#bridge-slots:not([hidden]) button, #panel-actions button:not(:disabled)')];
      if (!buttons.length || (!catchMode && document.querySelector('#panel').hidden)) return;
      const index = buttons.indexOf(document.activeElement);
      buttons[Math.max(0, Math.min(buttons.length - 1, index < 0 ? (direction > 0 ? 0 : buttons.length - 1) : index + direction))].focus();
    },
    onCodex: () => { if (!companionOpen) dispatch({type:'OPEN_CODEX'}); } });
  function notify(text) { toast.textContent = text; messageUntil = performance.now() + 4500; }
  function travelTo(mapId, options = {}) {
    if (!canEnterMap(mapId, storage)) { notify(prismRouteHint(...loadPrismClues(storage))); return; }
    const url = new URL(location.href);
    url.searchParams.set('map', mapId); url.searchParams.delete('bird');
    url.searchParams.delete('specialMission'); url.searchParams.delete('via');
    if (options.via) url.searchParams.set('via', MAP.id);
    if (options.mission) url.searchParams.set('specialMission', options.mission);
    location.replace(url.href);
  }
  function recordBoundary(reason) {
    if (frameDiagnostics) frameDiagnostics.boundary(reason, performance.now(), { focused: document.hasFocus(), visibility: document.visibilityState });
  }
  const setText = (element, value) => { if (element.textContent !== value) element.textContent = value; };
  const setDisabled = (element, value) => { if (element.disabled !== value) element.disabled = value; };
  const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
  let audioContext = null, muted = false;
  const activeAudioNodes = new Set();
  function stopCues() {
    for (const node of activeAudioNodes) { try { node.oscillator.stop(); } catch {} try { node.oscillator.disconnect(); node.gain.disconnect(); } catch {} }
    activeAudioNodes.clear();
  }
  function playCue(kind) {
    if (muted || !AudioContextCtor) return;
    try {
      audioContext ||= new AudioContextCtor();
      if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
      const oscillator = audioContext.createOscillator(), gain = audioContext.createGain();
      const cues = { bell:[1047,784], collection:[660,880], correct:[587,740], arrival:[523,659],
        gate:[523,784], retry:[392,330] };
      const now = audioContext.currentTime, notes = cues[kind] ?? [440,554];
      oscillator.type = 'sine'; oscillator.frequency.setValueAtTime(notes[0], now);
      if (notes[1]) oscillator.frequency.setValueAtTime(notes[1], now + .07);
      gain.gain.setValueAtTime(.0001, now); gain.gain.exponentialRampToValueAtTime(.055, now + .025); gain.gain.exponentialRampToValueAtTime(.0001, now + .2);
      oscillator.connect(gain); gain.connect(audioContext.destination);
      const node = { oscillator, gain }; activeAudioNodes.add(node);
      oscillator.onended = () => { activeAudioNodes.delete(node); try { oscillator.disconnect(); gain.disconnect(); } catch {} };
      oscillator.start(now); oscillator.stop(now + .22);
    } catch { /* sound is optional on unsupported or restricted devices */ }
  }
  function clearMapInteraction() {
    input.clear(); destination = null; destinationPointerId = null; presentation.setDestination(null); velocity = {x:0,z:0};
  }
  const isExploring = () => state.mode === 'exploring' && !bridge?.q.mode && !guideOpen && !discoveryPanel && !learningPanel && !mapPanel && !equipmentPanel && !storyOpen && !toolMode && !catchMode && !pokemonPanel && !companionOpen;
  const syncMapControl = () => setDisabled(mapSelect, !isExploring());
  const onMapFocus = () => { if (isExploring()) clearMapInteraction(); };
  mapSelect.replaceChildren(...Object.values(MAPS).map(map => new Option(map.title, map.id, false, map.id === MAP.id)));
  function onMapChange() {
    hudFocusGuard = false; input.releaseGamepad();
    if (!isExploring() || !MAPS[mapSelect.value]) { mapSelect.value=MAP.id; return; }
    const next = mapSelect.value;
    mapSelect.value = MAP.id;
    travelTo(next);
  }
  mapSelect.addEventListener('focus', onMapFocus);
  mapSelect.addEventListener('change', onMapChange);
  const hudDetails = [...document.querySelectorAll('.hud details')];
  const updateHudDetailState = () => document.body.classList.toggle('hud-detail-open', hudDetails.some(details => details.open));
  hudDetails.forEach(details => details.addEventListener('toggle', updateHudDetailState));
  updateHudDetailState();
  document.title = `${MAP.title} — 초록빛 탐험`;
  document.querySelector('#game').setAttribute('aria-label', MAP.title.endsWith('탐험') ? MAP.title : `${MAP.title} 탐험`);
  canvas.setAttribute('aria-label', `${MAP.title}. 방향키나 조이스틱으로 이동하세요`);
  document.querySelector('#minimap').setAttribute('aria-label', `탐험 지도: ${MAP.title}, 파란 점은 내 위치, 금색 고리는 미션 목표, 갈색 선은 길, 노란 점은 발견 장소`);
  codex.firstChild.textContent = '📖 도감 ';
  document.querySelector('#map-title').textContent = MAP.title;
  document.querySelector('#objective').textContent = MAP.objective;
  syncMapControl();
  const isNear = () => Math.hypot(position.x-REGION.bird.x,position.z-REGION.bird.z) <= REGION.bird.radius;
  const animalCaptured = () => caughtRole(pokemonSave, MAP.id, 'animal') || (legacyMap ? !!state.save.captured[REGION.bird.id]?.captured : !!state.save.captured);
  const discoveryComplete = () => discoverySave.visitedIds.length === DISCOVERY_MISSIONS.length;
  const mapComplete = () => discoveryComplete() && animalCaptured();
  const animalRecordCount = () => Number(animalCaptured());
  const nextMapId = () => {
    const next = Object.keys(MAPS)[Object.keys(MAPS).indexOf(MAP.id)+1];
    return next && canEnterMap(next, storage) ? next : null;
  };
  function readMapProgress({ persisted = false } = {}) {
    const pokemonRecords = persisted ? loadPokemonEncounters(storage) : pokemonSave;
    return Object.values(MAPS).map(map => {
      const current = map.id === MAP.id;
      const discoveries = current && !persisted ? discoverySave : loadDiscoveries(storage, map.id).save;
      const saved = current && !persisted ? state.save : map.id === 'river-meadow' ? loadExploreSave(storage).save : loadMapSave(storage, map).save;
      const captured = caughtRole(pokemonRecords, map.id, 'animal') || (map.id === 'river-meadow' ? !!saved.captured?.[map.region.bird.id]?.captured : !!saved.captured);
      const discoveryCount = discoveries.visitedIds.length;
      return { id: map.id, title: map.title, animalName: map.animal.name, discoveryCount, visitedIds: discoveries.visitedIds,
        discoveryTotal: discoveryConfig(map.id).ids.length, animalCaptured: captured,
        complete: discoveryCount === discoveryConfig(map.id).ids.length && captured,
        visited: discoveryCount > 0 || captured || !!saved.activeQuiz || (saved.bestScore || 0) > 0, current };
    });
  }
  function refreshProgression() {
    progression = deriveProgression(readMapProgress(), progressionJournal);
    const clues = prismClues(progression);
    prismStep = prismClueStep(...clues);
    prismHint = prismRouteHint(...clues);
    if (MAP.id === 'echo-canyon') {
      world.setDiscoveryGate(prismStep === 'open');
      presentation.setDiscoveryGate(prismStep === 'open');
    }
    if (localTrailMission) {
      const status = specialStatus(localTrailMission, pokemonSave, progression);
      if (localMew) world.setMewGrove(status !== 'locked' || pokemonSave.active?.target?.speciesId === localMew.speciesId);
      if (status === 'ready' && pokemonSave.claimedLoot?.[`${MAP.id}:${groveLootId}`] && !summonedSpecial) {
        summonedSpecial = specialTarget(localTrailMission, MAP);
        syncWildPokemon();
      }
    }
    refreshStory();
    return progression;
  }
  function refreshStory() {
    const previousCount = story?.count;
    story = deriveFieldStory(progression, learningSave.collected, pokemonSave.roles);
    const next = localStoryObjective();
    const exit = guideExit(next);
    if (REGION.waterfallBridge) {
      world.setWaterfallBridge(!!exit);
      presentation.setWaterfallBridge(!!exit);
    }
    if (REGION.passages?.some(passage => passage.gate && !passage.requiresPrism)) {
      world.setDiscoveryGate(!!exit);
      presentation.setDiscoveryGate(!!exit);
    }
    storyTarget = next?.mapId === MAP.id ? REGION.landmarks[next.target]
      || visiblePokemonTargets().find(target => target.sourceId === next.target)
      || LEARNING_BIRDS_FOR_MAP.find(bird => bird.id === next.target) || REGION.bird : null;
    if (exit) storyTarget = exit;
    syncStoryButton(next, exit);
    refreshPassageSigns();
    if (story.count > previousCount) notify(next ? `미션 완료! 다음은 ${next.goal}` : '하늘 능선까지 탐험했어요!');
  }
  const missionWalkAction = { label:'미션 장소로 가기', action:{type:'STORY_WALK'}, primary:true };
  function syncStoryButton(next = localStoryObjective(), exit = guideExit(next)) {
    storyButton.toggleAttribute('data-walking', !!missionWalk);
    setText(storyHeading, missionWalk ? '자동 이동 · ' + missionWalk.goal.name
      : followingMewMission ? '뮤 특별 미션' : followPrismClue ? '테라파고스 특별 미션'
      : next?.kind === 'local-discovery' ? '이 지역에서 할 일' : '다음 미션');
    setText(storyGoal, missionWalk ? '이동 중지'
      : followingMewMission ? nextMewSeedLandmark()?.name || (summonedSpecial ? '뮤 만나기' : '별씨 오솔길 찾아가기')
      : followPrismClue ? prismGuideTarget()?.name || '프리즘 심층의 비밀'
      : ridgeFinished() ? '바람 종을 울렸어요! · 자유 탐험'
      : bridge?.q.active ? '강가의 다리 고치기' : exit ? exitGoal(exit) : next?.goal ?? '하늘 능선 탐험 완료!');
  }
  function missionWalkGoal() {
    if (bridge?.q.active && !bridge.q.complete) return { ...BRIDGE_SITE, reach:1.4, name:'강가 다리 수리 현장' };
    const next = localStoryObjective();
    const exit = guideExit(next) || REGION.passages?.find(passage => passage.to === next?.mapId &&
      !passage.requiresDiscovery && !passage.requiresPrism);
    if (exit) return { x:exit.x, z:exit.z, reach:0.65, exit:exit.to, name:MAPS[exit.to].title + ' 입구' };
    if (next?.mapId !== MAP.id) return null;
    const landmark = REGION.landmarks[next.target];
    if (landmark) return { x:landmark.x, z:landmark.z, reach:Math.min(1.4, landmark.radius * .7),
      name:next.target === 'riverTracks' ? '젖은 발자국' : landmark.name };
    const pokemon = visiblePokemonTargets().find(target => target.sourceId === next.target);
    if (!pokemon) return null;
    const target = liveTarget(pokemon);
    return { x:target.x, z:target.z, reach:Math.min(2.3, captureRadius(target) * .65), name:target.name, interactionRange:captureRadius(target),
      targetId:pokemon.id };
  }
  function stopMissionWalk(message) {
    if (!missionWalk) return;
    missionWalk = null;
    destination = null;
    presentation.setDestination(null);
    velocity = {x:0,z:0};
    syncStoryButton();
    if (message) notify(message);
  }
  function startMissionWalk(goal = missionWalkGoal()) {
    endCrossingFocus();
    storyOpen = false;
    pause();
    syncHud();
    renderPanel();
    canvas.focus({ preventScroll:true });
    if (!goal) { notify('지금은 걸어서 갈 수 없어요. 지도에서 미션 지역을 확인해요.'); return; }
    const route = planMissionWalk(world, position, goal);
    if (!route) { notify('걸어갈 길을 찾지 못했어요. 미니맵의 길이나 단서를 확인해요.'); return; }
    missionWalk = { goal, route };
    autoWalkNeedsManualStep = true;
    syncStoryButton();
    advanceMissionWalk();
  }
  function advanceMissionWalk() {
    const { goal, route } = missionWalk;
    if (route.length) {
      destination = route.shift();
      presentation.setDestination(destination);
      return;
    }
    if (goal.targetId) {
      const current = missionWalkGoal();
      if (current?.targetId !== goal.targetId || Math.hypot(position.x - current.x, position.z - current.z) > current.interactionRange) {
        stopMissionWalk('포켓몬이 다른 자리로 움직였어요. 미션에서 다시 찾아봐요.');
        return;
      }
    }
    feedbackAt('arrival', position);
    stopMissionWalk(goal.targetId ? `${goal.name} 만나기를 눌러요.` : goal.name + '에 도착했어요. 직접 살펴봐요.');
  }
  function localStoryObjective() {
    if (localExpedition) {
      const mission = DISCOVERY_MISSIONS.find(item => !discoverySave.visitedIds.includes(item.id));
      if (mission) return { mapId:MAP.id, target:mission.id, kind:'local-discovery', icon:'🧭',
        goal:REGION.landmarks[mission.id].name + ' 살펴보기',
        how:'화살표를 따라 발견 장소로 가요. 가까이에서 발견 관찰을 눌러요.' };
    }
    const local = story.cards.find(card => card.mapId === MAP.id);
    if (ridgeFinished()) return null;
    if ((REGION.waterfallBridge && !openWalkingExit()) ||
        (MAP.id === 'cave' && !local.earned) ||
        (MAP.id === 'giant-tree' && !openWalkingExit()) ||
        MAP.id === 'sky-ridge') return local;
    return story.next;
  }
  function openWalkingExit() {
    return REGION.passages?.find(passage => passage.requiresPrism ? prismStep === 'open'
      : passage.requiresDiscovery && discoverySave.visitedIds.includes(passage.requiresDiscovery));
  }
  function guideExit(next) {
    return REGION.waterfallBridge || MAP.id === 'cave' || MAP.id === 'giant-tree' || next?.mapId === 'camp' ? openWalkingExit() : null;
  }
  function ridgeFinished() { return MAP.id === 'sky-ridge' && discoverySave.visitedIds.includes('windChime'); }
  const exitGoal = exit => ({
    cave:'다리를 건너 반딧불 동굴로 가기', camp:'열린 길을 따라 캠프로 가기',
    'giant-tree':'열린 길을 따라 고목으로 가기',
    'sky-ridge':'열린 길을 따라 하늘 능선으로 가기',
  })[exit.to];
  function persistToolJournal(next) {
    const result = saveProgressionJournal(next, storage);
    progressionJournal = result.save;
    if (!result.saved && result.warning && !toolWarningShown) { notify(result.warning); toolWarningShown = true; }
    refreshProgression();
    return result.saved;
  }
  function hasStoredCompletion() {
    const discoveries = loadDiscoveries(storage, MAP.id);
    const saved = loadEncounter();
    const pokemonCaptured = caughtRole(loadPokemonEncounters(storage), MAP.id, 'animal');
    const animal = pokemonCaptured || (MAP.id === 'river-meadow' ? !!saved.save.captured?.[MAP.region.bird.id]?.captured : !!saved.save.captured);
    return hasPersistedMapCompletion(MAP.id, { valid: discoveries.valid && (pokemonCaptured || !saved.warning),
      visitedCount: discoveries.save.visitedIds.length, discoveryTotal: DISCOVERY_MISSIONS.length, animalCaptured: animal });
  }
  function awardMapStamp() {
    if (!mapComplete() || !hasStoredCompletion() || progressionJournal.mapStamps.includes(MAP.id)) return;
    persistToolJournal(addMapStamp(progressionJournal, MAP.id));
    feedbackAt('collection', REGION.bird, { fallbackIfFar: true });
  }
  const missionById = new Map(DISCOVERY_MISSIONS.map((mission) => [mission.id, mission]));
  function nearbyWild() {
    return livePokemonTargets().map(target => ({ ...target, kind:'pokemon',
      distance:Math.hypot(position.x-target.x, position.z-target.z) })).filter(target => target.distance <= captureRadius(target));
  }
  function awaitingCampCompanion() { return MAP.id === 'camp' && !animalCaptured(); }
  function isFinishedWaterfallBridge(target) {
    return !!REGION.waterfallBridge && target?.kind === 'landmark' && target.id === 'steppingStones' &&
      discoverySave.visitedIds.includes('steppingStones');
  }
  function canReviewObservation(target) {
    return target?.kind === 'landmark' && discoverySave.visitedIds.includes(target.id) &&
      !!(missionById.get(target.id)?.observation || missionById.get(target.id)?.trackClue);
  }
  function nearestEncounter() {
    const firstCompanion = awaitingCampCompanion();
    return [
      ...(bridge && !bridge.q.complete ? [BRIDGE_SITE] : []),
      ...passageViews.map(passage => passage.locked ? {...passage, kind:'locked-passage'} : passage),
      ...livePokemonTargets().map((target, index) => ({ ...target, kind: 'pokemon', order: index })),
      ...DISCOVERY_MISSIONS.map((mission, index) => {
        const landmark = REGION.landmarks[mission.id];
        return { kind: 'landmark', id: mission.id, name: landmark.name, x: landmark.x, z: landmark.z, radius: landmark.radius, order: index + 1 };
      }),
    ].map((item) => ({ ...item, distance: Math.hypot(position.x - item.x, position.z - item.z) }))
      .filter(item => item.distance <= (item.kind === 'pokemon' ? captureRadius(item) : item.radius))
      .sort((a, b) => Number(firstCompanion && b.role === 'animal') - Number(firstCompanion && a.role === 'animal') ||
        Number(a.kind === 'pokemon') - Number(b.kind === 'pokemon') || a.distance - b.distance || a.order - b.order)[0] || null;
  }
  function targetDirection(id) {
    const pokemon = visiblePokemonTargets().find(item => item.id === id || item.sourceId === id)
      || pokemonTargets.find(item => item.id === id || item.sourceId === id);
    const target = REGION.landmarks[id] || (pokemon ? liveTarget(pokemon) : null)
      || LEARNING_BIRDS_FOR_MAP.find(bird => bird.id === id) || (REGION.bird.id === id ? REGION.bird : null);
    if (!target) return { distance: Infinity, direction: '찾을 수 없어요' };
    return directionTo(target);
  }
  const screenDirections = ['화면 위','화면 오른쪽 위','화면 오른쪽','화면 오른쪽 아래',
    '화면 아래','화면 왼쪽 아래','화면 왼쪽','화면 왼쪽 위'];
  const directionArrows = ['↑','↗','→','↘','↓','↙','←','↖'];
  function directionTo(target) {
    const dx = target.x - position.x, dz = target.z - position.z;
    const distance = Math.hypot(dx, dz);
    if (distance < .05) return { distance, direction: '여기에 있어요', arrow:'◎' };
    const screenRight = dx * camera.basis.right.x + dz * camera.basis.right.z;
    const screenUp = dx * camera.basis.forward.x + dz * camera.basis.forward.z;
    const index = (Math.round(Math.atan2(screenRight, screenUp) / (Math.PI / 4)) + 8) % 8;
    return { distance, direction: screenDirections[index], arrow: directionArrows[index] };
  }
  const pokemonForSource = sourceId => visiblePokemonTargets().find(target => target.sourceId === sourceId)
    || pokemonTargets.find(target => target.sourceId === sourceId);
  const collectedBirdCount = () => Object.keys(pokemonSave.caught).length;
  const collectedLocalBirdCount = () => Math.max(
    LEARNING_BIRDS_FOR_MAP.filter(bird => learningSave.collected[bird.id]?.observedCount > 0).length,
    ['bird1', 'bird2'].filter(role => caughtRole(pokemonSave, MAP.id, role)).length);
  function nextAdventureTarget() {
    return [
      ...DISCOVERY_MISSIONS.filter(mission => !discoverySave.visitedIds.includes(mission.id)).map(mission => ({ ...REGION.landmarks[mission.id], kind: 'landmark' })),
      ...livePokemonTargets().map(target => ({ ...target, kind: 'pokemon' })),
    ].map(target => ({ ...target, distance: Math.hypot(position.x - target.x, position.z - target.z) }))
      .sort((a, b) => a.distance - b.distance || (a.order || 0) - (b.order || 0))[0] || null;
  }
  function nextMewSeedLandmark() {
    if (!localMew) return null;
    const id = MEW_SEED_IDS.find(seed => !discoverySave.visitedIds.includes(seed));
    return REGION.landmarks[id] || null;
  }
  function prismGuideTarget() {
    if (localPrism) return summonedSpecial
      ? {...liveTarget(summonedSpecial), name:'테라파고스 만나기'}
      : {...REGION.specialRoute.destination, name:REGION.specialRoute.title};
    const exit = MAP.id === 'echo-canyon' && prismStep === 'open' ? 'prism-depths'
      : MAP.id === 'cave' && prismStep === 'open' ? 'echo-canyon' : null;
    if (exit) {
      const passage = REGION.passages.find(item => item.to === exit);
      return {...passage, exit, reach:.65, name:MAPS[exit].title + ' 입구'};
    }
    const clue = MAP.id === 'cave' && prismStep === 'cave' ? REGION.landmarks.echoCrystal
      : MAP.id === 'echo-canyon' && prismStep === 'canyon'
        ? REGION.landmarks[PRISM_CANYON_IDS.find(id => !discoverySave.visitedIds.includes(id))] : null;
    return clue && {...clue, reach:Math.min(1.4, clue.radius * .7)};
  }
  function specialMissionView(speciesId) {
    const mission = SPECIAL_ENCOUNTERS.find(item => item.speciesId === speciesId);
    const statusText = { caught:'도감에 등록했어요', locked:'지역 도장 필요', team:'배틀 동료 필요',
      cooldown:'다시 만날 시간 보기', ready:'만날 수 있어요' };
    if (!mission) return {
      title:'특별 미션', layout:'mission-list', body:'발견을 기록해 특별한 포켓몬을 만나러 가요.',
      cards:SPECIAL_ENCOUNTERS.map(item => {
        const status = specialStatus(item, pokemonSave, progression);
        const lockedRoute = status !== 'caught' && !canEnterMap(item.mapId, storage);
        return {
          image:pokemonDexEntry(item.speciesId).portrait, title:item.name, detail:MAPS[item.mapId].title,
          status:lockedRoute ? (prismStep === 'cave' ? '동굴 벽의 빛 단서 필요' : '협곡 빛 단서 필요') : item.speciesId === '151' && status === 'locked'
            ? `별씨 ${mewSeeds(progression)}/${MEW_SEED_IDS.length}` : statusText[status], statusKind:status,
          tint:item.speciesId === '1024' ? '#eef0fa' : '#f8eee9',
          action:{type:'SPECIAL_MISSION_SELECT', id:item.speciesId},
        };
      }),
    };
    const status = specialStatus(mission, pokemonSave, progression);
    const isMew = mission.speciesId === '151';
    const mewMap = isMew && progression.maps.find(map => map.id === mission.mapId);
    const unvisited = isMew && MEW_SEED_IDS.find(id => !mewMap?.visitedIds?.includes(id));
    const seedLabel = isMew ? `별씨 ${mewSeeds(progression)}/${MEW_SEED_IDS.length} · ` : '';
    const mapTitle = MAPS[mission.mapId].title;
    const balls = mission.speciesId === '1024' ? '하이퍼볼 또는 동굴볼' : '하이퍼볼';
    const directions = {
      locked:isMew ? `${seedLabel}아직 숲길이 닫혀 있어요. 다음 별씨는 ${MAPS[mission.mapId].region.landmarks[unvisited]?.name || '고목'}에서 찾아요.`
        : '발견 장소 3곳을 기록하고 대표 포켓몬 1마리를 잡아 지역 도장을 받아요.',
      team:'야생 포켓몬 한 마리를 잡아 배틀 동료를 준비해요.',
      cooldown:specialRematchText(mission),
      caught:`${mission.name} 포획을 마쳤어요. 도감에서 볼 수 있어요.`,
      ready: MAP.id === mission.mapId ? `${seedLabel}${REGION.specialRoute.trailName}을 따라 ${REGION.specialRoute.title}로 가요.`
        : `${mapTitle}에서 ${mission.name}을 만날 수 있어요.`,
    };
    const back = {label:'목록', action:{type:'SPECIAL_MISSION_BACK'}};
    const destination = isMew || MAP.id === mission.mapId ? mission.mapId : prismStep === 'cave' ? 'cave' : 'echo-canyon';
    const lockedRoute = !isMew && status === 'locked';
    const action = ['caught','cooldown'].includes(status) ? null : destination !== MAP.id
      ? {label:MAPS[destination].title + ' 이동', action:{type:'SPECIAL_MISSION_TRAVEL', mapId:destination}, primary:true}
      : !isMew && MAP.id !== mission.mapId && prismGuideTarget() ? {
        label:prismGuideTarget().name + ' 찾아가기', action:{type:'PRISM_CLUE_GUIDE'}, primary:true,
      }
      : isMew && status === 'locked' && nextMewSeedLandmark() ? {
        label:nextMewSeedLandmark().name + ' 찾아가기', action:{type:'SPECIAL_MISSION_CLUE_WALK'}, primary:true,
      }
      : status === 'ready' ? {label:isMew ? '별씨 오솔길 따라가기' : '빛의 성소 찾아가기', action:{type:'SPECIAL_MISSION_SUMMON'}, primary:true}
        : {label:'탐험 계속하기', action:{type:'CLOSE'}, primary:true};
    const captureGuide = '배틀에서 이긴 뒤 볼을 골라 던져요.';
    const stock = ballStock(pokemonSave);
    const supply = status === 'ready' && MAP.id === mission.mapId
      ? `\n하이퍼볼 ${stock.하이퍼볼 || 0}개${isMew ? '' : ` · 동굴볼 ${stock.동굴볼 || 0}개`} 보유. ` +
        (stock.하이퍼볼 || !isMew && stock.동굴볼 ? '승리 후 던져요.' : '상점에서 알맞은 볼을 준비해요.') : '';
    return { layout:'mission-detail', title:mission.title, kicker:`${mission.name} · ${mapTitle}`, image:pokemonDexEntry(mission.speciesId).portrait,
      body:!isMew && (lockedRoute || (status === 'ready' && MAP.id !== mission.mapId)) ? prismHint : directions[status] + supply,
      guide:mission.hint + '\n\n' + `준비할 볼 · ${balls}\n${captureGuide} 볼을 던져도 놓칠 수 있어요.`,
      actions:[...(action ? [action] : []), ...( (isMew ? followingMewMission : followPrismClue)
        ? [{label:'메인 미션으로', action:{type:'SPECIAL_MISSION_STOP_GUIDE'}}] : []), back] };
  }
  function pokemonPanelView() {
    if (!pokemonPanel) return null;
    if (pokemonPanel.kind === 'special-mission') return specialMissionView(pokemonPanel.id);
    if (pokemonPanel.kind === 'evolution') return evolutionExamView(pokemonSave, pokemonPanel.evolutionTargetId);
    if (pokemonPanel.kind === 'mega') {
      const { id, megaId, message } = pokemonPanel;
      const form = megaForm(id, megaId);
      const active = activeMega(pokemonSave);
      const alreadyActive = active?.partnerId === id && active.formId === megaId;
      const energy = megaEnergy(pokemonSave);
      const endTime = alreadyActive ? new Date(active.expiresAt).toLocaleTimeString('ko-KR', { hour:'2-digit', minute:'2-digit' }) : '';
      const status = alreadyActive ? `${endTime}까지 변신 중. 배틀에서 동료로 골라요.`
        : active ? `${active.name}의 변신이 풀리고 이 모습으로 바뀌어요.`
        : `${MEGA_DURATION_MS / 60_000}분 동안 변신해요. 한 번에 한 마리만 변신할 수 있어요.`;
      return { title: form?.name || '메가진화', icon: '✨', kicker: `메가 에너지 ${energy}개`,
        dexTypes: form?.types ?? pokemonDexEntry(id)?.types,
        body: [status, '체력 +1 · 강공격 +1',
          energy < MEGA_COST && !alreadyActive ? '배틀에서 이기거나 탐험 상점에서 에너지를 모아요.' : '', message].filter(Boolean).join('\n'),
        actions: [
          { label:alreadyActive ? '메가진화 중' : `메가진화하기 · 에너지 ${MEGA_COST}개`,
            action:{ type:'MEGA_ACTIVATE', id, formId:megaId }, primary:true, disabled:alreadyActive || energy < MEGA_COST || !form },
          { label:'포켓몬 정보로', action:{ type:'MEGA_BACK' } },
        ] };
    }
    if (pokemonPanel.kind === 'shop') {
      const view = pokemonShopPanel(pokemonSave);
      view.actions = [{label:'문제 풀고 4포인트 받기', action:{type:'SUPPLY_START'}}, ...(view.actions || [])];
      if (pokemonPanel.message) view.body = pokemonPanel.message + '\n' + view.body;
      return view;
    }
    if (pokemonPanel.kind === 'supply') {
      const question = getBirdQuestion(pokemonPanel.id);
      if (pokemonPanel.feedback) return { quizFeedback:true, title:'상점 포인트 문제',
        questionId:question.id, body:questionRetry(question) ? questionHint(question) : questionExplanation(question),
        actions:[questionRetry(question) ? {label:'새 문제', primary:true, action:{type:'SUPPLY_RETRY',id:question.id}}
          : {label:'상점으로', primary:true, action:{type:'SUPPLY_BACK'}}] };
      return {question:true, title:'상점 포인트 문제',
        kicker:pokemonPanel.isRetry ? '새 문제 · 마지막 기회' : '맞히면 4포인트를 받아요', questionId:question.id, body:question.prompt,
        actions:pokemonPanel.choices.map(id => ({label:question.choices.find(c => c.id === id).text,
          action:{type:'SUPPLY_ANSWER', id:question.id, choice:id}}))};
    }
    if (pokemonPanel.kind === 'care') return careView(pokemonSave, pokemonDexEntry(pokemonPanel.id));
    if (pokemonPanel.kind === 'reset-confirm') return {
      title: '포켓몬 도감을 초기화할까요?', icon: '📖', kicker: '한 번 더 확인해 주세요',
      body: `잡은 ${collectedBirdCount()}종과 만난 기록, 진행 중인 만남이 지워져요. 볼 보급, 지역 도장과 다른 탐험 기록은 그대로 남아요.`,
      actions: [{ label: '도감 기록 지우기', action: { type: 'POKEMON_DEX_RESET_CONFIRM' } },
        { label: '돌아가기', action: { type: 'POKEMON_DEX_RESET_CANCEL' }, primary: true }],
    };
    if (pokemonPanel.kind === 'dex') {
      const query = (pokemonPanel.query || '').trim().toLocaleLowerCase('ko');
      const lookup = query.replace(/^(?:#|no\.?)\s*/i, '');
      const entries = POKEMON_DEX_ENTRIES.filter(entry =>
        (pokemonPanel.tab !== 'caught' || pokemonSave.caught[entry.id]) &&
        (!query || `${entry.name} ${entry.number} ${String(entry.number).padStart(4, '0')} ${entry.types.join(' ')}`.toLocaleLowerCase('ko').includes(lookup)));
      const pageCount = Math.max(1, Math.ceil(entries.length / DEX_PAGE_SIZE));
      const page = Math.min(pokemonPanel.page || 0, pageCount - 1);
      return {
      layout: 'dex-grid', title: '숲 탐험 도감', icon: '📖', kicker: `${collectedBirdCount()} / ${POKEMON_CATALOG.length}종 포획`,
      body: `${partnerProgress(pokemonSave) ? partnerProgress(pokemonSave) + "\n" : ""}${pokemonPanel.tab === 'caught' ? '잡은 포켓몬' : '전국 도감'} ${entries.length}종 · ${page + 1} / ${pageCount}쪽${entries.length ? '' : '\n검색 결과가 없어요.'}`,
      restoreScrollTop: pokemonPanel.scrollTop,
      search: { value: pokemonPanel.query || '', placeholder: '이름 · 번호 · 타입 검색', actionType: 'POKEMON_DEX_SEARCH' },
      tabs: [{ label: '잡은 포켓몬', selected: pokemonPanel.tab === 'caught', action: { type: 'POKEMON_DEX_TAB', tab: 'caught' } },
        { label: '전체 도감', selected: pokemonPanel.tab === 'all', action: { type: 'POKEMON_DEX_TAB', tab: 'all' } }],
      cards: entries.slice(page * DEX_PAGE_SIZE, (page + 1) * DEX_PAGE_SIZE).map(entry => {
        const caught = pokemonSave.caught[entry.id], seen = !!pokemonSave.seen[entry.id];
        return { image: entry.portrait, number: entry.number, title: entry.name,
          detail: entry.types.join(' · ') + (ownsCarePet(pokemonSave, entry.id) ? ' · ' + mealStatus(pokemonSave, entry.id).label : ''), status: caught ? (caught.count ? `포획 ${caught.count}회` : '진화로 등록') : seen ? '만난 기록' : '미발견',
          statusKind: caught ? 'caught' : seen ? 'seen' : 'unknown',
          silhouette: !caught && !seen, tint: caught ? '#e4efdf' : '#f0eee5', action: { type: 'POKEMON_DEX_SELECT', id: entry.id } };
      }), actions: [
        ...evolutionExamActions(pokemonSave),
        ...(page > 0 ? [{ label: '이전 목록', action: { type: 'POKEMON_DEX_PAGE', page: page - 1 } }] : []),
        ...(page < pageCount - 1 ? [{ label: '다음 목록', action: { type: 'POKEMON_DEX_PAGE', page: page + 1 }, primary: true }] : []),
        { label: '도감 초기화', action: { type: 'POKEMON_DEX_RESET' } }, { label: '닫기', action: { type: 'CLOSE' } }],
    }; }
    if (pokemonPanel.kind === 'detail') {
      const entry = pokemonDexEntry(pokemonPanel.id), caught = pokemonSave.caught[entry.id];
      const notes = dexFieldNotes(entry);
      const rarity = { mythical: '환상의 포켓몬', legendary: '전설의 포켓몬', 'very-rare': '매우 드묾', rare: '드묾', uncommon: '가끔 만남', common: '자주 만남' }[entry.rarity] || '만남 기록';
      return { layout: 'dex-detail', title: entry.name, image: entry.portrait, icon: '📖',
        kicker: `No.${String(entry.number).padStart(4, '0')} · ${rarity}`,
        body: `${caught && !caught.count && caught.evolvedAt ? '진화로 도감에 등록했어요' : caught ? `포획 ${caught.count}회 · 처음 잡은 곳 ${MAPS[caught.firstMapId]?.title || '이전 탐험'} · ${caught.firstBall || '이전 볼'}` : pokemonSave.seen[entry.id] ? '만났어요 · 아직 포획하지 않았어요' : '아직 만나지 못했어요'}\n${notes.sizeLabel} · 기본 능력치 합계 ${entry.baseStatTotal}`,
        tabs: ownsCarePet(pokemonSave, entry.id) ? [
          {label:'돌봄 열기', action:{type:'CARE_OPEN',id:entry.id}},
          ...petPlayControls(entry.id),
        ] : [],
        dexTypes: entry.types,
        evolutionPaths: pokemonDexEvolutionCards(entry),
        dexNotes: notes,
        dexStats: entry.baseStats,
        growth: evolutionReadiness(pokemonSave, entry.id),
        actions: [...evolutionExamActions(pokemonSave, entry.id),
          ...megaForms(pokemonSave, entry.id).map(([name, index]) => ({ label: name + ' · 메가진화',
            action: { type: 'MEGA_OPEN', index } })),
          { label: '도감으로', action: { type: 'POKEMON_DEX_BACK' }, primary: true },
          { label: '닫기', action: { type: 'CLOSE' } }] };
    }
    const active = arena.displayed(pokemonSave.active);
    if (!active) return null;
    const entry = pokemonDexEntry(active.target.speciesId);
    if (pokemonPanel.kind === 'battle-partner') {
      const partners = ownedBattlePartners(pokemonSave);
      const selected = partners.find(partner => partner.id === pokemonPanel.partnerId);
      const exitAction = active.battleFirst && !active.target.special
        ? { label:'도전 그만두기', action:{type:'POKEMON_BATTLE_FINISH'} } : active.target.special
          ? { label:'나중에 이어하기', action:{type:'CLOSE'} }
          : { label:'문제로 도전하기', action:{type:'POKEMON_BATTLE_CANCEL'} };
      return { title:'누구와 함께 도전할까요?', icon:'⚔️', kicker:`${entry.name} 배틀`,
        body: !partners.length ? '함께 배틀할 포켓몬이 아직 없어요. 먼저 동료를 만나 보세요.'
          : selected ? (selected.mega?.name ?? selected.name) + ' 선택됨. 준비됐으면 배틀 시작을 눌러요.'
          : '함께할 포켓몬을 고른 다음 배틀 시작을 눌러요.',
        cards:partners.map(partner => ({image:partner.portrait, title:partner.mega?.name ?? partner.name,
          detail:(partner.mega?.types ?? partner.types).join(' · '), selected:partner.id === selected?.id,
          action:{type:'SELECT_BATTLE_PARTNER',id:partner.id}})),
        actions:[{label:'배틀 시작',disabled:!selected,primary:true,action:{type:'POKEMON_BATTLE_PARTNER',id:selected?.id}},exitAction] };
    }
    if (['battle', 'won', 'lost', 'retreated'].includes(active.status)) {
      const view = pokemonBattleView({ ...pokemonSave, active });
      if (active.battleFirst && active.status === 'won') {
        const stock = ballStock(pokemonSave);
        const balls = BALL_TYPES.filter(ball => stock[ball] > 0 && ballEligibility(active, ball).eligible);
        return { ...view, layout:'battle-arena', kicker: MAP.title,
          body: balls.length ? view.body : '사용할 수 있는 볼이 없어요. 상점에서 준비해요.',
          actions: [...balls.map(ball => ({ label:ball + ' ×' + stock[ball],
            detail: '포획률 ' + Math.round(100 * battleCatchChance(active, ball)) + '%',
            action:{type:'POKEMON_BATTLE_FINISH', ball} })),
            { label: '포획하지 않고 나가기', action:{type:'POKEMON_BATTLE_FINISH'} }] };
      }
      return { ...view, layout:'battle-arena', title: active.status === 'battle'
        ? (active.target.special ? '특별 포켓몬 대결' : '야생 포켓몬 대결') : view.title,
        kicker: MAP.title + ' · ' + Math.min(active.battle.turn, BATTLE_TURN_LIMIT) + ' / ' + BATTLE_TURN_LIMIT + '턴',
        actions: active.status === 'won' ? [{ label: active.ball + '로 포획 · ' + Math.round(100 * battleCatchChance(active)) + '%', action: { type: 'POKEMON_BATTLE_FINISH' }, primary: true }]
          : active.status === 'lost' || active.status === 'retreated' ? [{ label: '탐험 계속하기', action: { type: 'POKEMON_BATTLE_FINISH' }, primary: true }]
            : [...view.actions.map(item => ({ label:item.label, detail:item.detail, disabled:!!item.disabled,
              action:item.action === 'retreat' ? {type:'POKEMON_BATTLE_RETREAT'} : {type:'POKEMON_BATTLE_TURN', move:item.action, turn:active.battle.turn, targetId:active.target.id} })),
              {label:'나중에 이어하기',action:{type:'CLOSE'}}] };
    }
    const question = getBirdQuestion(active.questionIds[0]);
    if (!question) return { title: '문제를 열 수 없어요', actions: [{ label:'닫기', action:{type:'CLOSE'} }] };
    if (active.status === 'quiz-feedback' || active.lastCorrect === false) {
      return { quizFeedback:true, layout:'pokemon-question', title:entry.name + ' 포획 도전', kicker:'함께 생각해요',
        questionId:question.id, body:questionRetry(question) ? questionHint(question) : questionExplanation(question), actions:[{ label:questionRetry(question) ? '새 문제' : '탐험 계속하기',
          action:{type:'POKEMON_QUESTION_RETRY',questionId:question.id}, primary:true }] };
    }
    return { question:true, layout:'pokemon-question', title:entry.name + ' 포획 도전',
      kicker:active.originalQuestionId ? '새 문제 · 마지막 기회' : active.ball + ' · 맞히면 포획!',
      questionId:question.id, body:question.prompt,
      actions: [...active.choiceOrder[active.index].map(id => ({ label: question.choices.find(choice => choice.id === id)?.text || id,
        action: { type: 'POKEMON_ANSWER', questionId:question.id, choiceId: id } })),
        ...(!active.originalQuestionId && ownedBattlePartners(pokemonSave).length ? [{ label: '내 포켓몬과 함께 배틀', action: { type: 'POKEMON_BATTLE_START' } }] : [])],
    };
  }
  function learningPanelView() {
    if (!learningPanel) return null;
    const session = learningSave.activeSession;
    if (learningPanel.kind === 'collection') {
      const tab = learningPanel.tab || codexTab;
      const tabs = [{ label: '새', selected: tab === 'birds', action: { type: 'CODEX_TAB', tab: 'birds' } },
        { label: '동물', selected: tab === 'animals', action: { type: 'CODEX_TAB', tab: 'animals' } }];
      const cards = tab === 'birds' ? LEARNING_BIRDS.map(bird => {
        const record = learningSave.collected[bird.id], seen = !!record?.observedCount, photo = progression.photoIds.includes(bird.id);
        const status = [seen ? `관찰 ${record.observedCount}회` : photo ? '사진 기록 · 학습 전' : `미관찰 · ${MAPS[bird.mapId].title}`, photo ? '게임 사진 기록' : null].filter(Boolean).join(' · ');
        return { icon: bird.icon, title: bird.name, detail: status,
          silhouette: !seen && !photo, tint: `#${bird.color.toString(16).padStart(6, '0')}33`, action: { type: 'CODEX_BIRD_SELECT', id: bird.id } };
      }) : Object.values(MAPS).map(map => {
        const item = progression.maps.find(entry => entry.id === map.id);
        return { icon: map.animal.icon, title: map.animal.name, detail: `${map.title} · ${item.animalCaptured ? '관찰 기록 있음' : '아직 미관찰'}`,
          tint: MAP_ART[map.id][1], action: { type: 'CODEX_ANIMAL_SELECT', mapId: map.id } };
      });
      const animalCount = progression.maps.filter(item => item.animalCaptured).length;
      return { title: tab === 'birds' ? '새 도감' : '동물 도감', icon: '📖', tabs, cards,
        kicker: tab === 'birds' ? `${collectedBirdCount()} / ${LEARNING_BIRDS.length}종 관찰 · 게임 사진 ${progression.photoIds.length}종` : `${animalCount} / ${progression.maps.length}종 관찰 기록`,
        body: tab === 'birds' ? `난이도: ${learningSave.difficulty === 'easy' ? '7세 준비' : '초1 도전'} · 배운 내용은 언제든 다시 풀어볼 수 있어요.` : '각 지역의 대표 동물 기록과 진행 중인 관찰 문제를 살펴봐요.',
        actions: [...(session ? [{ label: `${LEARNING_BIRD_BY_ID.get(session.birdId).name} 문제 이어하기`, action: { type: 'LEARN_RESUME', sessionId: session.id, primary: true } }] : []),
          { label: '닫기', action: { type: 'CLOSE' } }] };
    }
    if (learningPanel.kind === 'bird-detail') {
      const bird = LEARNING_BIRD_BY_ID.get(learningPanel.birdId), record = learningSave.collected[bird.id];
      const photo = progression.photoIds.includes(bird.id), localBird = LEARNING_BIRDS_FOR_MAP.find(item => item.id === bird.id);
      const nearby = localBird && Math.hypot(position.x - localBird.x, position.z - localBird.z) <= localBird.radius;
      const actions = session?.birdId === bird.id ? [{ label: '진행 중인 문제 이어하기', action: { type: 'LEARN_RESUME', sessionId: session.id }, primary: true }]
        : record?.observedCount ? [{ label: '도감 복습', action: { type: 'LEARN_SPECIES', id: bird.id, review: true }, primary: true }]
          : nearby ? [{ label: '관찰 문제 시작', action: { type: 'CODEX_BIRD_START', id: bird.id }, primary: true }]
            : [{ label: '사는 지도에서 찾기', action: { type: 'CODEX_BIRD_FIND', id: bird.id }, primary: true }];
      return { title: bird.name, icon: bird.icon, kicker: `${MAPS[bird.mapId].title} · ${record?.observedCount ? `관찰 ${record.observedCount}회` : '아직 관찰 전'}`,
        body: `${bird.description}\n\n${photo ? '게임 사진 기록이 있어요. 종 이름만 저장돼요.' : '게임 사진 기록은 아직 없어요.'}`,
        tabs: [{ label: '새', selected: true, action: { type: 'CODEX_TAB', tab: 'birds' } }, { label: '동물', action: { type: 'CODEX_TAB', tab: 'animals' } }],
        actions: [...actions, { label: '새 목록', action: { type: 'CODEX_BACK' } }] };
    }
    if (learningPanel.kind === 'animal-detail') {
      const map = MAPS[learningPanel.mapId], item = progression.maps.find(entry => entry.id === map.id);
      const local = map.id === MAP.id, activeQuiz = local ? state.save.activeQuiz : (map.id === 'river-meadow' ? loadExploreSave(storage).save.activeQuiz : loadMapSave(storage, map).save.activeQuiz);
      const nearby = local && isNear();
      const actions = activeQuiz && local ? [{ label: '진행 중인 문제 이어하기', action: { type: 'CODEX_ANIMAL_RESUME' }, primary: true }]
        : !item.animalCaptured && nearby ? [{ label: '동물 관찰하기', action: { type: 'CODEX_ANIMAL_OBSERVE' }, primary: true }]
          : [{ label: local ? '동물에게 다가가기' : '이 동물의 지도 열기', action: { type: 'SELECT_MAP', mapId: map.id }, primary: true }];
      return { title: map.animal.name, icon: map.animal.icon, kicker: `${map.title} · ${item.animalCaptured ? '관찰 기록 완료' : '아직 관찰 전'}`,
        body: `${map.animal.description}\n\n${item.animalCaptured ? `최고 점수 ${local ? state.save.bestScore : (map.id === 'river-meadow' ? loadExploreSave(storage).save.bestScore : loadMapSave(storage, map).save.bestScore)} / 3` : '가까이 다가가 관찰 문제를 풀면 기록돼요.'}`,
        tabs: [{ label: '새', action: { type: 'CODEX_TAB', tab: 'birds' } }, { label: '동물', selected: true, action: { type: 'CODEX_TAB', tab: 'animals' } }],
        actions: [...actions, { label: '동물 목록', action: { type: 'CODEX_BACK' } }] };
    }
    if (learningPanel.kind === 'intro') {
      const bird = LEARNING_BIRD_BY_ID.get(learningPanel.birdId);
      return { title: bird.name, body: learningPanel.review ? '세 문제를 다시 풀어 볼까요?' : '세 문제를 풀고 새를 도감에 담아요!',
        icon: bird.icon, kicker: learningPanel.review ? '도감 복습' : '새 관찰', actions: [
          { label: learningPanel.review ? '복습 시작' : '학습 문제 풀기', action: { type: 'LEARN_START', birdId: bird.id, review: learningPanel.review }, primary: true },
          { label: '나중에', action: { type: 'CLOSE' } },
        ] };
    }
    if (learningPanel.kind === 'session-blocked' && session) {
      const bird = LEARNING_BIRD_BY_ID.get(session.birdId);
      return { title: '이어 할 문제가 있어요', body: `${bird.name} 문제 ${session.index + 1} / 3을 풀고 있어요. ${MAPS[session.mapId].title}에서 시작한 기록이에요. 이 기록을 이어서 풀거나 나중에 계속할 수 있어요.`,
        icon: bird.icon, kicker: '진행 중인 문제는 그대로 저장돼요', actions: [
          { label: `${bird.name} 문제 이어하기`, action: { type: 'LEARN_RESUME', sessionId: session.id }, primary: true },
          { label: '나중에', action: { type: 'CLOSE' } },
        ] };
    }
    if (learningPanel.kind === 'session' && session) {
      const bird = LEARNING_BIRD_BY_ID.get(session.birdId);
      const { questionId, choiceOrder } = birdRound(session);
      if (session.status === 'complete') {
        const firstCorrect = session.firstTry.filter(Boolean).length;
        const completion = session.missedCount ? '다음 탐험에서 새 문제로 도전할 수 있어요.'
          : session.review ? '복습 기록을 남겼어요.' : '도감에 관찰 기록을 추가했어요.';
        return { title: `${bird.name} 관찰 문제 완료`, body: `${completion}\n첫 답에서 맞힌 문제 ${firstCorrect}개`,
          icon: '📗', kicker: '점수나 등급은 매기지 않아요', actions: [
            { label: '도감 보기', action: { type: 'LEARN_DONE', sessionId: session.id, questionId, index: session.index } },
          ] };
      }
      const question = getBirdQuestion(questionId);
      const isObservation = question.subject === '관찰';
      if (session.status === 'feedback') {
        const selected = question.choices.find(choice => choice.id === session.lastChoiceId);
        const correct = question.answerId === session.lastChoiceId;
        const canRetry = !correct && !session.retryRound && questionRetry(question);
        return { quizFeedback:true, title: correct ? '잘 풀었어요!' : '함께 생각해요', questionId:question.id, body: canRetry ? questionHint(question) : questionExplanation(question),
          icon: correct ? '✨' : '🌱', kicker: `${bird.name} · ${session.index + 1} / 3`, companionContext: { activity: 'jungle', question: question.prompt,
            choices: choiceOrder.map(id => question.choices.find(choice => choice.id === id).text), selected: selected?.text || '' }, actions: [
            { label: canRetry ? '새 문제' : session.index === 2 ? '마치기' : '다음 문제',
              action: { type: canRetry ? 'LEARN_RETRY' : 'LEARN_CONTINUE', sessionId: session.id, questionId, index: session.index }, primary: true },
          ] };
      }
      return { question: true, questionId:question.id, title: isObservation ? `${bird.name} 관찰` : `${question.subject === '수학' ? '산수' : question.subject} 도전`, body: `${question.prompt}${session.hintShown ? `\n\n힌트: ${question.hint}` : ''}`,
        icon: bird.icon, kicker: session.retryRound ? '새 문제 · 마지막 기회'
          : `${session.difficulty === 'easy' ? '7세 준비' : '초1 도전'} · ${isObservation ? '새 관찰' : question.subject} · ${session.index + 1} / 3 · ${MAPS[session.mapId].title}`,
        companionContext: { activity: 'jungle', question: question.prompt, choices: choiceOrder.map(id => question.choices.find(choice => choice.id === id).text), selected: '' }, actions: [
          ...choiceOrder.map(id => ({ label: question.choices.find(choice => choice.id === id).text,
            action: { type: 'LEARN_ANSWER', sessionId: session.id, questionId, index: session.index, choiceId: id } })),
          ...(question.hint && !session.hintShown ? [{ label: '힌트 보기', action: { type: 'LEARN_HINT', sessionId: session.id, questionId, index: session.index } }] : []),
        ] };
    }
    return null;
  }
  function activePanelView() {
    if (bridge?.q.mode) return bridge.view();
    if (storyOpen) {
      const next = localStoryObjective();
      const kicker = next?.kind === 'local-discovery'
        ? `발견 기록 · ${MAP.title} · ${discoverySave.visitedIds.length}/${DISCOVERY_MISSIONS.length}`
        : `메인 미션 · ${MAP.title} · ${story.count}/${story.cards.length}`;
      if (ridgeFinished()) return { icon:'🔔', title:'바람 종을 울렸어요!', kicker:'하늘 능선 도착',
        body:'딸랑! 동료와 함께 하늘 능선에 도착했어요. 지도에서 자유롭게 탐험하거나 메뉴에서 특별 미션을 찾아봐요.',
        actions:[{label:'자유 탐험 계속하기', action:{type:'CLOSE'},primary:true}] };
      const exit = guideExit(next);
      if (exit) return { icon: '🧭', title: exitGoal(exit), kicker,
        body: ({ cave:'다리 끝에 초록빛이 보여요. 판자 위를 걸어서 동굴 입구까지 가요.',
          camp:'미션의 화살표를 따라 캠프 관문까지 걸어가요.',
          'giant-tree':'반딧불이 고목으로 가는 길을 비춰 줘요. 미니맵의 금색 고리까지 직접 걸어가요.',
          'sky-ridge':'바람 리본을 따라가요. 미니맵의 금색 고리까지 걸으면 하늘 능선에 도착해요.' })[exit.to],
        actions: [missionWalkAction, { label: '직접 걸어가기', action: { type: 'CLOSE' } }] };
      if (!next) return { icon: '🏁', title: '하늘 능선 탐험 완료!', kicker,
        body: story.cards.at(-1).report,
        actions: [{ label: '자유 탐험 계속하기', action: { type: 'CLOSE' }, primary: true }] };
      const cameraLocked = next.kind === 'photo' && !progression.cameraOwned;
      const destinationMap = cameraLocked ? 'camp' : next.mapId;
      const local = next.mapId === MAP.id;
      const canWalk = !!missionWalkGoal();
      const canFrameBird = local && next.kind === 'photo' && !cameraLocked
        && visiblePokemonTargets().some(target => target.sourceId === next.target)
        && targetDirection(next.target).distance <= MAX_PHOTO_DISTANCE;
      return { icon: next.icon, title: next.goal, kicker,
        body: cameraLocked ? '먼저 캠프의 동료를 만나면 카메라가 열려요.'
          : MAP.id === 'river-meadow' && next.target === 'riverTracks' ? '화살표를 따라 젖은 발자국을 살펴봐요.'
          : MAP.id === 'camp' && local ? '화살표가 가리키는 쪽에서 캠프의 동료를 찾아요.'
          : !canWalk && !local ? `${MAPS[destinationMap].title}에서 이어서 탐험해요. ${next.how}` : next.how,
        actions: [...(canWalk ? [missionWalkAction] : []), ...(destinationMap !== MAP.id
          ? [{ label: `${MAPS[destinationMap].title} 가기`, action: { type: 'SELECT_MAP', mapId: destinationMap }, primary: !canWalk }]
          : [{ label: canFrameBird ? '카메라 맞추기' : '탐험 계속하기', action: { type: canFrameBird ? 'STORY_CAMERA' : 'CLOSE' } }])] };
    }
    if (mapPanel) {
      const current = progression.maps.find(item => item.current);
      const recommended = progression.maps.find(item => item.id === progression.recommendedMapId);
      const missing = DISCOVERY_MISSIONS.filter(mission => !current.visitedIds.includes(mission.id))
        .map(mission => REGION.landmarks[mission.id].name);
      const remaining = [
        ...(missing.length ? [`발견 기록 ${missing.join(' · ')}`] : []),
        ...(!current.animalCaptured ? [`${pokemonForSource(REGION.bird.id)?.name || '대표 포켓몬'} 잡기`] : []),
      ];
      const connected = new Set((REGION.passages ?? []).map(passage => passage.to));
      const relevance = item => item.current ? 2 : Number(connected.has(item.id));
      const cards = [...progression.maps].sort((a,b) => relevance(b) - relevance(a)).map(item => {
        const map = MAPS[item.id], [icon, tint] = MAP_ART[item.id];
        if (!canEnterMap(item.id, storage)) return { icon, title:map.title, detail:prismHint, tint };
        const status = [item.current && '현재', connected.has(item.id) && '현장 출구', item.complete ? '완료' : item === recommended ? '추천' : !connected.has(item.id) && '이동 가능'].filter(Boolean).join(' · ');
        return { icon, title: map.title, detail: `${status} · 발견 ${item.discoveryCount}/${item.discoveryTotal} · 포획 ${Number(item.animalCaptured)}/1`,
          selected: item.current, tint, action: item.current ? { type: 'MAP_GUIDE' } : { type: 'SELECT_MAP', mapId: item.id } };
      });
      return { title: '숲 지도', icon: '🗺️', kicker: `${progression.mapStamps.length} / ${progression.maps.length} 지역 도장`,
        body: [
          `현재 · ${MAP.title}`,
          current.complete ? '이 지역 탐험 완료!' : `도장 조건은 발견 ${current.discoveryTotal}곳과 대표 포켓몬 1마리예요.\n남은 목표 · ${remaining.join(' / ')}`,
          recommended ? `추천 탐험 · ${recommended.title}` : '모든 지역 탐험 완료!',
          ...(connected.size ? ['현장 출구는 미니맵에 ■로 표시돼요.'] : []),
        ].join('\n'),
        cards, actions: [{ label: '닫기', action: { type: 'CLOSE' } }] };
    }
    if (equipmentPanel) {
      if (equipmentPanel === 'camera' && progression.cameraOwned) {
        const cards = nearbyPhotoTargets().map(({ target, bearing }) => ({
          image: pokemonDexEntry(target.speciesId).portrait, title: target.name,
          detail: [bearing.direction, bearing.distance.toFixed(1) + 'm',
            progression.photoIds.includes(target.sourceId) ? '이미 기록함' : '눌러서 카메라 맞추기'].join(' · '),
          tint: '#e3edf3', action: { type: 'EQUIPMENT_FRAME', id: target.id },
        }));
        return { title: '관찰 카메라', icon: '📸', kicker: MAP.title,
          body: cards.length ? '기록할 대상을 골라요. 실제 사진은 찍지 않고, 게임에 이름만 남겨요.'
            : '지금은 가까이에 기록할 대상이 없어요. 조금 더 걸어가서 다시 열어 봐요.',
          cards, actions: [{ label: '탐험 도구로', action: { type: 'EQUIPMENT_TAB' } }] };
      }
      if (equipmentPanel === 'binoculars' && progression.binocularsOwned) {
        const cards = nearbyBinocularTargets().map(({target,bearing}) => ({
          image: pokemonDexEntry(target.speciesId).portrait, title: target.name,
          detail: bearing.direction + ' · ' + bearing.distance.toFixed(1) + 'm',
          tint: '#e2efd3', action: {type:'BINOCULAR_TARGET', id:target.id},
        }));
        return {title:'쌍안경으로 주변 보기', icon:'🔭', kicker:MAP.title,
          body:cards.length ? '포켓몬을 누르면 위치를 확대해서 보여 줘요. 잡거나 기록하는 도구는 아니에요.' : '가까이에 포켓몬이 없어요. 조금 걸어가서 다시 열어 봐요.',
          cards, actions:[{label:'탐험 도구로', action:{type:'EQUIPMENT_TAB'}}]};
      }
      return { title: '탐험 도구', icon: '🎒',
        body: equipmentPanel === 'stamps' ? '길에서 반짝이는 보물에 가까이 가 봐. 세 갈래 길에서 하나씩 모으면 이곳의 배지가 완성돼!'
          : '탐험 중 필요할 때만 써요. 포켓몬을 잡으려면 장비 대신 맵에서 포켓몬에게 다가가요.',
        tabs: [{ label: '도구', selected: equipmentPanel !== 'stamps', action: { type: 'EQUIPMENT_TAB' } }, { label: '지역 도장', selected: equipmentPanel === 'stamps', action: { type: 'EQUIPMENT_STAMPS' } }],
        cards: equipmentPanel === 'stamps' ? progression.maps.map(item => ({ icon: MAP_ART[item.id][0], title: MAPS[item.id].title,
          detail: (item.stamped ? '완료 도장' : '도장 수집 중') + ' · ' + (item.id === MAP.id ? trailHunt.album() : trailAlbum(storage, item.id)), tint: MAP_ART[item.id][1], action: { type: 'SELECT_MAP', mapId: item.id } })) : [
          { icon: '🔭', title: '쌍안경', detail: progression.binocularsOwned ? '어느 쪽에 있는지 보고, 가까이 당겨서 살펴봐요.' : '주변 포켓몬을 살펴봐요. 첫 발견을 기록하면 열려요.', tint: '#e2efd3', action: progression.binocularsOwned ? { type: 'EQUIPMENT_BINOCULARS' } : null },
          { icon: '📸', title: '관찰 카메라', detail: progression.cameraOwned ? `관찰 대상 이름을 남겨요. 지금까지 ${progression.photoIds.length}종 기록` : '관찰 대상 이름을 남겨요. 대표 포켓몬을 잡으면 열려요.', tint: '#e3edf3', action: progression.cameraOwned ? { type: 'EQUIPMENT_CAMERA' } : null },
        ], actions: [{ label: '닫기', action: { type: 'CLOSE' } }] };
    }
    if (pokemonPanel) return pokemonPanelView();
    if (learningPanel) return learningPanelView();
    if (discoveryPanel) {
      const mission = missionById.get(discoveryPanel.id);
      const question = discoveryPanel.retry || mission;
      const choices = discoveryPanel.retry
        ? discoveryPanel.choiceOrder.map(id => question.choices.find(choice => choice.id === id)) : mission.choices;
      const landmark = REGION.landmarks[mission.id];
      const clueContext = question.observation?.map(([label, clue]) => label + ' ' + clue) || [];
      const contextPrompt = [...clueContext, TRACK_CLUES[question.trackClue]?.label, question.prompt].filter(Boolean).join(' ');
      if (discoveryPanel.kind === 'record') return {
        title:landmark.name, kicker:'기록한 발견', icon:'📝', body:mission.explanation,
        trackClue:mission.trackClue, observation:mission.observation,
        actions:[{label:'탐험 계속하기', action:{type:'CLOSE'}, primary:true}],
      };
      if (discoveryPanel.kind === 'question') return {
        question: true,
        title: landmark.name,
        body: question.prompt,
        trackClue:question.trackClue, pattern: question.pattern,
        observation: question.observation,
        kicker: discoveryPanel.retry ? '새 문제 · 마지막 기회'
          : question.trackClue ? '그림에서 겹친 자리를 살펴봐요' : question.observation ? '관찰 기록을 읽고 골라요' : '주변을 살펴보고 골라요',
        companionContext: { activity: 'jungle', question: contextPrompt, choices: choices.map(choice => choice.text), selected: '' },
        actions: choices.map(choice => ({ label: choice.text, action: { type: 'DISCOVERY_ANSWER', id: mission.id, choiceId: choice.id } })),
      };
      const choice = question.choices.find(item => item.id === discoveryPanel.choiceId);
      const correct = choice?.id === question.answerId;
      const alreadyVisited = discoverySave.visitedIds.includes(mission.id);
      const offerCampWalk = MAP.id === 'river-meadow' && mission.id === 'riverTracks' && !alreadyVisited;
      return {
        quizFeedback: true,
        title: correct ? '잘 살펴봤어요!' : '함께 다시 살펴봐요',
        body: (!correct && !discoveryPanel.retry && discoveryRetry(MAP.id, mission)
          ? questionHint(question) : questionExplanation(question)) + (alreadyVisited ? '\n이 장소는 이미 기록했어요.' : ''),
        icon: correct ? '✨' : '🌱',
        trackClue:question.trackClue, observation: !correct && !discoveryPanel.retry ? question.observation : null,
        kicker: '관찰 결과',
        companionContext: { activity: 'jungle', question: contextPrompt, choices: choices.map(item => item.text), selected: choice?.text || '' },
        actions: correct
          ? [...(offerCampWalk ? [{ label:'기록하고 캠프로 가기',
            action:{type:'DISCOVERY_RECORD', id:mission.id, walkToCamp:true}, primary:true }] : []),
            { label: alreadyVisited ? '기록 확인하고 돌아가기' : REGION.waterfallBridge && mission.id === 'steppingStones'
            ? '판자 놓기' : ({'cave:glowTrail':'고목 길 열기','giant-tree:barkPattern':'능선 길 열기',
              'sky-ridge:windChime':'바람 종 울리기'})[`${MAP.id}:${mission.id}`] || '발견 기록하기',
            action: { type: 'DISCOVERY_RECORD', id: mission.id }, primary: !offerCampWalk }]
          : !discoveryPanel.retry
            ? [{ label:'새 문제', action:{type:'DISCOVERY_RETRY',id:mission.id}, primary:true }]
            : [{ label:'탐험 계속하기', action:{type:'CLOSE'}, primary:true }],
      };
    }
    if (guideOpen) {
      const discovered = discoverySave.visitedIds;
      const rows = DISCOVERY_MISSIONS.map((mission) => {
        const landmark = REGION.landmarks[mission.id];
        const info = targetDirection(mission.id);
        return `${discovered.includes(mission.id) ? '✓' : '○'} ${landmark.name} · ${discovered.includes(mission.id) ? '기록 완료' : '아직 미발견'}\n   ${info.distance.toFixed(1)}m · ${info.direction}`;
      });
      const pokemonPlaces = [REGION.bird, ...LEARNING_BIRDS_FOR_MAP];
      const birdRows = pokemonPlaces.map((bird, index) => {
        const target = pokemonForSource(bird.id), info = targetDirection(bird.id);
        const caught = caughtRole(pokemonSave, MAP.id, index ? `bird${index}` : 'animal');
        const available = visiblePokemonTargets().some(item => item.sourceId === bird.id);
        return `${caught ? '✓' : '○'} ${target?.name || '포켓몬'} · ${available ? caught ? '잡은 기록 있음' : '만날 수 있어요' : '다음 기회에 만나요'}\n   ${info.distance.toFixed(1)}m · ${info.direction}`;
      });
      const selectedId = selectedTargetId || selectedLearningBirdId;
      const selected = selectedId ? REGION.landmarks[selectedId]?.name || pokemonForSource(selectedId)?.name : null;
      return {
        title: '탐험 안내와 기록',
        body: `도장 · 발견 ${discovered.length}/${DISCOVERY_MISSIONS.length}곳 · 대표 포켓몬 ${Number(animalCaptured())}/1${mapComplete() ? `\n탐험 완료! ${nextMapId() ? `${MAPS[nextMapId()].title}로 이동할 수 있어요.` : '숲 지도에서 다른 지역을 고를 수 있어요.'}` : ''}${selected ? `\n안내 중 · ${selected}` : '\n안내할 장소를 골라요.'}\n방향 표시를 보며 길을 따라가세요.\n\n${rows.join('\n\n')}\n\n${birdRows.join('\n\n')}`,
        icon: '🧭',
        kicker: '방향과 거리는 화면 기준이에요',
        actions: [
          ...DISCOVERY_MISSIONS.map((mission) => ({
            label: `${REGION.landmarks[mission.id].name}${selectedTargetId === mission.id ? ' · 안내 중' : ' 안내'}`,
            action: { type: 'GUIDE_TARGET', id: mission.id },
          })),
          ...pokemonPlaces.map(place => ({ label: `${pokemonForSource(place.id)?.name || '포켓몬'}${selectedLearningBirdId === place.id ? ' · 안내 중' : ' 안내'}`, action: { type: 'GUIDE_POKEMON', id: place.id } })),
          ...(selectedTargetId ? [{ label: '안내 해제', action: { type: 'GUIDE_CLEAR' } }] : []),
          ...(selectedLearningBirdId ? [{ label: '새 안내 해제', action: { type: 'GUIDE_BIRD_CLEAR' } }] : []),
          ...(mapComplete() ? [{ label: '다시 둘러보기', action: { type: 'REVISIT_MAP' } }, ...(nextMapId() ? [{ label: `${MAPS[nextMapId()].title}로 이동`, action: { type: 'NEXT_MAP' }, primary: true }] : [])] : []),
          { label: '닫기', action: { type: 'CLOSE' }, primary: true },
        ],
      };
    }
    const view=encounterView(state);
    if (mapComplete() && state.mode==='result' && view) return {...view,title:'탐험 완료!',body:`${view.body}\n\n세 장소와 ${MAP.animal.name} 관찰을 모두 기록했어요.`,actions:[...view.actions,...(nextMapId()?[{label:'다음 지도',action:{type:'NEXT_MAP'},primary:true}]:[]),{label:'이 지도 다시 둘러보기',action:{type:'REVISIT_MAP'}}]};
    return view;
  }
  function feedbackAt(kind, target, { fallbackIfFar = false, cue = kind } = {}) {
    if (!target || !Number.isFinite(target.x) || !Number.isFinite(target.z)) return;
    let x = target.x, z = target.z;
    if (fallbackIfFar) {
      const targetSurface = world.sampleSurface(x, z);
      const projected = new Vector3(x, targetSurface?.height || 0, z).project(camera.camera);
      const onScreen = Math.abs(projected.x) <= .9 && Math.abs(projected.y) <= .9 && projected.z >= -1 && projected.z <= 1;
      if (!onScreen || Math.hypot(position.x - x, position.z - z) > 12) { x = position.x; z = position.z; }
    }
    const surface = world.sampleSurface(x, z);
    presentation.emitFeedback?.(kind, x, surface?.height || 0, z);
    playCue(cue);
  }
  function samplePhotoCandidate() {
    const samples = presentation.wildPokemon.filter(({ target }) => target.role !== 'animal').map(({ target, position: worldPosition }) => {
      const distance = Math.hypot(position.x - worldPosition.x, position.z - worldPosition.z);
      const projected = worldPosition.project(camera.camera);
      return { id: target.sourceId, x: projected.x, y: projected.y, z: projected.z, distance };
    });
    return selectPhotoCandidate(samples, MAP.id, MAX_PHOTO_DISTANCE);
  }
  function updateToolView() {
    if (toolMode !== 'camera') return;
    photoCandidate = samplePhotoCandidate();
    const pokemon = photoCandidate && pokemonForSource(photoCandidate.id);
    setText(toolViewStatus, pokemon
      ? `${pokemon.name} · ${photoCandidate.distance.toFixed(1)}m · 중앙에 보여요. 이름만 게임 기록에 남겨요.`
      : `포켓몬을 중앙에 맞춘 뒤 사진 기록을 눌러요. 현재 지역의 ${MAX_PHOTO_DISTANCE}m 안쪽 포켓몬만 가능해요.`);
    toolViewShutter.disabled = !pokemon;
    toolViewShutter.hidden = !progression.cameraOwned;
  }
  function showToolView(mode) {
    toolMode = mode;
    toolView.hidden = false;
    toolView.dataset.mode = mode;
    toolView.setAttribute('aria-label', mode === 'camera' ? '게임 카메라 화면' : '쌍안경 관찰 화면');
    previousToolHudInert = hud.inert;
    hud.inert = true;
    document.body.classList.add('tool-mode');
    pause(mode === 'camera' ? 'camera-open' : 'binoculars-open');
    syncHud(); updateToolView();
    toolViewClose.focus({ preventScroll: true });
  }
  function openCamera() {
    refreshProgression();
    if (!progression.cameraOwned) { notify('어느 지역에서든 대표 포켓몬을 잡으면 카메라를 사용할 수 있어요'); return; }
    learningPanel = null; discoveryPanel = null; guideOpen = false; mapPanel = false; equipmentPanel = null;
    previousToolFocus = document.activeElement;
    camera.clearFocus(); renderPanel(); showToolView('camera');
  }
  function nearbyBinocularTargets() {
    return livePokemonTargets().map(target => ({target, bearing:directionTo(target)}))
      .filter(({bearing}) => isWithinBinocularRange(bearing.distance))
      .sort((a,b) => a.bearing.distance - b.bearing.distance);
  }
  function nearbyPhotoTargets() {
    return nearbyBinocularTargets().filter(({ target, bearing }) => target.role !== 'animal'
      && LEARNING_BIRD_BY_ID.get(target.sourceId)?.mapId === MAP.id && bearing.distance <= MAX_PHOTO_DISTANCE);
  }
  function openBinoculars(targetId) {
    refreshProgression();
    if (!progression.binocularsOwned) { equipmentPanel = 'tools'; renderPanel(); return; }
    const chosen = nearbyBinocularTargets().find(({target}) => target.id === targetId);
    const actor = chosen && presentation.wildPokemon.find(item => item.target.id === targetId);
    if (!actor || !camera.setFocus(actor.position, 2.4)) { renderPanel(); return; }
    equipmentPanel = null;
    previousToolFocus = document.activeElement;
    renderPanel(); showToolView('binoculars');
    const {target,bearing} = chosen;
    setText(toolViewStatus, target.name + ' · ' + bearing.distance.toFixed(1) + 'm');
    toolViewShutter.hidden = true;
  }
  function closeToolView(restoreFocus = true) {
    if (!toolMode) return;
    camera.clearFocus();
    toolMode = null; photoCandidate = null;
    toolView.hidden = true; delete toolView.dataset.mode; document.body.classList.remove('tool-mode');
    hud.inert = previousToolHudInert;
    pause('tool-close'); syncHud(); renderPanel();
    if (restoreFocus && !companionOpen) (previousToolFocus?.isConnected ? previousToolFocus : equipmentButton).focus?.({ preventScroll: true });
    previousToolFocus = null;
  }
  let lastCompanionContextSignature = '';
  let disposeMegaPreview = null;
  let megaPanelDeadline = null;
  let careWakeTimer, careScene;
  function renderPanel() {
    clearTimeout(careWakeTimer);
    if (pokemonPanel?.kind === 'care') {
      const nextAt = mealStatus(pokemonSave,pokemonPanel.id).nextAt;
      if (nextAt) careWakeTimer = setTimeout(renderPanel, Math.max(1,nextAt-Date.now()));
    }
    const view = activePanelView();
    if (storyOpen && view) view.layout = 'mission-current';
    if (bridge?.q.active && storyOpen && view) {
      const action = {label:'강가 다리 안내',action:{type:'BRIDGE_RADIO'}};
      view.actions.forEach(item => { item.primary = false; });
      view.actions.unshift({...action, primary:true});
    }
    ui.render(view);
    if (view?.layout === 'pet-care' || view?.layout === 'dex-detail' && ownsCarePet(pokemonSave, pokemonPanel.id)) {
      const entry = pokemonDexEntry(pokemonPanel.id);
      if (careScene?.id !== entry.id) {
        careScene?.dispose();
        careScene = mountCareScene(document.querySelector('#care-stage'),entry);
      }
      careScene.show(view.layout === 'pet-care' ? mealStatus(pokemonSave,entry.id).phase : 'observe');
    } else if (careScene) {
      careScene.dispose();
      careScene = null;
    }
    if (view?.layout === 'battle-arena') {
      arena.show(pokemonSave.active, view, battleCatchChance(pokemonSave.active));
      document.querySelectorAll('#panel-actions button').forEach((button, i) => {
        button.disabled = !!view.actions[i]?.disabled;
        button.dataset.battleAction = view.actions[i]?.action.move || view.actions[i]?.action.type || '';
      });
      if (arena.busy) document.querySelectorAll('#panel-actions button').forEach(button => { button.disabled = true; });
      else if (arena.preparing) {
        document.querySelectorAll('#panel-actions button').forEach((button,index) => {
          button.disabled = view.actions[index]?.action.type === 'POKEMON_BATTLE_TURN';
        });
      }
    } else arena.clear(catchMode?.kind === 'capture' && catchMode.field);
    document.getElementById('game').toggleAttribute('data-field-battle', !!fieldBattle.frame);
    renderWorldCatch();
    const officialForms = document.querySelector('#panel-forms');
    megaPanelDeadline = pokemonPanel?.kind === 'mega' ? activeMega(pokemonSave)?.expiresAt ?? null : null;
    disposeMegaPreview?.();
    disposeMegaPreview = null;
    officialForms.replaceChildren();
    officialForms.hidden = !['detail', 'mega'].includes(pokemonPanel?.kind);
    if (pokemonPanel?.kind === 'detail') appendOfficialForms(officialForms, pokemonPanel.id);
    if (pokemonPanel?.kind === 'mega') {
      const form = megaForms(pokemonSave, pokemonPanel.id).find(([, index]) => index === pokemonPanel.megaId);
      if (form) disposeMegaPreview = mountMegaPreview(officialForms, pokemonPanel.id, form);
    }
    const slots = document.querySelector('#bridge-slots');
    slots.hidden = bridge?.q.mode !== 'build';
    if (!slots.hidden) {
      const plan = bridge.q.plan;
      slots.toggleAttribute('data-joint-error', bridge.q.jointError);
      if (plan === null) delete slots.dataset.joint;
      else slots.dataset.joint = plan === 0 ? '🌊' : '🪨';
      slots.setAttribute('aria-label', plan === null ? '강 위의 네 칸' : `2번과 3번 사이에 ${plan === 0 ? '급류' : '받침돌'}가 있는 네 칸`);
      const items = Array.from({length:4},(_,i) => {
        const slot = document.createElement('li');
        const piece = bridge.currentPieces().find(p => i >= p.start && i < p.start+p.length);
        if (bridge.q.selected === null) slot.textContent = String(i+1);
        else {
          const target=document.createElement('button');
          target.type='button'; target.textContent=String(i+1);
          target.setAttribute('aria-label',`${i+1}번 칸`);
          target.addEventListener('click',() => dispatch({type:'BRIDGE_PLACE',value:i}));
          slot.append(target);
        }
        slot.classList.toggle('laid',!!piece);
        slot.classList.toggle('log-start',piece?.start === i);
        slot.setAttribute('aria-label',`${i+1}번 칸 · ${piece ? '통나무 있음' : '비어 있음'}`);
        return slot;
      });
      slots.replaceChildren(...items);
      slots.querySelector('button')?.focus({preventScroll:true});
    }
    document.querySelector('#panel').classList.toggle('bridge-puzzle',!slots.hidden);
    storyAlbum.hidden = !storyOpen;
    if (storyOpen) {
      const stamps = story.cards.map(card => {
        const stamp = document.createElement('li');
        stamp.textContent = card.icon;
        stamp.classList.toggle('earned', card.earned);
        if (card === story.next) stamp.setAttribute('aria-current', 'step');
        stamp.setAttribute('aria-label', `${card.card} · ${card.earned ? '완료' : '진행 전'}`);
        return stamp;
      });
      storyAlbum.replaceChildren(...stamps);
    }
    const provided = view?.companionContext;
    const context = { activity: 'jungle', question: String(provided?.question || '').slice(0, 600),
      choices: Array.isArray(provided?.choices) ? provided.choices.slice(0, 10).map(choice => String(choice).slice(0, 60)) : [],
      selected: String(provided?.selected || '').slice(0, 60) };
    const signature = JSON.stringify(context);
    if (signature === lastCompanionContextSignature) return;
    lastCompanionContextSignature = signature;
    window.EDUNICompanionPendingContext = context;
    window.EDUNICompanion?.setContext(context);
  }
  function syncProgressCount() { setText(discoveryCount, `${discoverySave.visitedIds.length} / ${DISCOVERY_MISSIONS.length} 발견`); }
  function syncLegacyCount() { if (legacyCount) setText(legacyCount, `${animalRecordCount()} / 1`); }
  function syncAdventureProgress() {
    setText(adventureCounts, `발견 ${discoverySave.visitedIds.length}/${DISCOVERY_MISSIONS.length} · 포켓몬 ${animalCaptured() ? 1 : 0}/1 · 도감 ${collectedLocalBirdCount()}/2`);
    const target = nextAdventureTarget();
    if (!target) { setText(adventureTarget, '모두 기록했어요!'); return; }
    const info = targetDirection(target.id);
    const name = target.kind === 'landmark' ? REGION.landmarks[target.id].name : target.name;
    setText(adventureTarget, `다음: ${name} · ${info.direction} · ${info.distance.toFixed(1)}m`);
  }
  function syncLearningCount() {
    setText(learningCount, `${collectedBirdCount()} / ${POKEMON_CATALOG.length} 잡음`);
    learningDifficulty.value = learningSave.difficulty;
  }
  function syncHud() {
    const canExplore = isExploring();
    const nearby = nearestEncounter();
    const finishedBridge = isFinishedWaterfallBridge(nearby);
    syncMapControl();
    setDisabled(guideButton, !canExplore);
    resumeBattleButton.hidden = !canExplore || !battlePending(pokemonSave.active);
    setDisabled(codex, !canExplore);
    setDisabled(worldmapButton, !canExplore);
    setDisabled(storyButton, !canExplore);
    setDisabled(specialMissionButton, !canExplore);
    setDisabled(radio, !canExplore);
    setDisabled(equipmentButton, !canExplore);
    setDisabled(learningDifficulty, !canExplore || !!learningSave.activeSession);
    const meetPokemon = nearby?.kind === 'pokemon' && (nearby.special || awaitingCampCompanion() && nearby.role === 'animal');
    interact.hidden = !nearby || !canExplore || (nearby.kind === 'pokemon' && (!meetPokemon || !!missionWalk));
    setDisabled(interact, !canExplore || !nearby);
    const wild = canExplore ? nearbyWild().sort((a,b) => Number(!!b.special) - Number(!!a.special) || a.distance-b.distance)[0] : null;
    const followingSecretRoute = canExplore && summonedSpecial && selectedTargetId === summonedSpecial.sourceId;
    const nearMewGrove = canExplore && localMew &&
      Math.hypot(position.x-REGION.specialRoute.destination.x, position.z-REGION.specialRoute.destination.z) < 6;
    const mewLocked = nearMewGrove && specialStatus(localMew,pokemonSave,progression) === 'locked';
    const nearPrismGate = canExplore && MAP.id === 'echo-canyon' && Math.hypot(position.x-25,position.z-2) < 5;
    secretRouteGuide.hidden = !followingSecretRoute && !(canExplore && (followDiscoveryTrail || mewLocked || followPrismClue || nearPrismGate));
    if (mewLocked) {
      setText(secretRouteGuide, `별씨 ${mewSeeds(progression)}/${MEW_SEED_IDS.length} · 별씨 세 개가 있어야 열려요.`);
    } else if (followingSecretRoute || (canExplore && localTrailMission && followDiscoveryTrail)) {
      const { title, trailName, destination } = REGION.specialRoute;
      setText(secretRouteGuide, summonedSpecial && Math.hypot(position.x - destination.x, position.z - destination.z) < 4.3
        ? `${title} · ${summonedSpecial.name} 발견!`
        : `${trailName} → ${title}`);
    } else if (canExplore && (followPrismClue || nearPrismGate)) {
      setText(secretRouteGuide, prismHint);
    }
    const focusedOnFirstMission = storyTarget && (MAP.id === 'river-meadow' || MAP.id === 'camp');
    if (wild && notifiedPokemon !== wild.id && (!focusedOnFirstMission || wild.special) &&
        (!followingSecretRoute || wild.special))
      notify(wild.name + ' 가까이에 있어요! 포켓몬을 눌러 봐요.');
    if (canExplore) notifiedPokemon = wild?.id || null;
    interact.classList.toggle('map-passage-action', ['passage','locked-passage'].includes(nearby?.kind));
    interact.classList.toggle('pokemon-meet-action', meetPokemon);
    setText(interact, nearby?.kind === 'locked-passage' ? '잠긴 이유 보기' : nearby?.kind === 'passage' ? `${nearby.name} 이동`
      : finishedBridge ? '다리 건너기' : nearby?.kind === 'bridge' ? '강가 다리 수리' : canReviewObservation(nearby) ? '기록 보기' : meetPokemon ? `${nearby.name} 만나기` : nearby ? '발견 관찰' : '관찰하기');
    syncProgressCount();
    syncLearningCount();
    syncAdventureProgress();
    if (!canExplore) return;
    if (selectedTargetId || selectedLearningBirdId) {
      const targetId = selectedTargetId || selectedLearningBirdId;
      const target = REGION.landmarks[targetId] || pokemonForSource(targetId)
        || LEARNING_BIRDS_FOR_MAP.find(bird => bird.id === targetId);
      const info = targetDirection(targetId);
      setText(document.querySelector('#objective'), info.distance <= (target.speciesId ? captureRadius(target) : target.radius)
        ? `${target.name} 가까이에 있어요. 주변을 살펴봐요.`
        : `${target.name} · ${info.direction} · ${info.distance.toFixed(1)}m`);
    } else if (nearby?.kind === 'landmark') {
      setText(document.querySelector('#objective'), `${nearby.name}에 도착했어요. 주변을 살펴봐요.`);
    } else if (nearby?.kind === 'pokemon') {
      setText(document.querySelector('#objective'), `${nearby.name}을 만났어요! 포켓몬을 눌러 도전해요.`);
    } else {
      setText(document.querySelector('#objective'), MAP.objective);
    }
  }
  // A single encounter journal is shared by tabs on this origin. Serialize each
  // read/compare/write on browsers with Web Locks; stale-state checks also
  // protect interrupted attempts and browsers without that API.
  let encounterWritePending = false;
  function dispatch(action, lockHeld = false) {
    if (arena.busy && action?.type?.startsWith('POKEMON_BATTLE_')) return;
    if (arena.preparing && action?.type==='POKEMON_BATTLE_TURN') return;
    const mutatesEncounter = action && (['MEGA_ACTIVATE','CARE_START','CARE_ANSWER','CARE_RETRY','CARE_FEED','BUY_ITEM','SUPPLY_ANSWER','CATCH_LATER','OPEN_SHOP','CATCH_DONE','POKEMON_DEX_OPEN','CATCH_FIRST_MEAL'].includes(action.type) || ['POKEMON_ANSWER', 'POKEMON_QUESTION_RETRY', 'POKEMON_THROW', 'POKEMON_DEX_RESET_CONFIRM', 'TOUCH_POKEMON',
      'POKEMON_BATTLE_CANCEL', 'POKEMON_BATTLE_PARTNER', 'POKEMON_BATTLE_TURN', 'POKEMON_BATTLE_RETREAT', 'POKEMON_BATTLE_FINISH'].includes(action.type)
      || (action.type === 'INTERACT' && nearestEncounter()?.kind === 'pokemon'));
    if ((mutatesEncounter || ['EVOLUTION_START','EVOLUTION_ANSWER','EVOLUTION_RETRY','EVOLUTION_CLAIM'].includes(action?.type)) && navigator.locks && !lockHeld) {
      if (encounterWritePending) return;
      encounterWritePending = true;
      navigator.locks.request(POKEMON_ENCOUNTER_KEY, () => dispatch(action, true))
        .catch(() => notify('기록을 저장할 수 없어요. 잠시 뒤 다시 시도해 주세요.'))
        .finally(() => { encounterWritePending = false; });
      return;
    }
    if (disposed || contextLost || !action) return;
    if (action.type !== 'SYNC_CAPTURE') endCrossingFocus();
    const now=Date.now();
    const encountered = action.type === 'TOUCH_POKEMON' ? nearbyWild().find(target => target.id === action.id)
      : action.type === 'INTERACT' ? nearestEncounter() : null;
    if (bridge && ((action.type === 'BRIDGE_RADIO' && (isExploring() || storyOpen)) ||
        (encountered?.kind === 'bridge' && isExploring()) ||
        (bridge.q.mode && (action.type.startsWith('BRIDGE_') || action.type === 'CLOSE')))) {
      storyOpen=false;
      const wasComplete=bridge.q.complete;
      bridge.handle(encountered?.kind === 'bridge' ? 'BRIDGE_BUILD' : action.type,action.value);
      if (action.type === 'BRIDGE_PLACE' && bridge.q.message) playCue('retry');
      if (action.type === 'BRIDGE_GO') { startMissionWalk(); return; }
      if (!wasComplete && bridge.q.complete) crossingFocus=camera.setFocus({x:0,y:.4,z:-10},1);
      refreshStory();
      pause(); syncHud(); renderPanel(); return;
    }
    if (action.type === 'RESUME_POKEMON_BATTLE' && isExploring()) {
      pokemonSave = loadPokemonEncounters(storage);
      if (battlePending(pokemonSave.active)) {
        pokemonPanel = {kind:pokemonSave.active.status === 'battle-ready' ? 'battle-partner' : 'encounter'};
        pause(); renderPanel();
      }
      syncHud(); return;
    }
    if (action.type === 'OPEN_STORY' && isExploring()) {
      if (missionWalk) { stopMissionWalk('자동 이동을 멈췄어요.'); canvas.focus({preventScroll:true}); return; }
      refreshProgression();
      if (followingMewMission || followPrismClue)
        pokemonPanel = {kind:'special-mission', id:followingMewMission ? localMew.speciesId : prismMission.speciesId};
      else storyOpen = true;
      pause(); syncHud(); renderPanel(); return;
    }
    if (action.type === 'OPEN_SPECIAL_MISSIONS' && isExploring()) {
      refreshProgression();
      pokemonPanel = {kind:'special-mission'}; pause(); syncHud(); renderPanel(); return;
    }
    if (pokemonPanel?.kind === 'special-mission' && (action.type.startsWith('SPECIAL_MISSION_') || action.type === 'PRISM_CLUE_GUIDE')) {
      const mission = SPECIAL_ENCOUNTERS.find(item => item.speciesId === pokemonPanel.id);
      if (action.type === 'SPECIAL_MISSION_SELECT' && SPECIAL_ENCOUNTERS.some(item => item.speciesId === action.id))
        pokemonPanel = {kind:'special-mission', id:action.id};
      else if (action.type === 'SPECIAL_MISSION_BACK') pokemonPanel = {kind:'special-mission'};
      else if (action.type === 'SPECIAL_MISSION_TRAVEL' && mission && action.mapId !== MAP.id) {
        travelTo(action.mapId, { mission:mission.speciesId }); return;
      } else if (action.type === 'PRISM_CLUE_GUIDE' && mission === prismMission) {
        const target = prismGuideTarget();
        if (!target || localPrism) return;
        followPrismClue = true;
        pokemonPanel = null;
        syncStoryButton();
        startMissionWalk(target);
        return;
      } else if (action.type === 'SPECIAL_MISSION_STOP_GUIDE' && (mission === localMew || mission === prismMission)) {
        followingMewMission = false;
        followPrismClue = false;
        followDiscoveryTrail = false;
        pokemonPanel = null;
        syncStoryButton();
      } else if (action.type === 'SPECIAL_MISSION_CLUE_WALK' && mission === localMew) {
        const clue = nextMewSeedLandmark();
        if (!clue) return;
        followingMewMission = true;
        pokemonPanel = null;
        syncStoryButton();
        startMissionWalk({...clue, reach:Math.min(1.4, clue.radius * .7)});
        return;
      } else if (action.type === 'SPECIAL_MISSION_SUMMON' && mission?.mapId === MAP.id) {
        pokemonSave = loadPokemonEncounters(storage);
        refreshProgression();
        if (specialStatus(mission, pokemonSave, progression, now) === 'ready') {
          followDiscoveryTrail = true;
          if (mission === localMew) followingMewMission = true;
          if (mission === localPrism) followPrismClue = true;
          pokemonPanel = null;
          syncStoryButton();
        }
      }
      pause(); syncHud(); renderPanel(); return;
    }
    if (storyOpen && action.type !== 'SYNC_CAPTURE') {
      if (action.type === 'STORY_WALK') { startMissionWalk(); return; }
      const next = story.next;
      if (action.type === 'CLOSE') { storyOpen = false; pause(); syncHud(); renderPanel(); return; }
      if (action.type === 'STORY_CAMERA' && next?.mapId === MAP.id && next.kind === 'photo' && progression.cameraOwned &&
          targetDirection(next.target).distance <= MAX_PHOTO_DISTANCE) {
        const target = presentation.wildPokemon.find(item => item.target.sourceId === next.target);
        if (!target) return;
        storyOpen = false; openCamera(); camera.setFocus(target.position, 1.4); return;
      }
      if (action.type !== 'SELECT_MAP') return;
    }
    if (action.type === 'CLOSE' && toolMode) { closeToolView(); return; }
    if (action.type === 'CLOSE' && (mapPanel || equipmentPanel)) {
      mapPanel = false; equipmentPanel = null; pause(); syncHud(); renderPanel(); return;
    }
    if (action.type === 'OPEN_MAP' && isExploring()) { refreshProgression(); mapPanel = true; pause(); syncHud(); renderPanel(); return; }
    if (action.type === 'MAP_GUIDE' && mapPanel) {
      mapPanel = false; guideOpen = true; renderPanel(); syncHud(); return;
    }
    if (action.type === 'TRAIL_LOOT') {
      const collect = () => {
        const latest = loadPokemonEncounters(storage);
        const result = claimTrailLoot(latest, MAP.id, action.treasureId);
        if (result.ok && localTrailMission && action.treasureId === groveLootId && !latest.seen[localTrailMission.speciesId]) {
          result.save.seen = { ...latest.seen, [localTrailMission.speciesId]: now };
        }
        if (result.ok && savePokemonEncounters(storage, result.save, JSON.stringify(latest.active))) {
          pokemonSave = result.save; notify(action.text + ' · 몬스터볼 1개와 15포인트!');
        } else notify(action.text);
      };
      if (navigator.locks) navigator.locks.request(POKEMON_ENCOUNTER_KEY, collect).catch(() => notify(action.text));
      else collect();
      return;
    }
    if (['OPEN_SHOP','CATCH_LATER'].includes(action.type) && catchMode?.kind === 'choose') {
      const latest = loadPokemonEncounters(storage);
      if (latest.active?.status === 'choose' && latest.active.target.id === catchMode.targetId) {
        const next = {...latest, active:null};
        if (!savePokemonEncounters(storage, next, JSON.stringify(latest.active))) {
          notify('포획 기록이 바뀌었어요. 다시 열어 주세요.'); return;
        }
        pokemonSave = next;
      }
    }
    if (action.type === 'OPEN_SHOP' && (isExploring() || catchMode?.kind === 'choose')) {
      catchMode = null; camera.clearFocus(); pokemonSave = loadPokemonEncounters(storage);
      pokemonPanel = {kind:'shop'}; pause(); syncHud(); renderPanel(); return;
    }
    if (action.type === 'SUPPLY_START' && pokemonPanel?.kind === 'shop') {
      const set = buildMixedQuestionSet(learningSave.difficulty, {previousIds:pokemonSave.recentQuestionIds || []});
      const i = Math.floor(Math.random()*set.questionIds.length);
      pokemonPanel = {kind:'supply', id:set.questionIds[i], choices:set.choiceOrder[i]}; renderPanel(); return;
    }
    if (pokemonPanel?.kind === 'supply' && pokemonPanel.feedback) {
      if (action.type === 'SUPPLY_BACK') { pokemonPanel = {kind:'shop'}; renderPanel(); return; }
      if (action.type === 'SUPPLY_RETRY' && action.id === pokemonPanel.id) {
        const alternate = questionRetry(getBirdQuestion(pokemonPanel.id));
        if (!alternate) return;
        pokemonPanel = {kind:'supply', id:alternate.id, choices:retryChoiceOrder(alternate), isRetry:true};
        renderPanel(); return;
      }
    }
    const buyingEvolutionStone = action.type === 'BUY_ITEM' && action.itemId === 'evolutionStone' && pokemonPanel?.kind === 'evolution';
    if ((action.type === 'BUY_ITEM' && pokemonPanel?.kind === 'shop') || buyingEvolutionStone ||
        (action.type === 'SUPPLY_ANSWER' && pokemonPanel?.kind === 'supply' && !pokemonPanel.feedback &&
          action.id === pokemonPanel.id && pokemonPanel.choices.includes(action.choice))) {
      const latest = loadPokemonEncounters(storage);
      const supply = action.type === 'SUPPLY_ANSWER';
      if (buyingEvolutionStone && (latest.items?.evolutionStone > 0 ||
          !(pokemonPanel.evolutionTargetId || latest.evolutionExam?.claimReady))) {
        pokemonSave = latest; renderPanel(); return;
      }
      if (supply && getBirdQuestion(action.id).answerId !== action.choice) {
        pokemonPanel = {...pokemonPanel, feedback:true}; renderPanel(); return;
      }
      const result = supply ? {ok:true,save:supplyPoints(latest)} : buyPokemonItem(latest, action.itemId, 1);
      const saved = result.ok && savePokemonEncounters(storage, result.save, JSON.stringify(latest.active));
      pokemonSave = saved ? result.save : latest;
      if (buyingEvolutionStone) {
        if (!saved) notify(result.reason || '저장하지 못했어요. 다시 시도해 주세요.');
        renderPanel(); return;
      }
      pokemonPanel = {kind:'shop', message:saved ? (supply ? '정답! 4포인트를 받았어요.' : '가방에 담았어요.') : (result.reason || '저장하지 못했어요. 다시 시도해 주세요.')};
      renderPanel(); return;
    }
    if (action.type === 'OPEN_CODEX' && isExploring()) { refreshProgression(); pokemonPanel = { kind: 'dex', tab: collectedBirdCount() ? 'caught' : 'all', query: '' }; pause(); syncHud(); renderPanel(); return; }
    if (action.type === 'CATCH_FIRST_MEAL' && (catchMode?.kind !== 'result' || !canOfferFirstMeal(catchMode.result))) return;
    if (['CATCH_DONE','POKEMON_DEX_OPEN','CATCH_FIRST_MEAL'].includes(action.type) && catchMode?.kind === 'result' && catchMode.result.battleId) {
      const latest = loadPokemonEncounters(storage);
      if (latest.lastBattleCapture?.battleId === catchMode.result.battleId) {
        const acknowledged = {...latest,lastBattleCapture:null};
        if (!savePokemonEncounters(storage, acknowledged, JSON.stringify(latest.active))) {
          notify('포획 기록을 다시 확인해 주세요.'); return;
        }
        pokemonSave = acknowledged;
      }
    }
    if (action.type === 'CATCH_FIRST_MEAL') {
      const id = catchMode.result.target.speciesId;
      catchMode = null; camera.clearFocus();
      pokemonPanel = {kind:'care', id, tab:'caught'}; renderPanel(); syncHud(); return;
    }
    if (action.type === 'POKEMON_DEX_OPEN' && (pokemonPanel || catchMode?.kind === 'result')) {
      catchMode = null; camera.clearFocus(); pokemonPanel = { kind: 'dex', tab: collectedBirdCount() ? 'caught' : 'all' }; renderPanel(); syncHud(); return;
    }
    if (action.type === 'CATCH_LATER' && catchMode?.kind === 'choose') {
      catchMode = null; camera.clearFocus(); pause('catch-later'); renderPanel(); syncHud(); return;
    }
    if (action.type === 'CATCH_DONE' && catchMode?.kind === 'result') {
      const result = catchMode.result;
      if (action.rematch && result.caught === false && result.target.special) {
        pokemonPanel = {kind:'special-mission', id:result.target.speciesId};
      }
      catchMode = null; camera.clearFocus(); pause('catch-done'); renderPanel(); syncHud(); return;
    }
    if (action.type === 'EVOLUTION_PREPARE' && ['dex', 'detail', 'evolution'].includes(pokemonPanel?.kind)) {
      if (evolutionExamOptions(pokemonSave).some(entry => entry.id === action.id)) {
        pokemonPanel = { ...pokemonPanel, kind: 'evolution', evolutionTargetId: action.id };
        renderPanel();
      }
      return;
    }
    if (action.type === 'EVOLUTION_OPEN' && ['dex', 'detail'].includes(pokemonPanel?.kind)) {
      if (canResumeEvolutionExam(pokemonSave.evolutionExam)) {
        pokemonPanel = { ...pokemonPanel, kind: 'evolution', evolutionTargetId: null };
        renderPanel();
      }
      return;
    }
    if (pokemonPanel?.kind === 'evolution' && ['EVOLUTION_START', 'EVOLUTION_ANSWER', 'EVOLUTION_RETRY', 'EVOLUTION_CLAIM'].includes(action.type)) {
      const latest = loadPokemonEncounters(storage);
      const next = action.type === 'EVOLUTION_START' && pokemonPanel.evolutionTargetId === action.id
        ? startEvolutionExam(latest, action.id, now)
        : action.type === 'EVOLUTION_RETRY' ? retryEvolutionQuestion(latest, action)
          : action.type === 'EVOLUTION_CLAIM' ? claimEvolutionExam(latest, action, useEvolutionItem, now)
            : answerEvolutionExam(latest, action, useEvolutionItem, now);
      if (next && savePokemonEncounters(storage, next, JSON.stringify(latest.active))) {
        pokemonSave = next;
        pokemonPanel = { ...pokemonPanel, evolutionTargetId: null };
        if (next.evolutionExam.status === 'claimed') playCue('collection');
        syncHud();
      } else {
        pokemonSave = loadPokemonEncounters(storage);
        if (pokemonSave.evolutionExam?.status === 'active') pokemonPanel.evolutionTargetId = null;
        notify(action.type === 'EVOLUTION_CLAIM' && !pokemonSave.items?.evolutionStone
          ? '진화의 돌이 부족해요. 돌을 준비한 뒤 다시 눌러 주세요.'
          : '시험 화면을 새 기록으로 갱신했어요.');
      }
      renderPanel();
      return;
    }
    if (pokemonPanel?.kind === 'evolution' && ['EVOLUTION_BACK', 'EVOLUTION_DETAIL'].includes(action.type)) {
      pokemonPanel = { ...pokemonPanel, kind: action.type === 'EVOLUTION_DETAIL' ? 'detail' : 'dex',
        tab: pokemonPanel.tab || 'caught', id: action.id, evolutionTargetId: null };
      renderPanel();
      return;
    }
    if (['detail','care'].includes(pokemonPanel?.kind) && pokemonPanel.id === action.id && ownsCarePet(pokemonSave, action.id) &&
        ['PET_BALL','PET_PET'].includes(action.type)) {
      careScene?.[action.type === 'PET_BALL' ? 'ball' : 'pet']();
      return;
    }
    if (action.type === 'CARE_OPEN' && pokemonPanel?.kind === 'detail' &&
        pokemonPanel.id === action.id && ownsCarePet(pokemonSave, action.id)) {
      pokemonPanel = {...pokemonPanel, kind:'care'}; renderPanel(); return;
    }
    if (pokemonPanel?.kind === 'care' && action.type === 'CARE_BACK') {
      pokemonPanel = {...pokemonPanel, kind:'detail'}; renderPanel(); return;
    }
    if (pokemonPanel?.kind === 'care' && pokemonPanel.id === action.id &&
        ['CARE_START','CARE_ANSWER','CARE_RETRY','CARE_FEED'].includes(action.type)) {
      const latest = loadPokemonEncounters(storage);
      const next = updatePetCare(latest, action, learningSave.difficulty, now);
      if (next && savePokemonEncounters(storage, next, JSON.stringify(latest.active))) {
        pokemonSave = next;
        if (action.type === 'CARE_FEED') { careScene?.feed(); playCue('collection'); }
      } else {
        pokemonSave = loadPokemonEncounters(storage);
        if (next) notify('돌봄 기록을 저장하지 못했어요. 다시 시도해 주세요.');
      }
      renderPanel(); return;
    }
    if (action.type === 'MEGA_OPEN' && pokemonPanel?.kind === 'detail' &&
        megaForms(pokemonSave, pokemonPanel.id).some(([, index]) => index === action.index)) {
      pokemonPanel = { ...pokemonPanel, kind: 'mega', megaId: action.index };
      renderPanel();
      return;
    }
    if (action.type === 'MEGA_ACTIVATE' && pokemonPanel?.kind === 'mega' &&
        pokemonPanel.id === action.id && pokemonPanel.megaId === action.formId) {
      const latest = loadPokemonEncounters(storage);
      const result = activateMega(latest, action.id, action.formId, now);
      pokemonSave = latest;
      if (result.ok && savePokemonEncounters(storage, result.save, JSON.stringify(latest.active), latest)) {
        pokemonSave = result.save;
        pokemonPanel.message = '';
      } else {
        const reasons = { 'already-active':'이미 메가진화 중이에요.', 'insufficient-energy':'메가 에너지가 더 필요해요.',
          'battle-active':'진행 중인 배틀을 마친 뒤 변신할 수 있어요.', 'not-owned':'먼저 이 포켓몬을 도감에 등록해요.' };
        pokemonPanel.message = reasons[result.reason] || '메가진화를 저장하지 못했어요. 다시 시도해 주세요.';
      }
      renderPanel(); return;
    }
    if (action.type === 'MEGA_BACK' && pokemonPanel?.kind === 'mega') {
      pokemonPanel = { ...pokemonPanel, kind: 'detail' };
      renderPanel();
      return;
    }
    if (action.type === 'POKEMON_DEX_TAB' && pokemonPanel?.kind === 'dex' && ['caught', 'all'].includes(action.tab)) {
      pokemonPanel = { ...pokemonPanel, tab: action.tab, page: 0, scrollTop:0 }; renderPanel(); return;
    }
    if (action.type === 'POKEMON_DEX_SEARCH' && pokemonPanel?.kind === 'dex') {
      pokemonPanel = { ...pokemonPanel, query: String(action.query || '').slice(0, 60), page: 0, scrollTop:0 }; renderPanel(); return;
    }
    if (action.type === 'POKEMON_DEX_PAGE' && pokemonPanel?.kind === 'dex' && Number.isInteger(action.page) && action.page >= 0) {
      pokemonPanel = { ...pokemonPanel, page: action.page, scrollTop:0 }; renderPanel(); return;
    }
    if (action.type === 'POKEMON_DEX_RESET' && pokemonPanel?.kind === 'dex') {
      pokemonPanel = { ...pokemonPanel, kind: 'reset-confirm' }; renderPanel(); return;
    }
    if (action.type === 'POKEMON_DEX_RESET_CANCEL' && pokemonPanel?.kind === 'reset-confirm') {
      pokemonPanel = { ...pokemonPanel, kind: 'dex' }; renderPanel(); return;
    }
    if (action.type === 'POKEMON_DEX_RESET_CONFIRM' && pokemonPanel?.kind === 'reset-confirm') {
      const latest = loadPokemonEncounters(storage);
      if (!savePokemonEncounters(storage, resetPokemonDex(latest), JSON.stringify(latest.active))) {
        notify('도감 기록을 지우지 못했어요. 다시 시도해 주세요.'); return;
      }
      pokemonSave = loadPokemonEncounters(storage); pokemonPanel = { kind: 'dex', tab: 'all', query: '' };
      refreshProgression(); syncWildPokemon(); syncHud(); renderPanel(); notify('포켓몬 도감을 초기화했어요.'); return;
    }
    if (action.type === 'POKEMON_DEX_SELECT' && ['dex', 'detail'].includes(pokemonPanel?.kind) && POKEMON_BY_ID.has(action.id)) {
      pokemonPanel = { ...pokemonPanel, kind: 'detail', id: action.id,
        scrollTop: pokemonPanel.kind === 'dex' ? document.querySelector('#panel .card')?.scrollTop || 0 : pokemonPanel.scrollTop }; renderPanel(); return;
    }
    if (action.type === 'POKEMON_DEX_BACK' && pokemonPanel?.kind === 'detail') { pokemonPanel = { ...pokemonPanel, kind: 'dex' }; renderPanel(); return; }
    if (pokemonPanel || catchMode) {
      const active = pokemonSave.active;
      if (action.type === 'CLOSE') {
        if (pokemonPanel?.kind === 'encounter' && battlePending(active)) notify('메뉴에서 배틀을 이어할 수 있어요.');
        pokemonPanel = null; pause(); syncHud(); renderPanel(); return;
      }
      if (action.type === 'POKEMON_BATTLE_START' && pokemonPanel?.kind === 'encounter' && active?.status === 'question' &&
          active.lastCorrect !== false && !active.originalQuestionId && ownedBattlePartners(pokemonSave).length) {
        pokemonPanel = { kind: 'battle-partner' }; renderPanel(); return;
      }
      if (action.type === 'SELECT_BATTLE_PARTNER' && pokemonPanel?.kind === 'battle-partner') {
        if (!ownedBattlePartners(pokemonSave).some(partner => partner.id === action.id)) return;
        pokemonPanel = {...pokemonPanel, partnerId:action.id};
        renderPanel();
        document.querySelector('#panel-actions button:not(:disabled)')?.focus({preventScroll:true});
        return;
      }
      if (['POKEMON_BATTLE_CANCEL', 'POKEMON_BATTLE_PARTNER', 'POKEMON_BATTLE_TURN', 'POKEMON_BATTLE_RETREAT', 'POKEMON_BATTLE_FINISH'].includes(action.type)) {
        const latest = loadPokemonEncounters(storage);
        if (JSON.stringify(latest.active) !== JSON.stringify(active)) {
          pokemonSave = latest; pokemonPanel = null; syncWildPokemon(); syncHud(); renderPanel(); notify('다른 화면에서 포획 기록이 바뀌었어요.'); return;
        }
        let next, caught = null;
        if (action.type === 'POKEMON_BATTLE_CANCEL' && active?.status === 'question') {
          next = { ...latest, active: { ...active, status: 'question' } }; delete next.active.battle;
        } else if (action.type === 'POKEMON_BATTLE_PARTNER' && pokemonPanel?.kind === 'battle-partner' &&
            !!action.id && pokemonPanel.partnerId === action.id) next = startPokemonBattle(latest, action.id, now);
        else if (action.type === 'POKEMON_BATTLE_TURN' &&
            latest.active?.target.id === action.targetId && latest.active.battle?.turn === action.turn) {
          next = playPokemonBattleTurn(latest, action.move);
        }
        else if (action.type === 'POKEMON_BATTLE_RETREAT') next = retreatPokemonBattle(latest);
        else if (action.type === 'POKEMON_BATTLE_FINISH' && active?.status === 'won' && (!active.battleFirst || action.ball)) {
          caught = settleBattleCapture(latest, now, Math.random, action.ball); next = caught?.save;
        } else if (action.type === 'POKEMON_BATTLE_FINISH') next = finishPokemonBattle(latest, now);
        if (!next || !savePokemonEncounters(storage, next, JSON.stringify(latest.active))) return;
        pokemonSave = next;
        if (active.target.special && action.type === 'POKEMON_BATTLE_FINISH') {
          summonedSpecial = null;
          followDiscoveryTrail = false;
          if (active.target.speciesId === localMew?.speciesId) followingMewMission = false;
          if (active.target.speciesId === localPrism?.speciesId) followPrismClue = false;
          syncStoryButton();
        }
        if (action.type === 'POKEMON_BATTLE_TURN') {
          arena.play(active, next.active, action.move, () => { if (!disposed) renderPanel(); });
        }
        if (action.type === 'POKEMON_BATTLE_CANCEL' || action.type === 'POKEMON_BATTLE_PARTNER') pokemonPanel = { kind: 'encounter' };
        else if (caught) {
          pokemonPanel = null;
          const result = next.lastBattleCapture;
          catchMode = presentation.beginCatchThrow(active.target.id, caught.ball, caught.caught, true)
            ? { kind:'capture', result, field:true } : { kind:'result', result };
          syncWildPokemon(); refreshProgression(); if (caught.caught && active.target.role === 'animal') awardMapStamp();
        } else if (action.type === 'POKEMON_BATTLE_FINISH') {
          pokemonPanel = null; pause(); syncWildPokemon(); refreshProgression();
        }
        syncHud(); renderPanel(); return;
      }
      const answering = action.type === 'POKEMON_ANSWER' && pokemonPanel?.kind === 'encounter' &&
        active?.status === 'question' && active.questionIds[0] === action.questionId;
      const retrying = action.type === 'POKEMON_QUESTION_RETRY' && pokemonPanel?.kind === 'encounter' &&
        active?.questionIds[0] === action.questionId;
      const throwing = action.type === 'POKEMON_THROW' && catchMode?.kind === 'choose' && active?.status === 'choose';
      if (throwing && !ballEligibility(active, action.ball).eligible) {
        notify(ballEligibility(active, action.ball).reason); return;
      }
      if (answering || retrying || throwing) {
        const latest = loadPokemonEncounters(storage);
        if (JSON.stringify(latest.active) !== JSON.stringify(active)) {
          pokemonSave = latest; pokemonPanel = null; catchMode = null; camera.clearFocus(); syncWildPokemon(); syncHud(); renderPanel();
          notify('다른 화면에서 포획 기록이 바뀌었어요.'); return;
        }
        const question = answering || retrying ? getBirdQuestion(active.questionIds[0]) : null;
        const result = answering ? resolveFieldAnswer(latest, action.choiceId, question, now)
          : retrying ? retryFieldQuestion(latest, question, now) : null;
        const next = throwing ? castFieldBall(latest, action.ball) : result?.save;
        if (!next) return;
        if (!savePokemonEncounters(storage, next, JSON.stringify(latest.active))) {
          notify('기록이 바뀌었어요. 다시 시도해 주세요.'); return;
        }
        pokemonSave = next;
        if (throwing) {
          catchMode = { kind:'throw', targetId:active.target.id };
          if (!presentation.beginCatchThrow(active.target.id, action.ball, false)) {
            catchMode = null; pokemonPanel = { kind:next.active.status === 'battle-ready' ? 'battle-partner' : 'encounter' };
          }
        } else if (result.correct) {
          feedbackAt('collection', liveTarget(active.target), {fallbackIfFar:true});
          pokemonPanel = null;
          if (presentation.beginCatchThrow(active.target.id, active.ball, true)) {
            catchVisual = result; catchMode = { kind:'capture', result };
          } else catchMode = { kind:'result', result };
          syncWildPokemon(); refreshProgression();
          if (active.target.role === 'animal') awardMapStamp();
        } else if (result.caught === false) {
          pokemonPanel = null; catchMode = { kind:'result', result };
          syncWildPokemon();
        }
        syncHud(); renderPanel(); return;
      }
      return;
    }
    if (action.type === 'OPEN_EQUIPMENT' && isExploring()) { refreshProgression(); equipmentPanel = 'tools'; pause(); syncHud(); renderPanel(); return; }
    if (action.type === 'SELECT_MAP' && MAPS[action.mapId]) {
      travelTo(action.mapId); return;
    }
    if (action.type === 'CODEX_TAB' && ['birds', 'animals'].includes(action.tab) && learningPanel) {
      codexTab = action.tab; learningPanel = { kind: 'collection', tab: codexTab }; renderPanel(); return;
    }
    if (action.type === 'CODEX_BIRD_SELECT' && learningPanel?.kind === 'collection' && LEARNING_BIRD_BY_ID.has(action.id)) {
      learningPanel = { kind: 'bird-detail', birdId: action.id }; renderPanel(); return;
    }
    if (action.type === 'CODEX_ANIMAL_SELECT' && learningPanel?.kind === 'collection' && MAPS[action.mapId]) {
      learningPanel = { kind: 'animal-detail', mapId: action.mapId }; renderPanel(); return;
    }
    if (action.type === 'CODEX_BACK' && learningPanel) { learningPanel = { kind: 'collection', tab: codexTab }; renderPanel(); return; }
    if (action.type === 'CODEX_BIRD_FIND' && LEARNING_BIRD_BY_ID.has(action.id)) {
      const bird = LEARNING_BIRD_BY_ID.get(action.id);
      if (bird.mapId !== MAP.id) { const url = new URL(location.href); url.searchParams.set('map', bird.mapId); url.searchParams.set('bird', bird.id); location.replace(url.href); return; }
      learningPanel = null; selectedLearningBirdId = bird.id; guideOpen = true; pause(); syncHud(); renderPanel(); return;
    }
    if (action.type === 'CODEX_BIRD_START' && learningPanel?.kind === 'bird-detail' && action.id === learningPanel.birdId) {
      const bird = LEARNING_BIRD_BY_ID.get(action.id);
      if (!bird || bird.mapId !== MAP.id) return;
      learningPanel = learningSave.activeSession ? { kind: 'session-blocked' } : { kind: 'intro', birdId: bird.id, review: false };
      renderPanel(); return;
    }
    if (action.type === 'CODEX_ANIMAL_OBSERVE' && learningPanel?.kind === 'animal-detail' && learningPanel.mapId === MAP.id && isNear()) {
      learningPanel = null; state = reduceEncounter(state, { type: 'INTERACT' }, now); pause(); syncHud(); renderPanel(); return;
    }
    if (action.type === 'CODEX_ANIMAL_RESUME' && learningPanel?.kind === 'animal-detail' && learningPanel.mapId === MAP.id && state.save.activeQuiz) {
      learningPanel = null; state = reduceEncounter(reduceEncounter(state, { type: 'CODEX' }, now), { type: 'RESUME_QUIZ' }, now); pause(); syncHud(); renderPanel(); return;
    }
    if (action.type === 'EQUIPMENT_TAB') { equipmentPanel = 'tools'; refreshProgression(); renderPanel(); return; }
    if (action.type === 'EQUIPMENT_STAMPS') { equipmentPanel = 'stamps'; refreshProgression(); renderPanel(); return; }
    if (action.type === 'EQUIPMENT_CAMERA' && equipmentPanel === 'tools' && progression.cameraOwned) {
      equipmentPanel = 'camera'; renderPanel(); return;
    }
    if (action.type === 'EQUIPMENT_FRAME' && equipmentPanel === 'camera') {
      const target = nearbyPhotoTargets().find(({ target }) => target.id === action.id)?.target;
      const actor = target && presentation.wildPokemon.find(item => item.target.id === target.id);
      if (!actor) { renderPanel(); return; }
      openCamera(); camera.setFocus(actor.position, 1.4); return;
    }
    if (action.type === 'EQUIPMENT_BINOCULARS' && equipmentPanel === 'tools') {
      refreshProgression();
      if (progression.binocularsOwned) { equipmentPanel = 'binoculars'; renderPanel(); }
      return;
    }
    if (action.type === 'BINOCULAR_TARGET' && equipmentPanel === 'binoculars') { openBinoculars(action.id); return; }
    if (action.type === 'PHOTO_SHUTTER' && toolMode === 'camera') {
      const candidate = samplePhotoCandidate();
      if (!candidate) { notify('포켓몬을 화면 중앙에 맞추고 가까이에서 기록해요'); updateToolView(); return; }
      const alreadyRecorded = progression.photoIds.includes(candidate.id);
      progressionJournal = addPhotoId(progressionJournal, candidate.id);
      persistToolJournal(progressionJournal);
      if (!alreadyRecorded) {
        const target = pokemonForSource(candidate.id);
        feedbackAt('collection', target, { fallbackIfFar: true });
        notify(`${target?.name || '포켓몬'}의 이름을 게임 사진 기록에 남겼어요`);
      } else notify('이 자리의 사진 기록은 이미 있어요');
      updateToolView(); return;
    }
    if (action.type==='NEXT_MAP' && mapComplete() && nextMapId()) {
      travelTo(nextMapId()); return;
    }
    if (action.type==='REVISIT_MAP' && mapComplete()) {
      guideOpen=false; discoveryPanel=null; selectedTargetId=null; selectedLearningBirdId=null;
      if(state.mode!=='exploring') { const oldSave=state.save; state=reduceEncounter(state,{type:'CLOSE'},now); if(state.save!==oldSave) saveEncounter(state.save,oldSave.activeQuiz); }
      pause(); syncHud(); renderPanel(); return;
    }
    if (action.type === 'SYNC_CAPTURE') {
      const latest = loadEncounter().save;
      const wasComplete = mapComplete();
      const next = reduceEncounter(state, legacyMap ? { type: 'SYNC_CAPTURE', captured: latest.captured } : { type: 'SYNC_CAPTURE', save: latest }, now);
      if (next !== state) { state = next; if (!wasComplete && mapComplete()) awardMapStamp(); syncLegacyCount(); refreshProgression(); if (!guideOpen && !discoveryPanel) renderPanel(); }
      return;
    }
    if (action.type === 'LEARN_SPECIES' && ['collection', 'bird-detail'].includes(learningPanel?.kind) && LEARNING_BIRD_BY_ID.has(action.id) && action.review && learningSave.collected[action.id]?.observedCount) {
      learningPanel = learningSave.activeSession ? { kind: 'session-blocked' } : { kind: 'intro', birdId: action.id, review: true };
      renderPanel(); return;
    }
    if (action.type === 'LEARN_START' && learningPanel?.kind === 'intro') {
      const bird = LEARNING_BIRD_BY_ID.get(action.birdId);
      const nearbyBird = nearestEncounter();
      const canStart = bird && canStartBirdSession(learningSave, bird.id, MAP.id, {
        review: !!action.review, nearbyBirdId: nearbyBird?.kind === 'learning-bird' ? nearbyBird.id : null,
      });
      const next = canStart && !learningSave.activeSession
        ? buildBirdSession(learningSave, bird.id, bird.mapId, { review: !!action.review }) : null;
      if (!next) { learningPanel = learningSave.activeSession ? { kind: 'session-blocked' } : learningPanel; renderPanel(); return; }
      const expectedSession = learningSave.activeSession;
      learningSave = next;
      if (!saveBirdLearning(learningSave, storage, expectedSession)) notify('새 문제를 저장하지 못해 이번 화면에서만 이어갈 수 있어요');
      learningPanel = { kind: 'session' }; pause(); syncHud(); renderPanel(); return;
    }
    if (action.type === 'LEARN_RESUME' && action.sessionId === learningSave.activeSession?.id) {
      learningPanel = { kind: 'session' }; pause(); syncHud(); renderPanel(); return;
    }
    if (learningPanel) {
      if (action.type === 'CLOSE') {
        learningPanel = null; pause(); syncHud(); renderPanel(); return;
      }
      if (action.type === 'LEARN_HINT' || action.type === 'LEARN_ANSWER' || action.type === 'LEARN_RETRY' || action.type === 'LEARN_CONTINUE' || action.type === 'LEARN_DONE') {
        const previous = learningSave.activeSession;
        if (!previous) return;
        const types = { LEARN_HINT: 'HINT', LEARN_ANSWER: 'ANSWER', LEARN_RETRY: 'RETRY', LEARN_CONTINUE: 'CONTINUE', LEARN_DONE: 'DONE' };
        const next = reduceBirdLearning(learningSave, { ...action, type: types[action.type] }, now);
        if (next === learningSave) return;
        learningSave = next;
        const expected = birdSessionVersion(previous);
        if (!saveBirdLearning(learningSave, storage, expected)) notify('새 학습 기록을 저장하지 못해 이 화면에서만 유지돼요');
        refreshStory();
        const effectTarget = LEARNING_BIRDS_FOR_MAP.find(bird => bird.id === previous.birdId) || position;
        if (action.type === 'LEARN_ANSWER' && getBirdQuestion(birdRound(previous).questionId).answerId === action.choiceId) feedbackAt('correct', effectTarget, { fallbackIfFar: true });
        if (action.type === 'LEARN_CONTINUE' && next.activeSession?.status === 'complete' && !next.activeSession.missedCount) feedbackAt('collection', effectTarget, { fallbackIfFar: true });
        if (action.type === 'LEARN_DONE') learningPanel = { kind: 'collection' };
        else learningPanel = { kind: 'session' };
        syncHud(); renderPanel(); return;
      }
      return;
    }
    if (discoveryPanel) {
      const mission = missionById.get(discoveryPanel.id);
      const question = discoveryPanel.retry || mission;
      if (action.type === 'DISCOVERY_ANSWER' && action.id === discoveryPanel.id && discoveryPanel.kind === 'question' &&
          question.choices.some(choice => choice.id === action.choiceId)) {
        feedbackAt(question.answerId === action.choiceId ? 'correct' : 'retry', REGION.landmarks[action.id]);
        discoveryPanel = { ...discoveryPanel, kind:'feedback', choiceId:action.choiceId };
        renderPanel();
      } else if (action.type === 'DISCOVERY_RETRY' && action.id === discoveryPanel.id && discoveryPanel.kind === 'feedback' &&
          !discoveryPanel.retry && discoveryPanel.choiceId !== question.answerId) {
        const alternate = discoveryRetry(MAP.id, mission);
        if (!alternate) return;
        discoveryPanel = { kind:'question', id:action.id, retry:alternate, choiceOrder:retryChoiceOrder(alternate) };
        renderPanel();
      } else if (action.type === 'DISCOVERY_RECORD' && action.id === discoveryPanel.id && discoveryPanel.kind === 'feedback') {
        if (discoveryPanel.choiceId !== question.answerId) return;
        const firstRecord = !discoverySave.visitedIds.includes(action.id);
        const walkToCamp = action.walkToCamp && firstRecord && MAP.id === 'river-meadow' && action.id === 'riverTracks';
        let recorded = false;
        const opensPassage = firstRecord && MAP.id === 'echo-canyon' && !canEnterMap('prism-depths', storage);
        if (!discoverySave.visitedIds.includes(action.id)) {
          discoverySave = recordDiscovery(discoverySave, action.id, MAP.id);
          if (!saveDiscoveries(discoverySave, storage, MAP.id)) notify('기록을 저장하지 못해 이번 탐험에서만 남겨요');
          else {
            const latest = loadDiscoveries(storage, MAP.id);
            if (latest.valid) discoverySave = mergeDiscoveries(discoverySave, latest.save, MAP.id);
            recorded = latest.valid && latest.save.visitedIds.includes(action.id);
            if (REGION.waterfallBridge && action.id === 'steppingStones')
              dispatch({type:'TRAIL_LOOT', treasureId:'bridge-planks', text:'폭포 다리가 열렸어요!'});
            if (MAP.id === 'cave' && action.id === 'glowTrail')
              dispatch({type:'TRAIL_LOOT', treasureId:'firefly-gate', text:'고목으로 가는 길이 열렸어요!'});
            if (MAP.id === 'sky-ridge' && action.id === 'windChime')
              dispatch({type:'TRAIL_LOOT', treasureId:'ridge-bell', text:'하늘 능선 탐험 완료!'});
          }
        }
        const openedWalk = firstRecord && REGION.passages?.find(passage => passage.requiresDiscovery === action.id);
        const rangBell = firstRecord && MAP.id === 'sky-ridge' && action.id === 'windChime';
        if (firstRecord) feedbackAt(openedWalk ? 'gate' : 'collection', openedWalk || REGION.landmarks[action.id],
          { fallbackIfFar:true, cue:rangBell ? 'bell' : openedWalk ? 'gate' : 'collection' });
        if (rangBell) presentation.ringWindChime();
        if (selectedTargetId === action.id) selectedTargetId = null;
        discoveryPanel = null;
        if (rangBell) storyOpen = true;
        else if (mapComplete()) guideOpen = true;
        awardMapStamp(); refreshProgression(); pause(); syncHud(); renderPanel();
        if (firstRecord && localExpedition) {
          const next = localStoryObjective();
          notify(next?.kind === 'local-discovery' ? '발견했어요! 다음은 ' + REGION.landmarks[next.target].name : '이 지역의 발견 3곳을 기록했어요.');
        }
        if (walkToCamp && recorded) {
          const camp = passageViews.find(passage => passage.to === 'camp' && !passage.locked);
          if (camp) {
            guideOpen = false;
            startMissionWalk({x:camp.x, z:camp.z, reach:.65, exit:camp.to, name:'캠프 입구'});
            return;
          }
        }
        if (openedWalk && !(walkToCamp && !recorded)) notify(MAPS[openedWalk.to].title + ' 입구가 열렸어요.');
        if (firstRecord && localMew && MEW_SEED_IDS.includes(action.id)) {
          const seeds = mewSeeds(progression);
          const route = openedWalk ? MAPS[openedWalk.to].title + ' 입구도 열렸어요.' : '';
          const clue = nextMewSeedLandmark();
          notify([clue ? `별씨 ${seeds}/${MEW_SEED_IDS.length} · 다음은 ${clue.name}이에요.`
            : '별씨 3/3 · 별씨 오솔길을 따라가요!', route].filter(Boolean).join(' '));
        }
        if (opensPassage || (firstRecord && MAP.id === 'cave' && action.id === 'echoCrystal')) notify(prismHint);
      } else if (action.type === 'CLOSE') {
        discoveryPanel = null; pause(); syncHud(); renderPanel();
      }
      return;
    }
    if (guideOpen) {
      if (action.type === 'GUIDE_TARGET' && missionById.has(action.id)) { selectedTargetId = action.id; selectedLearningBirdId = null; renderPanel(); }
      else if (action.type === 'GUIDE_CLEAR') { selectedTargetId = null; renderPanel(); }
      else if ((action.type === 'GUIDE_POKEMON' || action.type === 'GUIDE_BIRD') &&
          pokemonTargets.some(target => target.sourceId === action.id)) { selectedTargetId = null; selectedLearningBirdId = action.id; renderPanel(); }
      else if (action.type === 'GUIDE_BIRD_CLEAR') { selectedLearningBirdId = null; renderPanel(); }
      else if (action.type === 'CLOSE') { guideOpen = false; pause(); syncHud(); renderPanel(); }
      return;
    }
    if (action.type === 'GUIDE_OPEN') {
      if (!isExploring()) return;
      guideOpen = true; pause(); renderPanel(); syncHud(); return;
    }
    if (action.type === 'INTERACT' || action.type === 'TOUCH_POKEMON') {
      if (!isExploring()) return;
      const nearby = encountered;
      if (!nearby) return;
      if (nearby.kind === 'locked-passage') { notify(nearby.clue); return; }
      if (nearby.kind === 'passage') { travelTo(nearby.to, { via:true }); return; }
      if (nearby.kind === 'pokemon') {
        const latest = loadPokemonEncounters(storage);
        pokemonSave = latest;
        const target = visiblePokemonTargets().find(item => item.id === nearby.id);
        if (!target) { syncWildPokemon(); syncHud(); return; }
        const battleFirst = !target.special && ownedBattlePartners(pokemonSave).length > 0;
        const set = target.special || battleFirst ? null : buildMixedQuestionSet(learningSave.difficulty, {
          previousIds: pokemonSave.recentQuestionIds || [], previousSubjects: pokemonSave.recentSubjects || [],
        });
        const sameBattle = latest.active?.target.id === target.id && latest.active.battle;
        if (sameBattle && ['battle','won'].includes(latest.active.status)) {
          notify('멈춘 배틀은 메뉴에서 이어할 수 있어요.'); return;
        }
        const finalized = sameBattle && ['lost','retreated'].includes(latest.active.status)
          ? finishPokemonBattle(latest, now) : null;
        const next = startFieldEncounter(finalized || latest, target, set, now, battleFirst);
        if (!next) {
          if (finalized && savePokemonEncounters(storage, finalized, JSON.stringify(latest.active))) pokemonSave = finalized;
          notify('이 자리에서는 다음 기회에 다시 만나요.'); syncWildPokemon(); syncHud(); return;
        }
        if (!savePokemonEncounters(storage, next, JSON.stringify(latest.active))) {
          pokemonSave = loadPokemonEncounters(storage); syncWildPokemon(); syncHud();
          notify('다른 화면에서 기록이 바뀌었어요. 다시 확인해 주세요.'); return;
        }
        pokemonSave = next;
        if (next.active.status === 'choose') {
          pokemonPanel = null; catchMode = { kind:'choose', targetId:target.id };
        } else pokemonPanel = { kind:next.active.status === 'battle-ready' ? 'battle-partner' : 'encounter' };
        feedbackAt('discovery', target); pause(); renderPanel(); syncHud(); return;
      }
      if (nearby.kind === 'landmark') {
        if (isFinishedWaterfallBridge(nearby)) { startMissionWalk(); return; }
        discoveryPanel = {kind:canReviewObservation(nearby) ? 'record' : 'question', id:nearby.id};
        if (discoveryPanel.kind === 'question') feedbackAt('discovery', nearby);
        pause(); renderPanel(); syncHud(); return;
      }
      if (nearby.kind === 'learning-bird') {
        learningPanel = learningSave.activeSession ? { kind: 'session-blocked' } : { kind: 'intro', birdId: nearby.id, review: false };
        feedbackAt('discovery', nearby); pause(); renderPanel(); syncHud(); return;
      }
    }
    if (action.type === 'CODEX' && !isExploring()) return;
    const latest = loadEncounter().save;
    const synchronized=reduceEncounter(state,legacyMap ? {type:'SYNC_CAPTURE',captured:latest.captured} : {type:'SYNC_CAPTURE',save:latest},now);
    const next = reduceEncounter(synchronized, action, now);
    if (next === state) return;
    const oldSave = state.save;
    const wasComplete = mapComplete();
    state = next;
    pause();
    if (action.type!=='SYNC_CAPTURE' && state.save !== oldSave && !saveEncounter(state.save,oldSave.activeQuiz)) notify('저장할 수 없어 이번 탐험에서만 기록돼요');
    if (action.type === 'INTERACT' && encountered?.kind === 'bird') feedbackAt('discovery', encountered);
    if (action.type === 'ANSWER' && next.feedback?.correct) feedbackAt('correct', REGION.bird, { fallbackIfFar: true });
    if (action.type === 'ANSWER' && next.result?.format === 'general-v1') {
      feedbackAt('correct', REGION.bird, { fallbackIfFar: true });
      if (next.result.newlyCaptured) feedbackAt('collection', REGION.bird, { fallbackIfFar: true });
    }
    if (!wasComplete && mapComplete()) awardMapStamp();
    refreshProgression();
    syncHud();
    renderPanel();
    syncLegacyCount();
  }
  const onCodex = () => dispatch({type:'OPEN_CODEX'});
  const onGuide = () => dispatch({type:'GUIDE_OPEN'});
  const onWorldmap = () => dispatch({ type: 'OPEN_MAP' });
  const onStory = () => dispatch({ type: 'OPEN_STORY' });
  const onResumeBattle = () => dispatch({ type:'RESUME_POKEMON_BATTLE' });
  const onSpecialMissions = () => dispatch({ type:'OPEN_SPECIAL_MISSIONS' });
  const shopButton = document.querySelector('#shop-button');
  const onShop = () => dispatch({type:'OPEN_SHOP'});
  const onEquipment = () => dispatch({ type: 'OPEN_EQUIPMENT' });
  const onToolClose = () => dispatch({ type: 'CLOSE' });
  const onShutter = () => dispatch({ type: 'PHOTO_SHUTTER' });
  const onSoundToggle = () => {
    muted = !muted; soundToggle.setAttribute('aria-pressed', String(muted));
    setText(soundToggle, muted ? '🔕 소리 끔' : '🔔 소리 켜짐');
    if (muted) stopCues();
  };
  const onDifficultyChange = () => {
    if (!isExploring() || learningSave.activeSession) { syncLearningCount(); return; }
    const next = setBirdDifficulty(learningSave, learningDifficulty.value);
    if (next === learningSave) return;
    learningSave = next;
    if (!saveBirdLearning(learningSave, storage, null)) notify('난이도를 저장하지 못해 이 화면에서만 유지돼요');
    syncLearningCount();
  };
  codex.addEventListener('click', onCodex);
  worldmapButton.addEventListener('click', onWorldmap);
  storyButton.addEventListener('click', onStory);
  resumeBattleButton.addEventListener('click', onResumeBattle);
  specialMissionButton.addEventListener('click', onSpecialMissions);
  shopButton.addEventListener('click', onShop);
  equipmentButton.addEventListener('click', onEquipment);
  toolViewClose.addEventListener('click', onToolClose);
  toolViewShutter.addEventListener('click', onShutter);
  guideButton.addEventListener('click', onGuide);
  soundToggle.addEventListener('click', onSoundToggle);
  learningDifficulty.addEventListener('change', onDifficultyChange);
  const onGround = event => {
    if (!isPrimaryCanvasTap(event) || disposed || contextLost) return;
    if (isExploring()) {
      stopMissionWalk();
      const nearbyIds = new Set(nearbyWild().map(target => target.id));
      const rect = canvas.getBoundingClientRect();
      const hit = presentation.wildPokemon.filter(actor => nearbyIds.has(actor.target.id)).map(actor => {
        const point = actor.position.clone().project(camera.camera);
        const x = rect.left + (point.x+1)*rect.width/2, y = rect.top + (1-point.y)*rect.height/2;
        return { id:actor.target.id, distance:Math.hypot(event.clientX-x,event.clientY-y), depth:point.z };
      }).filter(hit => hit.depth >= -1 && hit.depth <= 1 && hit.distance <= 42).sort((a,b) => a.distance-b.distance)[0];
      if (hit) { event.preventDefault(); dispatch({ type:'TOUCH_POKEMON', id:hit.id }); return; }
    }
    if (toolMode === 'camera') {
      const rect = canvas.getBoundingClientRect();
      const target = presentation.learningBirds.map(({ data, group }) => {
        const projected = group.position.clone().project(camera.camera);
        const x = (projected.x + 1) * rect.width / 2 + rect.left;
        const y = (1 - projected.y) * rect.height / 2 + rect.top;
        return { data, group, projected, screenDistance: Math.hypot(event.clientX - x, event.clientY - y),
          worldDistance: Math.hypot(position.x - data.x, position.z - data.z) };
      }).filter(item => [item.projected.x, item.projected.y, item.projected.z, item.screenDistance, item.worldDistance].every(Number.isFinite) &&
        item.projected.x >= -1 && item.projected.x <= 1 && item.projected.y >= -1 && item.projected.y <= 1 &&
        item.projected.z >= -1 && item.projected.z <= 1 && item.worldDistance <= MAX_PHOTO_DISTANCE && item.screenDistance <= 44)
        .sort((a, b) => a.screenDistance - b.screenDistance)[0];
      if (target && camera.setFocus(target.group.position, 1.4)) {
        event.preventDefault(); photoCandidate = null;
        setText(toolViewStatus, `${target.data.name}를 맞췄어요. 중앙에 보이면 사진 기록을 눌러요.`);
      }
      return;
    }
    if (!isExploring()) return;
    hudFocusGuard = false;
    canvas.focus({ preventScroll: true });
    const point = presentation.pick(event,camera.camera);
    if (!point || !world.canStand(point.x,point.z,.25)) return;
    endCrossingFocus();
    destination = point; destinationPointerId = event.pointerId ?? null; presentation.setDestination(point);
  };
  const onDestinationCancel = event => {
    if (!ownsCanvasTap(destinationPointerId, event)) return;
    destination = null; destinationPointerId = null; presentation.setDestination(null);
  };
  canvas.addEventListener('pointerdown', onGround);
  canvas.addEventListener('pointercancel', onDestinationCancel);
  function pause(reason = 'modal') { recordBoundary(reason); stopMissionWalk(); input.clear(); destination = null; destinationPointerId = null; velocity = {x:0,z:0}; previousTime = null; frameClock.reset(); presentation.setDestination(null); }
  const onCompanionVisibility = event => {
    const open = !!event.detail?.open;
    if (companionOpen === open) return;
    companionOpen = open;
    if (open && toolMode) closeToolView(false);
    input.clear(); input.releaseGamepad(); pause(open ? 'companion-open' : 'companion-close');
    syncHud();
  };
  window.addEventListener('eduni-companion-visibility', onCompanionVisibility);
  const hud = document.querySelector('.hud');
  const onToolKeydown = event => {
    if (!toolMode) return;
    if (event.key === 'Escape') { event.preventDefault(); closeToolView(); return; }
    if (event.key !== 'Tab') return;
    const controls = [toolViewShutter, toolViewClose].filter(button => !button.hidden && !button.disabled);
    if (!controls.length) return;
    const first = controls[0], last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    else if (!controls.includes(document.activeElement)) { event.preventDefault(); first.focus(); }
  };
  document.addEventListener('keydown', onToolKeydown);
  const onHudFocus = event => {
    if (missionWalk && storyButton.contains(event.target)) return;
    hudFocusGuard = true; input.releaseGamepad(); pause('hud');
  };
  hud.addEventListener('focusin', onHudFocus);
  hud.addEventListener('pointerdown', onHudFocus);
  const onBlur = () => pause('blur');
  const onFocus = () => { recordBoundary('focus'); refreshPokemonTargets(); };
  const onVisibility = () => { pause('visibility'); if (document.hidden) input.releaseGamepad(); };
  const onLost = event => { event.preventDefault(); contextLost=true; pause('contextlost'); notify('화면이 잠시 멈췄어요. 복구를 기다려 주세요.'); };
  const onRestored = () => { contextLost=false; pause('restored'); notify('다시 탐험할 수 있어요'); };
  const onResize = () => {
    const width=canvas.clientWidth, height=canvas.clientHeight;
    if (!width || !height) return;
    const sizeChange = classifyCanvasSize(canvasSize, { width, height });
    if (sizeChange.changed) { if (sizeChange.major) pause('resize'); else recordBoundary('resize'); }
    canvasSize = { width, height };
    presentation.resize(width,height); camera.resize(width,height); camera.update(position,groundY,0,fieldBattle.frame);
  };
  const onPageHide = () => { recordBoundary('pagehide'); dispose(); };
  const onPageShow = event => { recordBoundary('pageshow'); if(event.persisted && disposed) location.reload(); };
  const onStorage = event => {
    if (event.key === null || event.key === POKEMON_ENCOUNTER_KEY) {
      const previousId = pokemonSave.active?.target.id;
      pokemonSave = loadPokemonEncounters(storage);
      const wasBattleOpen = ['encounter', 'battle-partner'].includes(pokemonPanel?.kind) && !!previousId;
      if (wasBattleOpen) {
        const active = pokemonSave.active;
        if (active?.target.id !== previousId || !active.fieldBallFlow) pokemonPanel = null;
        else if (active.target.special || active.battleFirst) pokemonPanel = {kind:active.status === 'battle-ready' ? 'battle-partner' : 'encounter'};
      }
      if (catchMode?.kind === 'choose' && (pokemonSave.active?.status !== 'choose' ||
        pokemonSave.active.target.id !== catchMode.targetId)) { catchMode = null; camera.clearFocus(); }
      if (['throw','capture','result'].includes(catchMode?.kind)) {
        presentation.endCatchThrow(); catchVisual = null; catchMode = null; camera.clearFocus();
      }
      const settled = pokemonSave.lastBattleCapture;
      if (wasBattleOpen && !pokemonSave.active && settled?.target.id === previousId && settled.target.mapId === MAP.id)
        catchMode = {kind:'result', result:settled};
      syncWildPokemon(); refreshProgression(); syncHud(); renderPanel();
    }
    if (event.key === null || event.key.startsWith('eduni.explore.trail.v1.')) {
      trailHunt.sync();
      if (equipmentPanel === 'stamps') renderPanel();
    }
    if (bridge && event.key === BRIDGE_KEY) { bridge.sync(); renderPanel(); syncHud(); }
    if (event.key === 'eduni.explore.save.v1' || event.key === mapEncounterKey(MAP)) dispatch({type:'SYNC_CAPTURE'});
    if (event.key === DISCOVERY_KEY) {
      const latest = loadDiscoveries(storage, MAP.id);
      if (latest.valid) {
        discoverySave = mergeDiscoveries(discoverySave, latest.save, MAP.id);
        syncProgressCount();
        if (guideOpen || discoveryPanel?.kind === 'feedback') {
          const closeWasFocused = document.activeElement?.id === 'panel-close';
          const focusedLabel = document.activeElement?.textContent;
          renderPanel();
          if (closeWasFocused) document.querySelector('#panel-close').focus();
          else [...document.querySelectorAll('#panel-actions button')].find((button) => button.textContent === focusedLabel)?.focus();
        }
      }
      else if (latest.warning) notify(latest.warning);
    }
    if (event.key === BIRD_LEARNING_KEY) {
      const latest = loadBirdLearning(storage);
      if (latest.valid) {
        learningSave = latest.save;
        if (learningPanel?.kind === 'session') learningPanel = learningSave.activeSession ? { kind: 'session' } : null;
        syncHud();
        if (learningPanel) renderPanel();
      } else if (latest.warning) notify(latest.warning);
    }
    if (event.key === PROGRESSION_SAVE_KEY) {
      const latest = loadProgressionJournal(storage);
      if (latest.valid) {
        const merged = mergeProgressionJournals(progressionJournal, latest.save);
        progressionJournal = merged;
        if (JSON.stringify(merged) !== JSON.stringify(latest.save)) persistToolJournal(merged);
      }
      else if (latest.warning) notify(latest.warning);
    }
    const anyMapKey = event.key === null || Object.values(MAPS).some(map => event.key === (map.id === 'river-meadow' ? EXPLORE_SAVE_KEY : mapEncounterKey(map)) || event.key === discoveryConfig(map.id).key);
    if (anyMapKey || event.key === PROGRESSION_SAVE_KEY || event.key === BIRD_LEARNING_KEY || event.key === POKEMON_ENCOUNTER_KEY) {
      refreshProgression();
      if (storyOpen || mapPanel || equipmentPanel || ['collection', 'bird-detail', 'animal-detail'].includes(learningPanel?.kind)) renderPanel();
    }
  };
  window.addEventListener('resize',onResize); window.addEventListener('blur',onBlur); window.addEventListener('focus',onFocus);
  window.visualViewport?.addEventListener('resize',onResize);
  document.addEventListener('visibilitychange',onVisibility);
  canvas.addEventListener('webglcontextlost',onLost); canvas.addEventListener('webglcontextrestored',onRestored);
  window.addEventListener('pagehide',onPageHide); window.addEventListener('pageshow',onPageShow);
  window.addEventListener('storage',onStorage);
  refreshProgression(); onResize(); renderPanel(); syncHud(); syncLegacyCount();
  loading.hidden=true;
  try { storage?.setItem('eduni.explore.last-map.v1', MAP.id); } catch { /* Optional checkpoint only. */ }
  if (battlePending(pokemonSave.active)) notify('멈춘 배틀이 있어요. 메뉴에서 이어할 수 있어요.');
  if (loaded.warning) notify(loaded.warning);
  if (loadedDiscoveries.warning) notify(loadedDiscoveries.warning);
  if (loadedLearning.warning) notify(loadedLearning.warning);
  if (loadedProgression.warning) notify(loadedProgression.warning);
  if (redirectedFromPrism) notify(prismHint);
  const frameTimes = [];
  let frameMetrics = { averageMs: null, p95Ms: null }, measuredFrames = 0, longFrames = 0, maxFrameMs = 0;
  let nextPokemonRefresh = 0;
  function frame(timestamp) {
    if (megaPanelDeadline !== null && Date.now() >= megaPanelDeadline) renderPanel();
    if(disposed) return;
    if (Date.now() >= nextPokemonRefresh) { nextPokemonRefresh = Date.now() + 10000; refreshPokemonTargets(); }
    const workStart=qaEnabled?performance.now():0;
    const diagnosticsSample=frameDiagnostics?.begin(timestamp,workStart,{focused:document.hasFocus(),visibility:document.visibilityState})||null;
    const realDt=previousTime===null ? 0 : (timestamp-previousTime)/1000; previousTime=timestamp;
    const activeFrame=!document.hidden && !contextLost;
    const hudOwnsFocus = hudFocusGuard && document.activeElement?.matches?.('select, input, textarea, [contenteditable="true"]');
    input.pollGamepad({ modal: !isExploring(), enabled: activeFrame && document.hasFocus() && !companionOpen && (!hudOwnsFocus || !isExploring()), now: timestamp });
    if(!activeFrame) frameClock.reset();
    const framePlan=frameClock.advance(activeFrame ? realDt : 0), dt=framePlan.acceptedSeconds;
    elapsed+=dt;
    if(activeFrame) {
      const walkingThisFrame = !!missionWalk;
      for(let step=0;step<framePlan.steps;step++) {
        const canExplore=isExploring();
        const intent=canExplore?input.direction():{x:0,y:0};
        if(intent.x || intent.y) { stopMissionWalk(); endCrossingFocus(); destination=null; destinationPointerId=null; presentation.setDestination(null); }
        const before=position;
        let stepIntent=intent;
        let options={speed:2.2,radius:.25};
        if(destination) {
          const dx=destination.x-position.x, dz=destination.z-position.z, distance=Math.hypot(dx,dz);
          if(distance<.07 && missionWalk) advanceMissionWalk();
          else if(distance<.07) { destination=null; destinationPointerId=null; presentation.setDestination(null); }
          else {
            stepIntent={x:(dx*camera.basis.right.x+dz*camera.basis.right.z)/distance,y:-(dx*camera.basis.forward.x+dz*camera.basis.forward.z)/distance};
            options.speed=Math.min(2.2,distance*60);
          }
        }
        if(canExplore) {
          const moved=movePlayer(world,position,stepIntent,camera.basis,1/60,options);
          position=moved.position; groundY=moved.groundY;
          if (!missionWalk && moved.movedDistance > 0) autoWalkNeedsManualStep = false;
          velocity={x:(position.x-before.x)*60,z:(position.z-before.z)*60};
          const plannedExit = missionWalk?.goal.exit;
          const exit = moved.movedDistance > 0 && (!missionWalk || plannedExit)
            && crossedPassage(passageViews, before, position, plannedExit);
          if (exit?.locked) notify(exit.clue);
          else if (exit) {
            travelTo(exit.to, { via:true, mission:followPrismClue ? prismMission.speciesId : null }); return;
          }
          if(destination && moved.movedDistance<.0001 && stepIntent !== intent) {
            if (missionWalk) stopMissionWalk('앞길이 막혀 멈췄어요. 미니맵의 길을 확인해요.');
            else { destination=null; destinationPointerId=null; presentation.setDestination(null); }
          }
        } else velocity={x:0,z:0};
      }
      const simulationEnd=qaEnabled?performance.now():0;
      const near=isNear(), captured=animalCaptured(), nearby=nearestEncounter();
      syncHud();
      const mapTargets = livePokemonTargets();
      const trailDestination = localTrailMission && REGION.specialRoute.destination;
      if (!walkingThisFrame && !autoWalkNeedsManualStep && trailDestination && !summonedSpecial && isExploring() &&
          Math.hypot(position.x-trailDestination.x,position.z-trailDestination.z) < 2.8 &&
          specialStatus(localTrailMission,pokemonSave,progression) === 'ready') {
        summonedSpecial = specialTarget(localTrailMission, MAP);
        selectedTargetId = summonedSpecial.sourceId;
        syncStoryButton();
        syncWildPokemon();
        dispatch({type:'TRAIL_LOOT', treasureId:groveLootId, text:`${REGION.specialRoute.title}에서 ${localTrailMission.name}를 발견했어요!`});
      }
      const specialOnMap = mapTargets.find(target => target.special);
      const prismTarget = followPrismClue ? prismGuideTarget() : null;
      const storyObjective = bridge?.q.active ? BRIDGE_SITE : liveStoryTarget();
      const mewObjective = followingMewMission ? nextMewSeedLandmark() || (followDiscoveryTrail && (specialOnMap || trailDestination)) : null;
      const guiding = missionWalk?.goal || mewObjective || prismTarget || storyObjective;
      const bearing = guiding ? directionTo(guiding) : null;
      setText(storyDirection, bearing && bearing.distance > 1.7 ? bearing.arrow : '◎');
      minimap.update(position,timestamp,bridge?.q.active ? BRIDGE_SITE : mewObjective || prismTarget ||
        (followDiscoveryTrail ? trailDestination : storyObjective || specialOnMap), mapTargets);
      trailHunt.update(position, elapsed, !walkingThisFrame && isExploring() && Math.hypot(velocity.x,velocity.z) > .01, trailMotion.matches, trailReward);
      presentation.riverBridge?.update(dt);
      if (crossingFocus && !presentation.riverBridge.crossing) endCrossingFocus();
      presentation.actor.update(position,groundY,velocity,dt,elapsed);
      camera.update(position,groundY,dt,fieldBattle.frame);
      presentation.update(dt,elapsed,near,captured,nearby?.kind === 'learning-bird' ? nearby.id : null);
      presentation.render(camera.camera); updatePassageSign(); updatePokemonLabels(); updateToolView();
      if (catchMode?.kind === 'choose') {
        const anchor = new Vector3(position.x, groundY + .9, position.z).project(camera.camera);
        const rect = canvas.getBoundingClientRect();
        worldCatch.style.setProperty('--anchor-x', rect.left + (anchor.x + 1) * rect.width / 2 + 'px');
        worldCatch.style.setProperty('--anchor-y', rect.top + (1 - anchor.y) * rect.height / 2 + 'px');
      }
      if (catchMode?.kind === 'capture' && presentation.catchThrowDone) {
        presentation.endCatchThrow(); catchVisual = null; syncWildPokemon();
        catchMode = { kind:'result', result:catchMode.result }; syncHud(); renderPanel();
      }
      if (catchMode?.kind === 'throw' && presentation.catchThrowDone) {
        presentation.endCatchThrow(); catchMode = null;
        pokemonPanel = { kind:pokemonSave.active?.status === 'battle-ready' ? 'battle-partner' : 'encounter' };
        syncHud(); renderPanel();
      }
      if(qaEnabled) {
        const renderEnd=performance.now();
        if(realDt>0) { frameTimes.push(realDt*1000); measuredFrames++; if(realDt>.05)longFrames++; maxFrameMs=Math.max(maxFrameMs,realDt*1000); if(frameTimes.length>3600)frameTimes.shift(); }
        if(frameTimes.length && measuredFrames%60===0) {
          const sorted=[...frameTimes].sort((a,b)=>a-b);
          frameMetrics={averageMs:frameTimes.reduce((sum,value)=>sum+value,0)/frameTimes.length,p95Ms:sorted[Math.ceil(sorted.length*.95)-1]};
        }
        const screenPoint=point=>{const projected=point.project(camera.camera);return {x:(projected.x+1)*canvas.clientWidth/2,y:(1-projected.y)*canvas.clientHeight/2};};
        const landmarkGroundScreens=Object.fromEntries(DISCOVERY_MISSIONS.map(({id})=>{const landmark=REGION.landmarks[id];const surface=world.sampleSurface(landmark.x,landmark.z);return[id,screenPoint(new Vector3(landmark.x,surface?.height||0,landmark.z))];}));
        const learningBirdScreens=Object.fromEntries(presentation.learningBirds.map(({data,group})=>[data.id,{ground:screenPoint(new Vector3(data.x,world.sampleSurface(data.x,data.z)?.height||0,data.z)),bird:screenPoint(group.position.clone())}]));
        qa.dataset.renderProfile=renderProfile;
        qa.dataset.state=JSON.stringify({mapId:MAP.id,mapComplete:mapComplete(),animalCaptured:animalCaptured(),position,groundY,mode:state.mode,panelKind:learningPanel?.kind||discoveryPanel?.kind||(guideOpen?'guide':state.mode==='exploring'?'none':state.mode),companionOpen,learningDifficulty:learningSave.difficulty,learningCollectedBirdIds:Object.keys(learningSave.collected).filter(id=>learningSave.collected[id].observedCount>0),learningSession:learningSave.activeSession?{id:learningSave.activeSession.id,birdId:learningSave.activeSession.birdId,index:learningSave.activeSession.index,status:learningSave.activeSession.status,questionId:learningSave.activeSession.questionIds[learningSave.activeSession.index],choiceOrder:learningSave.activeSession.choiceOrder[learningSave.activeSession.index]}:null,learningBirdScreens,learningBirdAnimation:presentation.learningBirdAnimation?.(),effects:presentation.effectStats?.(),near,captured,nearestEncounter:nearby?{kind:nearby.kind,id:nearby.id,distance:nearby.distance}:null,bounds:REGION.bounds,landmarkGroundScreens,visitedDiscoveryIds:discoverySave.visitedIds,selectedTargetId,selectedLearningBirdId,focused:document.hasFocus(),visibility:document.visibilityState,gpu,renderProfile,timing:{simulationMs:simulationEnd-workStart,presentationMs:renderEnd-simulationEnd,totalWorkMs:renderEnd-workStart},diagnostics:diagnosticsSample,selectedCharacterId:presentation.actor.selectedCharacterId,effectiveCharacterId:presentation.actor.effectiveCharacterId,artStatus:presentation.actor.artStatus,actorAssetStatus:presentation.actor.assetStatus,actorAnimation:presentation.actor.animationState,environmentStatus:presentation.environmentStatus,drawCalls:presentation.renderer.info.render.calls,triangles:presentation.renderer.info.render.triangles,frames:frameTimes.length,frameMetrics:{...frameMetrics,longFrames,maxFrameMs},frameClock:{steps:framePlan.steps,droppedSeconds:framePlan.droppedSeconds,remainder:framePlan.remainder},birdGroundScreen:screenPoint(new Vector3(REGION.bird.x,world.sampleSurface(REGION.bird.x,REGION.bird.z).height,REGION.bird.z)),birdScreen:screenPoint(presentation.bird.position.clone()),css:{width:canvas.clientWidth,height:canvas.clientHeight},buffer:{width:canvas.width,height:canvas.height}});
        const qaState = JSON.parse(qa.dataset.state);
        qaState.camera = camera.camera.type;
        qaState.fieldBattle = fieldBattle.snapshot(camera.camera);
        qaState.battleTrees = presentation.battleTreeState;
        qaState.passages = (REGION.passages ?? []).map(({x,z,to,arrival}) => ({
          x,z,to,arrival, screen:screenPoint(new Vector3(x,world.sampleSurface(x,z)?.height ?? 0,z)),
        }));
        qaState.passageTrails = (REGION.passageTrails ?? []).map(path => path.points.map(({x,z}) => ({
          x,z,screen:screenPoint(new Vector3(x,world.sampleSurface(x,z)?.height ?? 0,z)),
        })));
        if (REGION.specialRoute) qaState.specialRoute = REGION.specialRoute.points.map(({x,z}) => ({
          x, z, screen:screenPoint(new Vector3(x,world.sampleSurface(x,z)?.height ?? 0,z)),
        }));
        qaState.wildPokemon = { targets: visiblePokemonTargets().map(target => {
          const actor = presentation.wildPokemon.find(item => item.target.id === target.id);
          return { id: target.id, speciesId: target.speciesId, role: target.role, x: target.x, z: target.z,
            screen: actor ? screenPoint(actor.position.clone()) : null };
        }), models: presentation.wildPokemonState,
          caughtIds: Object.keys(pokemonSave.caught), active: pokemonSave.active && { targetId: pokemonSave.active.target.id,
            status: pokemonSave.active.status, index: pokemonSave.active.index }, panel: pokemonPanel?.kind || null,
          catchMode: catchMode?.kind || null, catchVisual: catchVisual?.target.id || null };
        Object.assign(qaState, { panelKind: storyOpen ? 'field-story' : mapPanel ? 'map' : equipmentPanel ? 'equipment' : pokemonPanel ? `pokemon-${pokemonPanel.kind}` : qaState.panelKind,
          missionWalk: missionWalk?.goal.name || null,
          fieldStory: { count: story.count, nextMap: story.next?.mapId || null, localEarned: story.cards.some(card => card.mapId === MAP.id && card.earned) },
          progression: { mapStamps: progression.mapStamps, photoIds: progression.photoIds, binocularsOwned: progression.binocularsOwned, cameraOwned: progression.cameraOwned,
            maps: progression.maps.map(({ id, status, stamped, complete }) => ({ id, status, stamped, complete })) }, toolMode,
          photoCandidate: photoCandidate ? { id: photoCandidate.id, distance: photoCandidate.distance, x: photoCandidate.x, y: photoCandidate.y, z: photoCandidate.z } : null,
          photoEligible: !!photoCandidate });
        if (bridge) {
          const model=presentation.riverBridge.status();
          qaState.bridge={...bridge.q,...model,site:BRIDGE_SITE,crossingFocus,squirrelScreen:screenPoint(new Vector3(0,.7,model.squirrelZ))};
        }
        qa.dataset.state = JSON.stringify(qaState);
      }
    }
    if(toast.textContent && timestamp>messageUntil) toast.textContent='';
    rafId=requestAnimationFrame(frame);
    if(frameDiagnostics) frameDiagnostics.end(performance.now());
  }
  rafId=requestAnimationFrame(frame);
  function dispose() {
    clearTimeout(careWakeTimer);
    careScene?.dispose();
    arena.clear();
    disposeMegaPreview?.();
    if(disposed)return; disposed=true; cancelAnimationFrame(rafId); input.dispose(); ui.dispose();
    storyButton.removeEventListener('click', onStory);
    resumeBattleButton.removeEventListener('click', onResumeBattle);
    specialMissionButton.removeEventListener('click', onSpecialMissions);
    radio.removeEventListener('click',onRadio);
    window.removeEventListener('resize',onResize); window.removeEventListener('blur',onBlur); window.removeEventListener('focus',onFocus);
    shopButton.removeEventListener('click', onShop);
    document.removeEventListener('keydown', onToolKeydown);
    mapSelect.removeEventListener('focus',onMapFocus); mapSelect.removeEventListener('change',onMapChange);
    hud.removeEventListener('focusin', onHudFocus); hud.removeEventListener('pointerdown', onHudFocus);
    document.removeEventListener('visibilitychange',onVisibility);
    canvas.removeEventListener('pointerdown',onGround); canvas.removeEventListener('pointercancel',onDestinationCancel); codex.removeEventListener('click',onCodex); worldmapButton.removeEventListener('click',onWorldmap); equipmentButton.removeEventListener('click',onEquipment); toolViewClose.removeEventListener('click',onToolClose); toolViewShutter.removeEventListener('click',onShutter); guideButton.removeEventListener('click',onGuide); learningDifficulty.removeEventListener('change',onDifficultyChange);
    canvas.removeEventListener('webglcontextlost',onLost); canvas.removeEventListener('webglcontextrestored',onRestored);
    window.removeEventListener('pagehide',onPageHide); window.visualViewport?.removeEventListener('resize',onResize); presentation.dispose();
    window.removeEventListener('eduni-companion-visibility', onCompanionVisibility);
    hudDetails.forEach(details => details.removeEventListener('toggle', updateHudDetailState));
    soundToggle.removeEventListener('click', onSoundToggle); stopCues();
    if (audioContext && audioContext.state !== 'closed') audioContext.close().catch(() => {});
    window.removeEventListener('storage',onStorage);
    // pageshow must survive pagehide so a bfcache restore can reopen the disposed scene.
  }
  return {dispose};
}
