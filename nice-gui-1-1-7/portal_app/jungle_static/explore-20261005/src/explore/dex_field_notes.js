import { FIELD_FACTS } from '../../data/pokemon-dex/field_facts.js';
import { HABITAT_POOLS } from './pokemon_habitats.js?v=jungle-habitat-roster-20261202';
import { MAP_CONTENT } from './map_content.js?v=field-clues-20261202';

const traits = {
  hp: '체력', attack: '공격', defense: '방어', specialAttack: '특수공격', specialDefense: '특수방어', speed: '스피드',
};

export function dexFieldNotes(entry) {
  const habitatId = Object.keys(HABITAT_POOLS).find(id => HABITAT_POOLS[id].includes(entry.id));
  const max = Math.max(...Object.values(entry.baseStats));
  const strengths = Object.keys(traits).filter(key => entry.baseStats[key] === max);
  const [height, weight, techniques] = FIELD_FACTS[entry.id];
  return {
    sizeLabel: '키 ' + height / 10 + ' m · 몸무게 ' + weight / 10 + ' kg',
    moves: techniques.map(([name, type, power, category]) => ({ name, type, power, category })),
    habitat: MAP_CONTENT[habitatId].title,
    captureHint: entry.types.some(type => type === '물' || type === '벌레')
      ? '이 포켓몬에게는 넷볼을 쓰면 잡을 확률이 올라가요.'
      : '세 문제를 모두 첫 시도에 맞히면 하이퍼볼을 받아요.',
    observation: strengths.length === 6 ? '여섯 기본 능력치가 모두 같아요.'
      : strengths.map(key => traits[key]).join(' · ') + ' 수치가 가장 높아요.',
  };
}
