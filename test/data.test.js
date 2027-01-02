import assert from 'node:assert/strict';
import test from 'node:test';
import { outlineSignature, uniqueBuildingOutlines } from '../src/data.js';

test('building outline signature ignores ring start vertex and winding', () => {
  const ring = [[0, 0], [30, 0], [30, 18], [0, 18]];
  assert.equal(outlineSignature([ring]), outlineSignature([[[30, 18], [0, 18], [0, 0], [30, 0]]]));
  assert.equal(outlineSignature([ring]), outlineSignature([[...ring].reverse()]));
});

test('building outline signature distinguishes changed footprints and holes', () => {
  const ring = [[0, 0], [30, 0], [30, 18], [0, 18]];
  assert.notEqual(outlineSignature([ring]), outlineSignature([[[0, 0], [30.2, 0], [30, 18], [0, 18]]]));
  assert.notEqual(outlineSignature([ring]), outlineSignature([ring, [[10, 5], [20, 5], [20, 12], [10, 12]]]));
});

test('duplicate OSM building ways and relations produce one footprint', () => {
  const ring = [[0, 0], [30, 0], [30, 18], [0, 18]];
  const way = { id: 'way-12', t: { building: 'yes' }, outer: [ring], inner: [] };
  const relation = { id: 'relation-4', t: { building: 'apartments', height: '22', 'building:levels': '7' }, outer: [[...ring].reverse()], inner: [] };
  const road = { id: 'road-1', t: { highway: 'residential' }, line: ring };
  assert.deepEqual(uniqueBuildingOutlines([way, relation, road]), [relation, road]);
});
