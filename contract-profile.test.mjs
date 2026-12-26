import {dateKey,minimumReleaseDate,addCalendarDays} from './contract-dates.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {buildContract} from './contract-model.mjs';
const require=createRequire(process.env.LOWCUT_TEST_DEPS||import.meta.url);
const {initializeTestEnvironment,assertFails,assertSucceeds}=require('@firebase/rules-unit-testing');
const {doc,setDoc,getDoc,updateDoc,deleteDoc,getDocs,collection,query,where,writeBatch,serverTimestamp,Timestamp}=require('firebase/firestore');
const common=`function signedIn(){return request.auth != null;} function myProfile(){return get(/databases/$(database)/documents/users/$(request.auth.uid));} function isActive(){return signedIn() && myProfile().data.active == true;} function isAdmin(){return isActive() && myProfile().data.role == 'admin';} function authorized(){return isActive() && request.auth.uid in resource.data.get('authorizedUids',[]);}`;
const rules=process.env.LOWCUT_RULES_FILE?fs.readFileSync(process.env.LOWCUT_RULES_FILE,'utf8'):`rules_version = '2'; service cloud.firestore { match /databases/{database}/documents { ${common} ${fs.readFileSync(new URL('./contract-profile.rules.fragment',import.meta.url),'utf8')} ${fs.readFileSync(new URL('./archive-access.rules.fragment',import.meta.url),'utf8')} } }`;
const env=await initializeTestEnvironment({projectId:'demo-lowcut-contracts',firestore:{host:'127.0.0.1',port:Number(process.env.LOWCUT_EMULATOR_PORT||8099),rules}});
const contract={title:'Release',status:'pending',active:true,artistId:'',artistIds:[],authorizedUids:[],invitationEmail:'new@example.com',pageRevision:1};
const identity={uid:'new',email:'new@example.com',emailVerified:true};
let checks=0;async function pass(action){await assertSucceeds(action);checks++;}async function fail(action){await assertFails(action);checks++;}
const db=env.authenticatedContext('new',{email:'new@example.com',email_verified:true}).firestore();
const admin=env.authenticatedContext('admin',{email:'admin@example.com',email_verified:true}).firestore();
const wrong=env.authenticatedContext('other',{email:'other@example.com',email_verified:true}).firestore();
try{
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx=>{
    const d=ctx.firestore();await setDoc(doc(d,'users','admin'),{active:true,role:'admin'});
    await setDoc(doc(d,'contracts','invite'),contract);await setDoc(doc(d,'contracts','second'),{...contract});
    await setDoc(doc(d,'contracts','disabled'),{...contract,active:false});
    await setDoc(doc(d,'contracts','prueba2sdfsfda3gmailcom'),{...contract,title:'prueba2',status:'signed'});
    await setDoc(doc(d,'contracts','prueba2sdfsfda3gmailcomv1794345602835'),{...contract,title:'prueba2',status:'signed'});
    await setDoc(doc(d,'contracts','real-signed'),{...contract,title:'prueba2',status:'signed'});
    await setDoc(doc(d,'contracts','prueba2other'),{...contract,title:'prueba2',status:'signed'});
  });
  await pass(getDoc(doc(db,'contracts','invite')));
  await fail(getDoc(doc(wrong,'contracts','invite')));
  await fail(getDocs(collection(db,'contracts')));
  await fail(getDoc(doc(env.unauthenticatedContext().firestore(),'contracts','invite')));
  await fail(getDoc(doc(env.authenticatedContext('new',{email:'new@example.com',email_verified:false}).firestore(),'contracts','invite')));
  const docs={artistId:'new',user:{active:true,artistId:'new',email:'new@example.com',name:'Artist',role:'artist',registrationContractId:'invite'},artist:{active:true,name:'Artist'}};
  await fail(setDoc(doc(db,'users','new'),docs.user)); // Must create artist atomically.
  await fail(setDoc(doc(db,'users','other'),{...docs.user,role:'admin'}));
  const batch=writeBatch(db);batch.set(doc(db,'users','new'),docs.user);batch.set(doc(db,'artists',docs.artistId),docs.artist);batch.update(doc(db,'contracts','invite'),{artistId:'new',artistIds:['new'],authorizedUids:['new'],updatedAt:serverTimestamp()});await pass(batch.commit());
  await pass(updateDoc(doc(db,'contracts','invite'),{artistId:'new',artistIds:['new'],authorizedUids:['new'],updatedAt:serverTimestamp()}));
  const visible=await assertSucceeds(getDocs(query(collection(db,'contracts'),where('authorizedUids','array-contains','new'))));assert.equal(visible.size,1);checks++;
  await pass(updateDoc(doc(db,'users','new'),{name:'Edited'}));
  await pass(updateDoc(doc(db,'artists','new'),{name:'Edited'}));
  await fail(updateDoc(doc(db,'users','new'),{role:'admin'}));
  await fail(updateDoc(doc(db,'users','new'),{artistId:'someone-else'}));
  await fail(updateDoc(doc(db,'artists','new'),{active:false}));
  const sign={status:'signed',artistId:'new',artistIds:['new'],authorizedUids:['new'],signedAt:dateKey(),signedAtTimestamp:serverTimestamp(),signedBy:'new',updatedAt:serverTimestamp(),
    signature:{name:'Legal Name',legalName:'Legal Name',email:'new@example.com',contactEmail:'contact@example.com',language:'es',acceptedText:'Accepted contract',pageRevision:1},
    releaseData:{legal_name:'Legal Name',electronic_signature:'Legal Name',email:'contact@example.com',signature_date:dateKey(),release_date:minimumReleaseDate(new Date()),contract_accept:'Sí',signature_confirm:'Sí',rights_confirm:'Sí',third_party_confirm:'Sí',fraud_confirm:'Sí'}};
  await fail(updateDoc(doc(db,'contracts','disabled'),sign));
  await fail(updateDoc(doc(db,'contracts','invite'),{...sign,signature:{...sign.signature,pageRevision:2}}));
  await fail(updateDoc(doc(db,'contracts','invite'),{...sign,pageContent:{es:'tampered'}}));
  await fail(updateDoc(doc(db,'contracts','invite'),{...sign,authorizedUids:['new','other']}));
  await fail(updateDoc(doc(db,'contracts','invite'),{...sign,releaseData:{...sign.releaseData,release_date:addCalendarDays(minimumReleaseDate(new Date()),-1)}}));
  await fail(updateDoc(doc(db,'contracts','invite'),{...sign,signedAt:addCalendarDays(dateKey(),-1),releaseData:{...sign.releaseData,signature_date:addCalendarDays(dateKey(),-1)}}));
  await pass(updateDoc(doc(db,'contracts','invite'),sign));
  await fail(updateDoc(doc(db,'contracts','invite'),sign));
  await fail(updateDoc(doc(admin,'contracts','invite'),{pageContent:{es:'rewrite'}}));
  await fail(deleteDoc(doc(admin,'contracts','invite')));
  await fail(deleteDoc(doc(db,'contracts','prueba2sdfsfda3gmailcom')));
  await fail(deleteDoc(doc(admin,'contracts','real-signed')));
  await fail(deleteDoc(doc(admin,'contracts','prueba2other')));
  await pass(deleteDoc(doc(admin,'contracts','prueba2sdfsfda3gmailcom')));
  await pass(deleteDoc(doc(admin,'contracts','prueba2sdfsfda3gmailcomv1794345602835')));
  const labelSignature={name:'Label Representative',uid:'admin',email:'admin@example.com',statement:'Declaro que actúo como representante autorizado de LOWCUT// Records y acepto este contrato en nombre del sello.',signedAtTimestamp:serverTimestamp()};
  await fail(updateDoc(doc(db,'contracts','invite'),{labelSignature:{...labelSignature,uid:'new',email:'new@example.com'},updatedAt:serverTimestamp()}));
  await fail(updateDoc(doc(admin,'contracts','invite'),{labelSignature:{...labelSignature,statement:''},updatedAt:serverTimestamp()}));
  await pass(updateDoc(doc(admin,'contracts','invite'),{labelSignature,updatedAt:serverTimestamp()}));
  assert.equal((await getDoc(doc(admin,'contracts','invite'))).data().signature.name,'Legal Name');
  await fail(updateDoc(doc(admin,'contracts','invite'),{labelSignature:{...labelSignature,name:'Replacement'},updatedAt:serverTimestamp()}));
  await pass(updateDoc(doc(admin,'contracts','invite'),{active:false,updatedAt:serverTimestamp()}));
  const bandData={legal_name:'Legal Name',artist_name:'Lack',email:'contact@example.com',electronic_signature:'Legal Name',signature_date:dateKey(),representative_role:'member',band_members:'Legal Name\nSecond Member',authority_file_name:'authorization.pdf',authority_file_data:'JVBERi0xLjQK',authority_confirm:'Sí',contract_accept:'Sí',signature_confirm:'Sí',rights_confirm:'Sí',third_party_confirm:'Sí',fraud_confirm:'Sí'};
  await pass(setDoc(doc(admin,'contracts','band'),{...contract,type:'band_agreement',artistId:'new',authorizedUids:['new'],pageContent:{es:'Accepted contract',en:'Accepted agreement'}}));
  const bandSign={...sign,releaseData:bandData};
  await fail(updateDoc(doc(wrong,'contracts','band'),bandSign));
  await fail(getDoc(doc(wrong,'contracts','band')));
  await fail(updateDoc(doc(db,'contracts','band'),{...bandSign,type:'release_contract'}));
  await fail(updateDoc(doc(db,'contracts','band'),{...bandSign,releaseData:{...bandData,authority_file_data:'',authority_file_name:''}}));
  await fail(updateDoc(doc(db,'contracts','band'),{...bandSign,releaseData:{...bandData,authority_file_data:'JVBERi0'+'A'.repeat(204800)}}));
  await fail(updateDoc(doc(db,'contracts','band'),{...bandSign,releaseData:{...bandData,band_members:'Bad data'}}));
  await fail(updateDoc(doc(db,'contracts','band'),{...bandSign,releaseData:{...bandData,band_members:'Legal Name|12345678\nSecond Member|invalid'}}));
  await fail(updateDoc(doc(db,'contracts','band'),{...bandSign,releaseData:{...bandData,representative_dni:'99999999'}}));
  await fail(updateDoc(doc(db,'contracts','band'),{...bandSign,releaseData:{...bandData,authority_confirm:'No'}}));
  await fail(updateDoc(doc(db,'contracts','band'),{...bandSign,releaseData:{...bandData,role:'admin'}}));
  await fail(updateDoc(doc(db,'contracts','second'),bandSign)); // Release contracts still need a real release date.
  await pass(updateDoc(doc(db,'contracts','band'),bandSign));
  const bandSaved=(await getDoc(doc(admin,'contracts','band'))).data();assert.equal(bandSaved.releaseData.band_members,bandData.band_members);assert.equal(bandSaved.releaseData.release_date,undefined);checks++;
  await fail(updateDoc(doc(db,'contracts','band'),{releaseData:{...bandData,band_members:'Rewritten|12345678'}}));
  await fail(updateDoc(doc(admin,'contracts','band'),{type:'release_contract'}));
  await fail(updateDoc(doc(admin,'contracts','band'),{releaseData:{...bandData,authority_file_data:''}}));
  await pass(updateDoc(doc(admin,'contracts','band'),{labelSignature,updatedAt:serverTimestamp()}));
  // Archive reads use frozen IDs plus the current per-user grants.
  const assigned={authorizedUids:['new'],title:'Released'};
  await pass(setDoc(doc(admin,'releases','old'),assigned));
  await pass(setDoc(doc(admin,'releases','future'),assigned));
  await pass(setDoc(doc(admin,'contracts','private'),{...contract,status:'signed',invitationEmail:''}));
  // Each test uses the emulator's isolated project and synthetic identities.
  const labelTerms={labelName:'Label Representative',labelCapacity:'Personal',labelAddress:'Address'};
  const soloTerms={...labelTerms,from:'2027-01-01',until:'2028-01-01',scope:'digital',works:'new',exceptions:'none',deliveries:'plan',license:'track',share:'40',deductions:'none',settlement:'terms',termination:'notice'};
  const mediaTerms={...labelTerms,from:'2027-01-01',until:'',country:'AR',campaign:'no',notice:'15'};
  const media=env.authenticatedContext('media',{email:'media@example.com',email_verified:true}).firestore();
  for(const [type,terms] of Object.entries({partner_agreement:mediaTerms,release_contract:labelTerms,exclusive_artist:soloTerms,band_agreement:soloTerms})){
    const outlet=type==='partner_agreement',target=outlet?media:db,uid=outlet?'media':'new';
    const invitationEmail=uid+'@example.com';
    const offer=buildContract({},{...contract,type,invitationEmail,terms,pageEs:'Acuerdo',pageEn:'Agreement'},type);
    const path=client=>doc(client,'contracts',type);
    await pass(setDoc(path(admin),offer));
    if(outlet){
      const wb=writeBatch(media);
      wb.set(doc(media,'users',uid),{...docs.user,name:'Station',artistId:uid,email:invitationEmail,role:'partner',registrationContractId:type});
      wb.update(path(media),{artistId:uid,artistIds:[uid],authorizedUids:[uid],updatedAt:serverTimestamp()});
      await pass(wb.commit());
      await fail(getDoc(doc(media,'artists','new')));
      await fail(setDoc(doc(media,'artists',uid),{name:'Station',active:true}));
    }
    const fields={...(type==='band_agreement'?bandData:sign.releaseData),artist_name:'Test',adult_confirm:'Sí',country_confirm:'Sí',domicile:'Address'};
    if(type!=='band_agreement')fields.capacity='self';
    if(type!=='release_contract')delete fields.release_date;
    else Object.assign(fields,{release_title:'Album',release_type:'EP',track_details:'Tracks',main_artists:'Artist',authors:'Author',producers:'Producer',genre:'Rock',master_owner:'Artist',explicit:'No'});
    const submitted={...sign,signedBy:uid,artistId:uid,artistIds:[uid],authorizedUids:[uid],signature:{...sign.signature,email:invitationEmail,acceptedText:offer.pageContent.en,language:'en'},releaseData:fields};
    await fail(updateDoc(path(target),{...submitted,releaseData:{...fields,adult_confirm:'No'}}));
    await fail(updateDoc(path(target),{...submitted,signature:{...submitted.signature,acceptedText:'edited'}}));
    await pass(updateDoc(path(target),submitted));
    await pass(updateDoc(path(admin),{labelSignature,updatedAt:serverTimestamp()}));
    await fail(updateDoc(path(admin),{pageContent:{es:'edited'}}));
  }
  await pass(updateDoc(doc(admin,'users','new'),{archiveOnly:true,archiveContractIds:['band','private'],archiveReleaseIds:['old']}));
  await pass(getDoc(doc(db,'contracts','band')));
  await fail(getDoc(doc(db,'contracts','private')));
  await fail(getDoc(doc(db,'contracts','second')));
  await fail(getDoc(doc(db,'contracts','invite')));
  await fail(getDocs(query(collection(db,'contracts'),where('authorizedUids','array-contains','new'))));
  await pass(getDoc(doc(db,'releases','old')));
  await fail(getDoc(doc(db,'releases','future')));
  await fail(getDocs(query(collection(db,'releases'),where('authorizedUids','array-contains','new'))));
  await fail(updateDoc(doc(db,'users','new'),{archiveOnly:false}));
  await fail(updateDoc(doc(db,'users','new'),{name:'Other'}));
  await fail(updateDoc(doc(db,'artists','new'),{name:'Other'}));
  await fail(updateDoc(doc(db,'contracts','second'),sign));
  await fail(updateDoc(doc(db,'releases','old'),{title:'Other'}));
  const lifetime=90*86400000;
  const log={uid:'new',email:'new@example.com',createdAt:serverTimestamp(),dateText:'today',device:'browser',city:'',country:'',region:'',portal:'https://example.com/',ip:'',expiresAt:Timestamp.fromMillis(Date.now()+lifetime)};
  await pass(setDoc(doc(db,'loginLogs','fresh'),log));
  await fail(setDoc(doc(db,'loginLogs','forged'),{...log,uid:'admin'}));
  await fail(getDoc(doc(db,'loginLogs','fresh')));
  await pass(getDoc(doc(admin,'loginLogs','fresh')));
  await fail(deleteDoc(doc(admin,'loginLogs','fresh')));
  await env.withSecurityRulesDisabled(async ctx=>{await setDoc(doc(ctx.firestore(),'loginLogs','expired'),{createdAt:Timestamp.fromMillis(Date.now()-lifetime-60000)})});
  await fail(deleteDoc(doc(db,'loginLogs','expired')));
  await pass(deleteDoc(doc(admin,'loginLogs','expired')));
  await pass(updateDoc(doc(admin,'users','new'),{active:false}));
  await fail(getDoc(doc(db,'contracts','second')));
  await fail(updateDoc(doc(db,'contracts','second'),sign));
  const input={title:'Release',artistId:'',invitationEmail:'new@example.com',status:'pending',active:true};
  const draft=buildContract({},input,'new-id');assert.match(draft.contractUrl,/contract=new-id/);
  assert.throws(()=>buildContract({...draft,status:'signed',signedAt:'2026-11-10'},{...input,status:'pending'},'new-id'));
  console.log(`PASS: ${checks} Firestore checks, plus contract model checks. No live data modified.`);
}finally{await env.cleanup();}

