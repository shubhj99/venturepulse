import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {snapshotDate,weeks,validateResearch,researchCountries,qualifies} from './dist/funding.js';

test('21 November snapshot uses the latest four fully completed weeks',()=>{
  assert.equal(snapshotDate,'2026-11-21');
  assert.deepEqual(weeks,[{start:'2026-10-19',end:'2026-10-25'},{start:'2026-10-26',end:'2026-11-01'},{start:'2026-11-02',end:'2026-11-08'},{start:'2026-11-09',end:'2026-11-15'}]);
});

test('published research metadata, window and country quotas agree',()=>{
  const doc=JSON.parse(readFileSync(new URL('./dist/research-data.json',import.meta.url),'utf8'));
  assert.equal(doc.researchedAt,snapshotDate);
  assert.equal(doc.windowStart,weeks[0].start);
  assert.equal(doc.windowEnd,weeks[3].end);
  const records=validateResearch(doc.records);
  assert.equal(records.length,50);
  for(const country of researchCountries){assert.equal(records.filter(r=>r.country===country).length,10);assert.equal(qualifies(records,country),true)}
  for(const row of records){assert.equal(row.researchedAt,snapshotDate);assert.ok(row.founders.length>0);for(const founder of row.founders)assert.equal(new URL(founder.sourceUrl).protocol,'https:')}
});
