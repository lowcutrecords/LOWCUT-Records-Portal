import {templates} from './agreement-templates.mjs?v=20261226a';
export const kinds={
  release_contract:['Distribución por lanzamiento','Artist Release Agreement','Una licencia por single, EP o álbum. 6 años desde la salida, 50 % del neto para cada parte.'],
  exclusive_artist:['Exclusividad individual','Exclusive Artist Agreement','Solo las grabaciones, los alias y el plazo que indiquen las partes.'],
  band_agreement:['Exclusividad de banda','Exclusive Band Agreement','La banda adjunta la autorización de los integrantes representados. Los proyectos solistas quedan fuera.'],
  partner_agreement:['Colaboración con partners','Partner Agreement','Medios, radios, streamers y otros partners. Colaboración gratuita con anexo opcional de campaña.']
};
export const recipientRole=type=>type==='partner_agreement'?'partner':'artist';
const okDate=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const blank=s=>!s||/\[[^\]]*\]|_{3,}|\{\{|\b(?:TBD|TODO_PENDIENTE)\b/i.test(s);
const cents=n=>Math.round(Number(n)*100);
const inverse=n=>String((10000-cents(n))/100);
const field=(name,es,en,kind='text',initial='',optional=false)=>({name,es,en,kind,initial,optional});
export function schema(type,t={}){
  const items=[
    field('labelName','Firmante adulto de LOWCUT · nombre legal','Adult signatory for LOWCUT · legal name'),
    field('labelCapacity','Personas que contratan por LOWCUT y en qué carácter','Contracting parties for LOWCUT and capacity','long'),
    field('labelAddress','Domicilio y país para notificaciones de LOWCUT','Address and country for notices to LOWCUT')
  ];
  if(type==='release_contract')return items;
  const partner=type==='partner_agreement';
  items.push(field('from','Inicio','Start','date'),field('until',partner?'Fin · vacío para vigencia indefinida':'Fin','End','date','',partner));
  if(!partner){
    items.push(
      field('scope','Territorios, plataformas y modalidades','Territories, platforms and methods','long'),
      field('works','Proyectos, grabaciones, versiones y alias incluidos','Covered projects, recordings, versions and aliases','long'),
      field('exceptions','Exclusiones y compromisos previos','Exclusions and prior commitments','long'),
      field('deliveries','Entregas, plazos y qué ocurre si LOWCUT no publica','Delivery, deadlines and failure to release','long'),
      field('license','Licencia por título, usos, territorio, vigencia y baja','Per-title license, uses, territory, term and takedown','long'),
      field('share',type==='band_agreement'?'Banda · % neto':'Artista · % neto',type==='band_agreement'?'Band · net %':'Artist · net %','percent'),
      field('deductions','Deducciones externas documentadas admitidas','Allowed documented third-party deductions','long'),
      field('settlement','Periodicidad, informes, moneda, cobro, beneficiarios y vencimiento','Statements, frequency, currency, payees, method and due date','long'),
      field('termination','Avisos, plazo para subsanar y causales de cierre inmediato','Notice, cure period and grounds for immediate termination','long')
    );
    return items;
  }
  items.push(field('country','País del partner','Partner country','country','AR'),
    field('notice','Preaviso ordinario en días','Ordinary notice in days','days','15'),
    field('campaign','Anexo de campaña','Campaign annex','yesno','no'));
  if(t.campaign!=='yes')return items;
  items.push(
    field('campaignName','Campaña, tipo y acuerdo de referencia','Campaign, type and agreement reference'),
    field('window','Inicio, cierre y zona horaria','Start, end and time zone'),
    field('actions','Acciones, responsables, canales, formatos, fechas y créditos','Actions, owners, channels, formats, dates and credits','long'),
    field('exclusive','Exclusividad puntual, alcance, canales y fechas','Campaign exclusivity, scope, channels and dates','long','Ninguna / None'),
    field('evidence','Comprobantes y fecha de entrega','Evidence and delivery deadline','long'),
    field('assets','Por archivo · título, versión, destinatarios, uso, vigencia y embargo','Per file · title, version, recipients, use, access window and embargo','long'),
    field('unreleased','Incluye inéditos','Includes unreleased recordings','yesno','no'),
    field('download','Autorizar descarga puntual','Allow a specific download','yesno','no'),
    field('broadcast','Autorizar emisión de temas completos','Allow broadcast of full tracks','yesno','no')
  );
  if(t.unreleased==='yes')items.push(field('permission','Referencia de autorización previa del artista por archivo','Prior artist authorization reference for each file','long'));
  if(t.download==='yes')items.push(field('downloadScope','Descarga · archivos, responsable de LOWCUT y fecha del permiso','Download · files, LOWCUT approver and approval date','long'));
  if(t.broadcast==='yes')items.push(field('broadcastScope','Emisión autorizada · temas, programa, canal y fecha','Authorized broadcast · tracks, program, channel and date','long'));
  items.push(field('shared','Gasto compartido · solo Argentina','Shared expense · Argentina only','yesno','no'));
  if(t.shared==='yes')items.push(
    field('budget','Concepto y proveedor','Item and supplier'),
    field('currency','Moneda · código de 3 letras','Currency','text','ARS'),
    field('maximum','Importe máximo total','Total spending cap','money'),
    field('labelShare','LOWCUT · % del gasto','LOWCUT · % of cost','percent','50'),
    field('emailApproval','Fecha y referencia del correo con ambas aprobaciones del mismo presupuesto','Date and reference of both email approvals for this budget','long')
  );
  return items;
}
export function validateTerms(type,input){
  if(!Object.hasOwn(kinds,type))throw Error('Tipo desconocido.');
  const result={};
  if(type==='partner_agreement'&&input.shared==='yes'&&(input.campaign!=='yes'||input.country!=='AR'))throw Error('Los gastos compartidos exigen anexo y partner de Argentina.');
  for(const f of schema(type,input)){
    const v=String(input[f.name]??'').trim();
    if(!v&&f.optional){result[f.name]='';continue;}
    if(blank(v)||v.length>(f.kind==='long'?2000:f.name==='labelName'?150:300))throw Error('Completá o revisá el campo «'+f.es+'».');
    if(f.kind==='date'&&!okDate(v))throw Error('Revisá las fechas.');
    if(f.kind==='days'&&(!/^\d+$/.test(v)||Number(v)<1||!Number.isSafeInteger(Number(v))))throw Error('Ingresá el preaviso en días enteros.');
    if(f.kind==='yesno'&&!['yes','no'].includes(v))throw Error('Elegí Sí o No.');
    if(f.kind==='country'&&!['AR','other'].includes(v))throw Error('Revisá el país del partner.');
    if(f.name==='currency'&&!/^[A-Z]{3}$/.test(v))throw Error('Usá un código de moneda como ARS.');
    if(['percent','money'].includes(f.kind)&&(!/^\d+(\.\d{1,2})?$/.test(v)||!Number.isSafeInteger(cents(v))||(f.kind==='percent'?cents(v)>10000:cents(v)<=0)))throw Error('Revisá el importe o porcentaje de «'+f.es+'».');
    result[f.name]=v;
  }
  if(result.until&&result.until<=result.from)throw Error('El fin debe ser posterior al inicio.');
  return result;
}
export function renderAgreement(type,input,body){
  const terms=validateTerms(type,input),pageContent={};
  for(const lang of ['es','en']){
    const es=lang==='es',source=String(body[lang]||'').trim();
    if(blank(source))throw Error('Revisá los dos textos y completá los espacios pendientes.');
    const lines=[kinds[type][es?0:1].toUpperCase(),'',es?'CONDICIONES PARTICULARES':'SPECIFIC TERMS',
      es?'LOWCUT// Records es un proyecto independiente sin personería jurídica propia. Las personas indicadas contratan por sí o mediante representación acreditada.':'LOWCUT// Records is an independent project without separate legal personality. The named individuals contract personally or through documented representation.',
      'LOWCUT// Records · lowcut.label.arg@gmail.com'];
    for(const f of schema(type,terms)){
      const v=terms[f.name];
      let displayed=v;
      if(f.kind==='yesno')displayed=v==='yes'?(es?'Sí':'Yes'):'No';
      if(f.kind==='country')displayed=v==='AR'?'Argentina':(es?'Fuera de Argentina, según anexo de firma':'Outside Argentina, see signing details');
      if(f.name==='until'&&!v)displayed=es?'Indefinida':'Open-ended';
      if(f.name==='campaignName')lines.push('',es?'ANEXO DE CAMPAÑA · integra este acuerdo y se firma con él':'CAMPAIGN ANNEX · part of this agreement and signed with it');
      lines.push(f[lang]+' · '+displayed);
      if(f.name==='share')lines.push('LOWCUT · '+inverse(v)+' %');
      if(f.name==='labelShare')lines.push('Partner · '+inverse(v)+' %');
    }
    if(terms.campaign==='yes')lines.push(es?'La descarga y la emisión requieren permisos independientes para los archivos identificados. No se permite resubir temas completos. Ningún gasto se asume antes de la aprobación por correo y de ambas firmas.':'Downloading and broadcasting require separate permissions for the identified files. Reuploading full tracks is prohibited. No expense may be committed before email approval and both signatures.');
    lines.push('',es?'El registro de firma identifica a la contraparte, la referencia, la versión y las fechas. Los datos y anexos aceptados integran este acuerdo.':'The signing record identifies the counterparty, reference, version and dates. The accepted details and annexes form part of this agreement.','',source);
    const text=lines.join('\n');
    if(text.length>40000)throw Error('El acuerdo supera los 40.000 caracteres por idioma.');
    pageContent[lang]=text;
  }
  return {terms,pageContent};
}
export {templates};
