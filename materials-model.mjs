import {buenosAiresDay} from './access-policy.mjs?v=20261225';

export const repo='lowcutrecords/LOWCUT-Records-Portal';
export const directory='assets/partners';
export const categories={
  press:['Prensa','Press'],logo:['Logo','Logo'],art:['Arte y fotos','Artwork & photos'],
  audio:['Audio','Audio'],video:['Video','Video'],unreleased:['Inédito','Unreleased']
};
export const activeProfile=p=>p?.active===true&&!p.archiveOnly&&['admin','partner'].includes(p.role);
export const signedPartner=c=>!!c?.id&&c.type==='partner_agreement'&&c.status==='signed'&&
  !!c.signature?.acceptedText&&!!c.labelSignature?.uid&&!!c.signedBy&&
  c.authorizedUids?.length===1&&c.authorizedUids[0]===c.signedBy;
export function inTerm(c,day=buenosAiresDay()){
  return signedPartner(c)&&c.active===true&&!!c.terms?.from&&c.terms.from<=day&&
    (c.terms.until===''||c.terms.until>=day);
}
export function scopesFor(p,contracts,day=buenosAiresDay()){
  if(!activeProfile(p))return [];
  return contracts.filter(c=>p.role==='admin'?signedPartner(c):inTerm(c,day)&&c.signedBy===p.uid);
}
export function permissions(c,kind){
  const t=c?.terms||{},annex=t.campaign==='yes';
  return {
    early:!!c&&(!annex||(t.unreleased==='yes'&&!!t.permission)),
    download:annex&&t.download==='yes'&&!!t.downloadScope,
    broadcast:annex&&t.broadcast==='yes'&&!!t.broadcastScope&&['audio','unreleased'].includes(kind)
  };
}
// Store only one safe filename or one Drive file ID. Never store the pasted URL or its query.
export const publicFile=name=>typeof name==='string'&&name.length<=160&&
  /^[A-Za-z0-9ÁÉÍÓÚáéíóúÑñüÜ][A-Za-z0-9ÁÉÍÓÚáéíóúÑñüÜ _().-]*\.(?:webp|png|jpe?g|pdf|zip|mp3|m4a|wav|flac|mp4|webm|mov)$/i.test(name);
const driveId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{10,160}$/.test(id);
export function parseDrive(link){
  let url;
  try{url=new URL(String(link).trim());}catch{return '';}
  if(url.origin!=='https://drive.google.com'||url.username||url.password)return '';
  const path=url.pathname.match(/^\/file\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]+)(?:\/(?:view|preview|edit))?\/?$/);
  const id=path?path[1]:url.pathname==='/open'?url.searchParams.get('id'):'';
  return driveId(id)?id:'';
}
export function destination(item,privateFile){
  if(privateFile)return driveId(item.file)?'https://drive.google.com/file/d/'+item.file+(item.download?'/view':'/preview'):'';
  return publicFile(item.file)?'https://raw.githubusercontent.com/'+repo+'/main/'+directory+'/'+encodeURIComponent(item.file):'';
}
export function buildMaterial(input,c=null){
  const title=String(input.title||'').trim(),usage=String(input.usage||'').trim(),kind=input.kind;
  if(!title||title.length>120||!usage||usage.length>900||!Object.hasOwn(categories,kind))throw Error('Revisá el título, el tipo y los usos permitidos.');
  const download=!!input.download,broadcast=!!input.broadcast,approved=!!input.approved;
  if(!input.confirmed)throw Error('Confirmá los permisos del archivo.');
  let file;
  if(!c){
    file=input.file;
    if(!publicFile(file)||kind==='unreleased'||download||broadcast||input.embargo||approved)throw Error('Elegí un archivo público válido. Los inéditos van solo en Drive.');
  }else{
    if(!inTerm(c))throw Error('Se necesita un acuerdo de partner vigente con ambas firmas.');
    file=parseDrive(input.link);
    if(!file)throw Error('Pegá el enlace de un archivo de Google Drive, sin carpetas.');
    const rights=permissions(c,kind);
    if(kind==='unreleased'?(!approved||!rights.early):approved)throw Error('Verificá la autorización del artista y el anexo para el inédito.');
    if((download&&!rights.download)||(broadcast&&!rights.broadcast))throw Error('El anexo no permite esta descarga o emisión.');
  }
  let embargo=null;
  if(input.embargo){
    const value=String(input.embargo);
    if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value))throw Error('Revisá la fecha del embargo.');
    embargo=new Date(value+':00-03:00');
    if(!Number.isFinite(+embargo)||localDate(embargo)!==value)throw Error('Fecha de embargo inválida.');
  }
  return {title,usage,kind,file,download,broadcast,approved,embargo,enabled:true};
}
export function localDate(date){
  return new Date(+date-3*3600000).toISOString().slice(0,16);
}
