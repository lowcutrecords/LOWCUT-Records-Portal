import test from 'node:test';
import assert from 'node:assert/strict';
import {archiveSelection,buenosAiresDay,expired,retentionMs} from './access-policy.mjs';
test('only Firestore timestamps at least 90 days old expire',()=>{
  const now=Date.now(),t=now-retentionMs;
  assert.equal(expired({toMillis:()=>t+1},now),false);
  assert.equal(expired({toMillis:()=>t},now),true);
  assert.equal(expired({toMillis:()=>t-1000},now),true);
  for(const v of [null,0,'2020-01-01',undefined])assert.equal(expired(v,now),false);
});
test('read-only archive is limited to assigned history, including legacy PDFs',()=>{
  const base={authorizedUids:['a']};
  const docs=[{...base,id:'1',status:'signed'},{...base,id:'2',contractUrl:'https://example.org/c.pdf'},{...base,id:'3',contractUrl:'https://example.org/c.pdf',status:'pending'},{id:'4',status:'signed',authorizedUids:['b']}];
  const releases=[{...base,id:'r1',releaseDate:'23/12/2026'},{...base,id:'r2',releaseDate:'2027-01-02'},{...base,id:'r3',status:'presave'}];
  const day=buenosAiresDay(new Date('2026-12-26T02:59:59Z'));
  assert.equal(day,'2026-12-25');
  assert.deepEqual(archiveSelection('a',docs,releases,day),{archiveContractIds:['1','2'],archiveReleaseIds:['r1']});
});
