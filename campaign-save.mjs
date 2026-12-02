import { levels } from './levels.mjs';

const prefix = 'frostberry-checkpoint:v1:';
const checkpointKey = (mode, nextLevel) => prefix + mode + ':' + nextLevel;
const isMode = mode => mode === 1 || mode === 2;
const isNatural = value => Number.isSafeInteger(value) && value >= 0;
const isEffectSet = value => value && typeof value === 'object' && !Array.isArray(value) &&
  Object.values(value).every(seconds => Number.isFinite(seconds) && seconds >= 0);

function hasValidPlayerScores(snapshot, mode) {
  if (!Object.hasOwn(snapshot, 'playerScores') && !Object.hasOwn(snapshot, 'playerNextLifeScores')) return true;
  const {playerScores, playerNextLifeScores} = snapshot;
  return Array.isArray(playerScores) && playerScores.length === mode &&
    Array.isArray(playerNextLifeScores) && playerNextLifeScores.length === mode &&
    Array.from(playerScores).every((score, index) => isNatural(score) &&
      isNatural(playerNextLifeScores[index]) && playerNextLifeScores[index] > score) &&
    playerScores.reduce((total, score) => total + score, 0) === snapshot.score;
}

function isCheckpoint(snapshot, mode, nextLevel) {
  return snapshot && isMode(mode) && snapshot.mode === mode &&
    Number.isInteger(nextLevel) && nextLevel > 0 && nextLevel < levels.length && snapshot.nextLevel === nextLevel &&
    isNatural(snapshot.score) && isNatural(snapshot.nextLifeScore) && snapshot.nextLifeScore > snapshot.score &&
    hasValidPlayerScores(snapshot, mode) &&
    isNatural(snapshot.maxCombo) && isNatural(snapshot.marks) && snapshot.marks <= 3 &&
    Array.isArray(snapshot.lives) && snapshot.lives.length === mode && snapshot.lives.some(Boolean) &&
    snapshot.lives.every(isNatural) &&
    Array.isArray(snapshot.effects) && snapshot.effects.length === mode && snapshot.effects.every(isEffectSet);
}

export function isCampaignCheckpointKey(key) {
  return typeof key === 'string' && key.startsWith(prefix);
}

export function readCampaignCheckpoint(mode, storage) {
  if (!isMode(mode) || !storage) return null;
  for (let nextLevel = levels.length - 1; nextLevel > 0; nextLevel--) {
    let value;
    try {
      value = storage.getItem(checkpointKey(mode, nextLevel));
    } catch {
      return null;
    }
    if (!value) continue;
    try {
      const snapshot = JSON.parse(value);
      if (isCheckpoint(snapshot, mode, nextLevel)) return snapshot;
    } catch {}
  }
  return null;
}

export function saveCampaignCheckpoint(snapshot, storage) {
  if (!storage || !isCheckpoint(snapshot, snapshot?.mode, snapshot?.nextLevel)) return false;
  try {
    storage.setItem(checkpointKey(snapshot.mode, snapshot.nextLevel), JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}
