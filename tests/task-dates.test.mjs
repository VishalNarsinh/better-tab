import test from 'node:test';
import assert from 'node:assert/strict';
import {parseTask} from '../js/tasks.js';

test('task dates use the local calendar and handle noon and midnight',()=>{
  const parse = s => parseTask(s,new Date(2026,11,31,23,59));
  assert.deepEqual(parse('Gym tomorrow at 6pm'),{text:'Gym',due:'2027-01-01',time:'18:00'});
  assert.deepEqual(parse('Read Friday at 12am'),{text:'Read',due:'2027-01-01',time:'00:00'});
  assert.deepEqual(parse('Lunch today at 12:15 pm'),{text:'Lunch',due:'2026-12-31',time:'12:15'});
  assert.deepEqual(parse('Hike 2028-02-29 14:00'),{text:'Hike',due:'2028-02-29',time:'14:00'});
  for (const text of ['Test 2027-02-29','Call tomorrow at 14pm','Plan today at 24:01','Read chapter 4']) {
    assert.deepEqual(parse(text),{text});
  }
});
