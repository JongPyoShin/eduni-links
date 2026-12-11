import { MIXED_QUESTIONS_WITH_LEGACY } from './bird_learning_content.js?v=learning-coach-1';
import { EXPEDITION_RETRY_ROWS } from './expedition_retry_rows.js?v=first-expedition-2';
import { LEGACY_RETRY_ROWS } from './legacy_retry_rows.js';
import { DISCOVERY_RETRY_ROWS } from './discovery_retry_rows.js?v=river-track-clues-1';

const originals = new Map(MIXED_QUESTIONS_WITH_LEGACY.map(question => [question.id, question]));
const suffix = '-retry';

function fromRow(question, row, id) {
  if (!row) return null;
  const [prompt, correct, wrong, explanation] = row;
  return { ...question, id, prompt, hint: '', explanation, answerId: id + '-a',
    choices: [{ id: id + '-a', text: correct },
      ...wrong.map((text, index) => ({ id: id + '-w' + (index + 1), text }))] };
}

export function questionRetry(question) {
  if (!question) return null;
  const row = EXPEDITION_RETRY_ROWS[question.id] || LEGACY_RETRY_ROWS[question.id];
  return fromRow(question, row, question.id + suffix);
}

export function questionRetryForId(id) {
  return typeof id === 'string' && id.endsWith(suffix)
    ? questionRetry(originals.get(id.slice(0, -suffix.length))) : null;
}

export function discoveryRetry(mapId, mission) {
  if (mission.retry) return { ...mission, ...mission.retry, id: mission.id + suffix };
  const retry = fromRow(mission, DISCOVERY_RETRY_ROWS[mapId + ':' + mission.id], mission.id + suffix);
  if (retry && mission.trackClue) return { ...retry, trackClue:retry.id };
  return retry;
}

export function retryChoiceOrder(question, random = Math.random) {
  const ids = question.choices.map(choice => choice.id);
  for (let index = ids.length - 1; index > 0; index--) {
    const other = Math.min(index, Math.floor(Math.max(0, random()) * (index + 1)));
    [ids[index], ids[other]] = [ids[other], ids[index]];
  }
  return ids;
}

export const questionHint = question => question?.hint || '묻는 조건을 하나씩 살펴보고 보기와 비교해요.';

export function questionExplanation(question) {
  return question?.explanation || question?.hint || '문제에서 묻는 조건을 하나씩 살펴봐요.';
}
