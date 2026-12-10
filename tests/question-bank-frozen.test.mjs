import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
test('the approved 60-question bank and its generated data remain frozen',async()=>{
 const frozen=JSON.parse(await readFile(new URL('./fixtures/question-bank-frozen.json',import.meta.url),'utf8'));
 for(const [path,hash] of Object.entries(frozen)){
  const content=(await readFile(new URL('../'+path,import.meta.url),'utf8')).replace(/\r\n/g,'\n');
  assert.equal(createHash('sha256').update(content).digest('hex'),hash,'Approved question bank changed: '+path);
 }
});
