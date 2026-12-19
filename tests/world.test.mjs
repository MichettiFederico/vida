import test from 'node:test';
import assert from 'node:assert/strict';
import {buildings,positions,canMove,findNearby} from '../src/game/world-data.js';
test('Every playable place has a unique world-space coordinate',()=>{
assert.equal(buildings.length,5);
assert.equal(new Set(buildings.map(p=>p.id)).size,5);
assert.equal(new Set(buildings.map(p=>p.x+','+p.z)).size,5);
assert.deepEqual(buildings.map(p=>[p.x,p.z]),positions.map(p=>[p.x,p.z]));
});
test('Movement blocks scenery and world boundaries, not open roads',()=>{
const blocks=[{x:20,z:20,w:8,d:8}];
assert.equal(canMove(20,20,blocks),false);
assert.equal(canMove(0,0,blocks),true);
assert.equal(canMove(147,0,blocks),false);
assert.equal(canMove(NaN,2,blocks),false);
});
test('Interaction range is precise',()=>{
const objects=[{id:'a',x:3,z:0},{id:'b',x:1,z:0}];
assert.equal(findNearby(0,0,objects)?.id,'b');
assert.equal(findNearby(8,0,objects),null);
});
