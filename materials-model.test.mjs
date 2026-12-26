import assert from 'node:assert/strict';
import test from 'node:test';
import {activeProfile,inTerm,scopesFor,permissions,parseDrive,publicFile,destination,buildMaterial,localDate} from './materials-model.mjs';
const profile={uid:'radio1',active:true,role:'partner'};
const terms={from:'2020-02-01',until:'',campaign:'no'};
const signed={id:'contract',type:'partner_agreement',signedBy:profile.uid,authorizedUids:[profile.uid],active:true,status:'signed',terms,signature:{acceptedText:'Text'},labelSignature:{uid:'admin'}};
const link='https://drive.google.com/file/d/Example_1234-56/view?usp=sharing';
const sample={title:'Title',usage:'Listen only',link,kind:'unreleased',approved:true,confirmed:true};
test('only active admins and partners can open materials',()=>{
  for(const p of [null,{...profile,active:false},{...profile,archiveOnly:true},{...profile,role:'artist'}])assert.equal(activeProfile(p),false);
  assert.ok(activeProfile(profile));assert.ok(activeProfile({...profile,role:'admin'}));
});
test('private scope requires both signatures, the assigned partner, active agreement and dates',()=>{
  for(const delta of [{active:false},{signature:null},{labelSignature:null},{status:'pending'},{signedBy:'other'},{type:'band_agreement'},{authorizedUids:[]},{authorizedUids:['other']},{terms:{from:'2099-01-01',until:''}}]){
    assert.deepEqual(scopesFor(profile,[{...signed,...delta}]),[]);
  }
  assert.deepEqual(scopesFor({...profile,uid:'other'},[signed]),[]);
  assert.deepEqual(scopesFor(profile,[signed]),[signed]);
  const dated={...signed,terms:{...terms,until:'2020-02-03'}};
  assert.ok(inTerm(dated,'2020-02-03'));assert.ok(!inTerm(dated,'2020-02-04'));
});
test('only canonical Drive file IDs go into private records',()=>{
  for(const s of ['https://drive.google.com/drive/folders/Example_1234-56','https://drive.google.com.evil.test/file/d/Example_1234-56/view','http://drive.google.com/file/d/Example_1234-56/view','https://somewhere.test@drive.google.com/open?id=Example_1234-56','javascript:alert(2)'])assert.equal(parseDrive(s),'');
  assert.equal(parseDrive(link),'Example_1234-56');
  assert.equal(parseDrive('https://drive.google.com/open?id=Example_1234-56'),parseDrive(link));
  assert.equal(destination({file:'../file'},true),'');
});
test('an unreleased recording requires verification, artist approval and defaults to preview',()=>{
  const item=buildMaterial(sample,signed);
  assert.equal(item.download,false);assert.equal(item.broadcast,false);
  assert.equal(destination(item,true),'https://drive.google.com/file/d/Example_1234-56/preview');
  assert.equal(JSON.stringify(item).includes('usp='),false);
  for(const delta of [{confirmed:false},{approved:false},{download:true},{broadcast:true},{title:' '},{usage:''}])assert.throws(()=>buildMaterial({...sample,...delta},signed));
  assert.throws(()=>buildMaterial({...sample,file:'Song.mp3'}));
});
test('download and broadcast depend on separate per-file annex permissions',()=>{
  const c={...signed,terms:{...terms,campaign:'yes',unreleased:'yes',permission:'artist',download:'yes',downloadScope:'Only A'}};
  assert.equal(buildMaterial(sample,c).download,false);
  assert.equal(buildMaterial({...sample,download:true},c).download,true);
  assert.throws(()=>buildMaterial({...sample,broadcast:true},c));
  assert.throws(()=>buildMaterial(sample,{...c,terms:{...c.terms,unreleased:'no'}}));
  const other={...c,terms:{...c.terms,download:'no',broadcast:'yes',broadcastScope:'Radio'}};
  assert.equal(buildMaterial({...sample,broadcast:true},other).broadcast,true);
  assert.equal(permissions(other,'logo').broadcast,false);
  assert.throws(()=>buildMaterial({...sample,download:true},other));
});
test('public articles use a single repository filename and cannot expose private references',()=>{
  for(const s of ['../press.pdf','file.png?ref=1','https://example.com/a.jpg','song.html','notes.md','clip.mp3#','sub/name.mp4'])assert.ok(!publicFile(s));
  const item=buildMaterial({title:'Radio',kind:'logo',file:'Logo A.webp',usage:'Credit',confirmed:true});
  assert.match(destination(item,false),/assets\/partners\/Logo%20A.webp$/);
  assert.equal(destination(item,true),'');
});
test('publication embargo round trips across midnight in Argentina',()=>{
  const m=buildMaterial({...sample,embargo:'2027-01-31T23:45'},signed);
  assert.equal(m.embargo.toISOString(),'2027-02-01T02:45:00.000Z');
  assert.equal(localDate(m.embargo),'2027-01-31T23:45');
  assert.throws(()=>buildMaterial({...sample,embargo:'2027-02-29T10:10'},signed));
});
