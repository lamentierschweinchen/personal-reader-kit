import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sight} from '../site/geometry.mjs';

test('at matching corners the triangle fades more rapidly than the pentagon',()=>{
  const triangle=sight({sides:3,rotation:0}), pentagon=sight({sides:5,rotation:0});
  const edge=result=>result.visible[0].light;
  assert.ok(triangle.widthDegrees>0&&pentagon.widthDegrees>0);
  assert.ok(edge(triangle)<edge(pentagon)-0.1);
  assert.ok(Math.abs(triangle.visible[Math.floor(triangle.visible.length/2)].light-1)<0.02);
});

test('turning the triangle changes the falloff, with mirrored views for opposite turns',()=>{
  const corner=sight({sides:3,rotation:0}),side=sight({sides:3,rotation:60});
  const spread=result=>Math.max(...result.visible.map(x=>x.light))-Math.min(...result.visible.map(x=>x.light));
  assert.ok(spread(side)<spread(corner)/3);
  const left=sight({sides:3,rotation:-30}),right=sight({sides:3,rotation:30});
  assert.ok(Math.abs(left.widthDegrees-right.widthDegrees)<0.01);
  assert.ok(Math.abs(left.visible[0].light-right.visible.at(-1).light)<0.01);
});

test('the model rejects unsupported figures and rotations',()=>{
  assert.throws(()=>sight({sides:4}));
  assert.throws(()=>sight({sides:3,rotation:61}));
});
