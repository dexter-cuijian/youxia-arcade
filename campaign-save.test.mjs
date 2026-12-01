import assert from 'node:assert/strict';
import test from 'node:test';
import { readCampaignCheckpoint, saveCampaignCheckpoint } from './campaign-save.mjs';

function memoryStorage() {
  const data = new Map();
  return {
    data,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  };
}

function checkpoint(mode, nextLevel) {
  const effects = [{swift: 3.5, frost: 0, reach: 0}, {swift: 0, frost: 2, reach: 0}];
  return {mode, nextLevel, score: 7400, nextLifeScore: 15000, maxCombo: 6,
    lives: [3, 1].slice(0, mode), effects: effects.slice(0, mode), marks: 1};
}

test('loads the furthest saved stage separately for each player mode', () => {
  const storage = memoryStorage();
  const solo = checkpoint(1, 27);
  const duo = checkpoint(2, 38);
  assert.equal(saveCampaignCheckpoint(duo, storage), true);
  saveCampaignCheckpoint(solo, storage);
  saveCampaignCheckpoint(checkpoint(2, 10), storage);
  assert.deepEqual(readCampaignCheckpoint(1, storage), solo);
  assert.deepEqual(readCampaignCheckpoint(2, storage), duo);
});

test('a damaged newer stage leaves the previous complete checkpoint playable', () => {
  const storage = memoryStorage();
  const previous = checkpoint(2, 10);
  saveCampaignCheckpoint(previous, storage);
  saveCampaignCheckpoint(checkpoint(2, 19), storage);
  const latestKey = Array.from(storage.data.keys()).at(-1);
  storage.setItem(latestKey, '{invalid JSON');
  assert.deepEqual(readCampaignCheckpoint(2, storage), previous);
});

test('reads the previously released chapter checkpoint until a later stage is saved', () => {
  const storage = memoryStorage();
  const legacy = checkpoint(2, 20);
  storage.setItem('frostberry-checkpoint:v1:2:20', JSON.stringify(legacy));
  assert.deepEqual(readCampaignCheckpoint(2, storage), legacy);
  const later = checkpoint(2, 27);
  assert.equal(saveCampaignCheckpoint(later, storage), true);
  assert.deepEqual(readCampaignCheckpoint(2, storage), later);
});

test('autosave accepts stages between the opening and final completion', () => {
  const storage = memoryStorage();
  assert.equal(saveCampaignCheckpoint(checkpoint(2, 0), storage), false);
  const last = checkpoint(2, 49);
  assert.equal(saveCampaignCheckpoint(last, storage), true);
  assert.equal(saveCampaignCheckpoint(checkpoint(2, 50), storage), false);
  assert.deepEqual(readCampaignCheckpoint(2, storage), last);
});

test('invalid checkpoints and unavailable storage leave the game launchable', () => {
  const storage = memoryStorage();
  const bad = {...checkpoint(2, 10), lives: [30000, 0]};
  saveCampaignCheckpoint(bad, storage);
  const badThreshold = {...checkpoint(2, 10), nextLifeScore: 0};
  saveCampaignCheckpoint(badThreshold, storage);
  const allDown = {...checkpoint(2, 10), lives: [0, 0]};
  assert.equal(saveCampaignCheckpoint(allDown, storage), false);
  assert.equal(readCampaignCheckpoint(2, storage), null);
  const unavailable = {
    getItem() { throw new Error('blocked storage'); },
    setItem() { throw new Error('blocked storage'); },
  };
  assert.equal(readCampaignCheckpoint(1, unavailable), null);
  assert.equal(saveCampaignCheckpoint(checkpoint(1, 10), unavailable), false);
});
