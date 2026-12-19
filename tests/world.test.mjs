import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildings,
  positions,
  canMove,
  findNearby,
} from '../src/game/world-data.js';
test('Every playable place has a unique world-space coordinate', () => {
  assert.equal(buildings.length, 6);
  assert.equal(new Set(buildings.map((p) => p.id)).size, 6);
  assert.equal(new Set(buildings.map((p) => p.x + ',' + p.z)).size, 6);
  assert.deepEqual(
    buildings.map((p) => [p.x, p.z]),
    positions.map((p) => [p.x, p.z]),
  );
});
test('Movement blocks scenery and world boundaries, not open roads', () => {
  const blocks = [{ x: 20, z: 20, w: 8, d: 8 }];
  assert.equal(canMove(20, 20, blocks), false);
  assert.equal(canMove(0, 0, blocks), true);
  assert.equal(canMove(147, 0, blocks), false);
  assert.equal(canMove(NaN, 2, blocks), false);
});
test('Interaction range is precise', () => {
  const objects = [
    { id: 'a', x: 3, z: 0 },
    { id: 'b', x: 1, z: 0 },
  ];
  assert.equal(findNearby(0, 0, objects)?.id, 'b');
  assert.equal(findNearby(8, 0, objects), null);
});

import { walk, drive, carFits } from '../src/game/motion.js';
test('Walking respects view direction, diagonal speed and walls', () => {
  const p = { x: 0, z: 0, yaw: Math.PI / 2 };
  walk(p, 0, 1, 2, []);
  assert.equal(p.x, -2);
  walk(p, 0, 1, 1, [{ x: -3, z: 0, w: 1, d: 1 }]);
  assert.equal(p.x, -2);
  walk(p, 1, 1, 1, []);
  assert.ok(Math.abs(Math.hypot(p.x + 2, p.z) - 1) < 1e-6);
});
test('A driven car stays on the map and stops before an obstacle', () => {
  const v = { x: 0, z: 0, yaw: 0, speed: 0 },
    obstacles = [{ x: 0, z: -10, w: 10, d: 2 }];
  for (let i = 0; i < 2000; i++) drive(v, 0, 1, 1 / 60, obstacles);
  assert.ok(carFits(v, obstacles) && v.z < -6 && v.z > -7);
  assert.ok(!carFits({ ...v, x: 146 }, []));
});
