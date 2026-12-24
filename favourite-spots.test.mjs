import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addFavouriteSpot,
  parseFavourites,
  removeFavouriteSpot,
  renameFavouriteSpot,
  serializeFavourites,
} from './favourite-spots.js';

test('favourite spots add, dedupe, cap, rename, remove, and round-trip JSON', () => {
  let list = [];
  list = addFavouriteSpot(list, { id: 'pier', label: 'South Pier', x: -120, z: 45, scene: 'harbour' });
  list = addFavouriteSpot(list, { id: 'tower', label: 'Martello Tower', x: 10, z: -20, scene: 'red-island' });
  assert.equal(list.length, 2);
  assert.equal(list[0].id, 'tower');

  // Dedupe moves existing spot to front
  list = addFavouriteSpot(list, { id: 'pier', label: 'Harbour Bench', x: -120, z: 45, scene: 'harbour' });
  assert.equal(list.length, 2);
  assert.equal(list[0].id, 'pier');
  assert.equal(list[0].label, 'Harbour Bench');

  list = renameFavouriteSpot(list, 'tower', '  Sunset   Tower  ');
  assert.equal(list.find((s) => s.id === 'tower')?.label, 'Sunset Tower');

  const roundTrip = parseFavourites(serializeFavourites(list));
  assert.equal(roundTrip.length, 2);
  assert.equal(roundTrip[0].query, list[0].query);

  list = removeFavouriteSpot(list, 'pier');
  assert.equal(list.length, 1);
  assert.deepEqual(parseFavourites('{bad json'), []);
});

test('favourite spots enforces max cap', () => {
  let list = [];
  for (let i = 0; i < 6; i++) {
    list = addFavouriteSpot(list, { id: `s-${i}`, label: `Spot ${i}`, x: i * 10, z: 0 }, { max: 3 });
  }
  assert.equal(list.length, 3);
  assert.equal(list[0].id, 's-5');
});
