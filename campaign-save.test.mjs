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

test('checkpoints preserve life counts above five for each player', () => {
  const storage = memoryStorage();
  const solo = {...checkpoint(1, 10), lives: [6]};
  const duo = {...checkpoint(2, 10), lives: [12, 7]};
  assert.equal(saveCampaignCheckpoint(solo, storage), true);
  assert.equal(saveCampaignCheckpoint(duo, storage), true);
  assert.deepEqual(readCampaignCheckpoint(1, storage), solo);
  assert.deepEqual(readCampaignCheckpoint(2, storage), duo);
});

test('checkpoints round-trip independent player scores and milestones', () => {
  const storage = memoryStorage();
  const duo = {...checkpoint(2, 14), playerScores: [5100, 2300], playerNextLifeScores: [15000, 5000]};
  const solo = {...checkpoint(1, 14), playerScores: [7400], playerNextLifeScores: [15000]};
  assert.equal(saveCampaignCheckpoint(duo, storage), true);
  assert.equal(saveCampaignCheckpoint(solo, storage), true);
  assert.deepEqual(readCampaignCheckpoint(2, storage), duo);
  assert.deepEqual(readCampaignCheckpoint(1, storage), solo);
});

test('invalid personal scores leave the previous legacy checkpoint playable', () => {
  const storage = memoryStorage();
  const legacy = checkpoint(2, 14);
  saveCampaignCheckpoint(legacy, storage);
  const next = checkpoint(2, 15);
  const milestones = [15000, 5000];
  const invalid = [
    {playerScores: [5100, 2300]},
    {playerNextLifeScores: milestones},
    {playerScores: [7400], playerNextLifeScores: milestones},
    {playerScores: [5500, 2000], playerNextLifeScores: milestones},
    {playerScores: [5100, 2300], playerNextLifeScores: [15000, 2300]},
    {playerScores: [-1, 7401], playerNextLifeScores: [5000, 15000]},
    {playerScores: [5100.5, 2299.5], playerNextLifeScores: milestones},
    {playerScores: [5100, 2300], playerNextLifeScores: [15000, Number.MAX_SAFE_INTEGER + 1]},
  ];
  for (const scores of invalid) {
    assert.equal(saveCampaignCheckpoint({...next, ...scores}, storage), false);
    storage.setItem('frostberry-checkpoint:v1:2:15', JSON.stringify({...next, ...scores}));
    assert.deepEqual(readCampaignCheckpoint(2, storage), legacy);
  }
});

test('invalid checkpoints and unavailable storage leave the game launchable', () => {
  const storage = memoryStorage();
  for (const invalidLives of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(saveCampaignCheckpoint({...checkpoint(2, 10), lives: [invalidLives, 1]}, storage), false);
  }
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
