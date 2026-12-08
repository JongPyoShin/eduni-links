import { OFFICIAL_FORMS } from './official_form_index.js';
import { POKEMON_3D_MODEL_IDS } from './pokemon_3d_models.js?v=jungle-roaming-patrol-20261203';

export const MEGA_COST = 3;
export const MEGA_DURATION_MS = 10 * 60_000;
export const MEGA_ENERGY_ITEM = 'megaEnergy';

const formTypes = {
  메가리자몽X: ['불꽃', '드래곤'],
  메가갸라도스: ['물', '악'],
  메가메가니움: ['풀', '페어리'],
  메가장크로다일: ['물', '드래곤'],
  메가전룡: ['전기', '드래곤'],
  메가나무킹: ['풀', '드래곤'],
  메가보스로라: ['강철'],
  메가파비코리: ['드래곤', '페어리'],
};

function canonicalId(value) {
  if (typeof value === 'string' && /^[1-9]\d*$/.test(value)) return value;
  return Number.isSafeInteger(value) && value > 0 ? String(value) : null;
}

export function ownsMegaPartner(save, partnerId) {
  const id = canonicalId(partnerId);
  if (!id) return false;
  const record = save?.caught?.[id];
  return !!record && ((Number.isSafeInteger(record.count) && record.count > 0)
    || (Number.isSafeInteger(record.evolvedAt) && record.evolvedAt >= 0));
}

export function megaEnergy(save) {
  const value = save?.items?.[MEGA_ENERGY_ITEM];
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

export function megaForm(partnerId, formId) {
  const partner = canonicalId(partnerId), index = canonicalId(formId);
  if (!index || !POKEMON_3D_MODEL_IDS.has(partner)) return null;
  const row = OFFICIAL_FORMS[partner]?.find(([name, artId]) => name.startsWith('메가') && String(artId) === index);
  if (!row) return null;
  const [name, artId] = row;
  return {formId:artId, name, art:partner + '-' + artId + '.webp', types:formTypes[name]?.slice() ?? null};
}

export function activeMega(save, now = Date.now()) {
  const record = save?.mega;
  if (!Number.isSafeInteger(now) || now < 0 || !Number.isSafeInteger(record?.expiresAt) || record.expiresAt <= now) return null;
  const partnerId = canonicalId(record.partnerId);
  if (!ownsMegaPartner(save, partnerId)) return null;
  const form = megaForm(partnerId, record.formId);
  return form ? {...form, partnerId, expiresAt:record.expiresAt} : null;
}

export function activateMega(save, partnerId, formId, now = Date.now()) {
  const reject = reason => ({ok:false, save, reason});
  if (!Number.isSafeInteger(now) || now < 0 || !Number.isSafeInteger(now + MEGA_DURATION_MS)) return reject('invalid-time');
  if (save?.active?.status === 'battle' || save?.active?.battle?.status === 'battle') return reject('battle-active');
  const id = canonicalId(partnerId), form = megaForm(id, formId);
  if (!form) return reject('invalid-form');
  if (!ownsMegaPartner(save,id)) return reject('not-owned');
  const current = activeMega(save,now);
  if (current?.partnerId === id && current.formId === form.formId) return reject('already-active');
  const energy = megaEnergy(save);
  if (energy < MEGA_COST) return reject('insufficient-energy');
  const mega = {partnerId:id, formId:form.formId, expiresAt:now + MEGA_DURATION_MS};
  return {ok:true, save:{...save, mega, items:{...save.items, [MEGA_ENERGY_ITEM]:energy - MEGA_COST}}};
}
