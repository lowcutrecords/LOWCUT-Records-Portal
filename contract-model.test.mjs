import test from 'node:test';
import assert from 'node:assert/strict';
import {buildContract} from './contract-model.mjs';
const input={title:'Lack',invitationEmail:'test@example.com',status:'pending',type:'band_agreement',pageEs:'Acuerdo',pageEn:'Agreement'};
test('type changes invalidate a pending revision and clear incompatible draft data',()=>{const c=buildContract({type:'release_contract',pageRevision:4,draftData:{release_date:'2030-01-01'},pageContent:{es:'Acuerdo',en:'Agreement'}},input,'test');assert.equal(c.pageRevision,5);assert.deepEqual(c.draftData,{});assert.equal(c.type,'band_agreement');});
test('band contracts require both texts; signed type and data cannot be rewritten',()=>{assert.throws(()=>buildContract({}, {...input,pageEs:'',pageEn:''},'test'),/texto completo/);const c=buildContract({},input,'test');assert.throws(()=>buildContract({...c,status:'signed',signedAt:'2026-11-12'},{...input,type:'release_contract',status:'signed',signedAt:'2026-11-12'},'test'),/conserva/);});
test('legacy release contracts still work and existing other types are preserved',()=>{assert.equal(buildContract({}, {...input,type:'release_contract',pageEs:'',pageEn:''},'test').type,'release_contract');assert.equal(buildContract({type:'legacy_type'}, {...input,type:'legacy_type',pageEs:'',pageEn:''},'test').type,'legacy_type');assert.throws(()=>buildContract({}, {...input,type:'unknown'},'test'));});

import {templates,renderAgreement,validateTerms} from './agreement-terms.mjs';
const label={labelName:'Label Representative',labelCapacity:'Personal',labelAddress:'Address'};
const exclusive={...label,from:'2027-01-01',until:'2027-12-31',scope:'Digital',works:'A',exceptions:'B',deliveries:'C',license:'D',share:'44.5',deductions:'E',settlement:'F',termination:'G'};
const partner={...label,country:'AR',notice:'15',from:'2027-01-01',until:'',campaign:'no'};
const campaign={...partner,campaign:'yes',campaignName:'Press',window:'March',actions:'Promo',exclusive:'None',evidence:'Links',assets:'Photo',unreleased:'no',download:'no',broadcast:'no',shared:'no'};
test('four templates generate complete private ES and EN revisions, without placeholder fields',()=>{
  for(const [type,terms] of Object.entries({release_contract:label,exclusive_artist:exclusive,band_agreement:exclusive,partner_agreement:partner})){
    const b=templates[type],o={...input,type,terms,pageEs:b.es,pageEn:b.en};
    const c=buildContract({},o,'doc');
    assert.equal(c.templateVersion,1);assert.equal(c.pageRevision,1);
    for(const lang of ['es','en']){
      assert.ok(c.pageContent[lang].includes(b[lang]));assert.ok(c.pageContent[lang].includes(label.labelName));
      assert.doesNotMatch(c.pageContent[lang],/\bDNI\b|\[|\]|___|undefined|NaN/);
    }
    assert.equal(buildContract(c,{...o,pageEs:b.es+' Fin.'},'doc').pageRevision,2);
    assert.throws(()=>buildContract({}, {...o,status:'signed'},'doc'));
    assert.throws(()=>buildContract({}, {...o,pageEs:'[Completar]'},'doc'));
  }
});
test('exclusivity has no implicit term, license or split',()=>{
  for(const key of Object.keys(exclusive))assert.throws(()=>validateTerms('exclusive_artist',{...exclusive,[key]:''}));
  for(const v of [{share:'101'},{share:'-1'},{from:exclusive.until},{until:'2027-02-30'}])assert.throws(()=>validateTerms('band_agreement',{...exclusive,...v}));
  assert.match(renderAgreement('exclusive_artist',exclusive,templates.exclusive_artist).pageContent.es,/LOWCUT · 55.5 %/);
});
test('access, download and full broadcast require independent approvals',()=>{
  for(const key of ['unreleased','broadcast','download'])assert.throws(()=>validateTerms('partner_agreement',{...campaign,[key]:'yes'}));
  const content=renderAgreement('partner_agreement',campaign,templates.partner_agreement).pageContent;
  assert.match(content.es,/Autorizar descarga puntual · No/);assert.match(content.en,/Allow broadcast of full tracks · No/);
});
test('shared expenses require the Argentine partner, email approval, campaign and explicit budget',()=>{
  const t={...campaign,shared:'yes',budget:'Posters',currency:'ARS',maximum:'1200',labelShare:'50',emailApproval:'confirmed'};
  for(const v of [{country:'other'},{maximum:'0'},{campaign:'no'},{emailApproval:''},{labelShare:'101'}])assert.throws(()=>validateTerms('partner_agreement',{...t,...v}));
  assert.match(renderAgreement('partner_agreement',{...t,labelShare:'45'},templates.partner_agreement).pageContent.en,/Partner · 55 %/);
});
test('a private offer never silently switches signers or leaks invitation addresses in its URL',()=>{
  const o={...input,type:'partner_agreement',terms:partner};
  const c=buildContract({},o,'id');
  assert.throws(()=>buildContract(c,{...o,invitationEmail:'other@example.com'},'id'));
  assert.equal(c.contractUrl.includes(input.invitationEmail),false);
  assert.throws(()=>buildContract({}, {...o,invitationEmail:'',artistId:'x',uid:'x',role:'artist'},'id'));
  const claimed={...c,artistId:'x',artistIds:['x'],authorizedUids:['x']};
  assert.equal(buildContract(claimed,{...o,invitationEmail:'',artistId:'x',uid:'x',role:'partner'},'id').invitationEmail,c.invitationEmail);
});
