import {kinds, templates, schema, renderAgreement} from './agreement-terms.mjs?v=20261226a';

export function createAgreementEditor(form){
  const byId=id=>form.querySelector('#'+id),box=byId('termsPanel'),fields=byId('termsFields');
  const type=byId('contractType'),es=byId('contractPageEs'),en=byId('contractPageEn');
  const pdf=byId('contractPdfLibrary').closest('.media-library');
  let original=null,current='',managed=false,locked=false,initialValues='';
  const read=()=>Object.fromEntries([...fields.querySelectorAll('[data-term]')].map(el=>[el.dataset.term,el.value.trim()]));
  const body=()=>({es:es.value.trim(),en:en.value.trim()});
  function render(values={}){
    fields.replaceChildren();
    for(const item of schema(current,values)){
      const row=document.createElement('div');
      row.className='field'+(item.kind==='long'?' full':'');
      const label=document.createElement('label');
      label.textContent=item.es+(item.optional?'':' *');
      const options=item.kind==='yesno'?[['no','No'],['yes','Sí']]:item.kind==='country'?[['AR','Argentina'],['other','Otro país · sin gastos compartidos']]:null;
      const el=document.createElement(options?'select':item.kind==='long'?'textarea':'input');
      if(options)for(const [v,s] of options)el.add(new Option(s,v));
      if(el.tagName==='INPUT'){
        el.type=item.kind==='date'?'date':['percent','money','days'].includes(item.kind)?'number':'text';
        if(el.type==='number'){
          el.min=item.kind==='money'?'0.01':item.kind==='days'?'1':'0';
          if(item.kind==='percent')el.max='100';
          el.step=item.kind==='days'?'1':'0.01';
        }
      }
      if(item.kind==='long')el.rows=2;
      if(item.kind==='long'||item.kind==='text')el.maxLength=item.kind==='long'?2000:item.name==='labelName'?150:300;
      el.required=!item.optional;el.disabled=locked;el.autocomplete='off';
      el.id='term_'+item.name;label.htmlFor=el.id;el.dataset.term=item.name;
      el.value=values[item.name]??item.initial;
      if(item.name==='shared'&&values.country==='other'){el.value='no';el.disabled=true;}
      row.append(label,el);
      if(item.kind==='percent'){
        const other=document.createElement('div');other.className='help';
        const display=()=>other.textContent=el.value&&el.validity.valid?(item.name==='share'?'LOWCUT':'Partner')+' · '+Number((100-Number(el.value)).toFixed(2))+' %':'';
        el.oninput=display;display();row.append(other);
      }
      fields.append(row);
    }
  }
  function preview(){
    if(!managed)return;
    try{
      const {pageContent}=renderAgreement(current,read(),body());
      byId('termsPreview').textContent=pageContent[byId('previewLanguage').value];
    }catch(e){byId('termsPreview').textContent=e.message;}
  }
  fields.onchange=e=>{
    const key=e.target.dataset.term;
    if(['country','campaign','shared','unreleased','download','broadcast'].includes(key)){
      const values=read();
      if(values.country!=='AR')values.shared='no';
      render(values);byId('term_'+key)?.focus();
    }
    preview();
  };
  form.addEventListener('input',preview);
  byId('previewLanguage').onchange=preview;
  function configure(c=null,version=false){
    original=c;current=type.value;locked=c?.status==='signed'&&!version;
    managed=!!c?.templateVersion||(!c||version)&&Object.hasOwn(kinds,current);
    byId('contractTypeHelp').textContent=kinds[current]?.[2]||'Contrato anterior';
    for(const key of ['contractStatus','contractSignedAt','contractUrl']){
      byId(key).closest('.field').hidden=managed;
      byId(key).disabled=managed||locked;
    }
    pdf.hidden=managed||locked;
    byId('contractTitle').readOnly=locked;
    type.disabled=locked||!!c&&!version;
    byId('contractArtist').disabled=locked||managed&&!!c&&!version;
    byId('contractInviteEmail').disabled=byId('contractArtist').disabled||managed&&!!byId('contractArtist').value;
    box.hidden=!managed;
    fields.replaceChildren();
    for(const el of [es,en]){
      el.readOnly=locked;
      el.required=!locked&&(managed||current!=='release_contract'&&Object.hasOwn(kinds,current));
    }
    if(managed){
      const data=c?.bodyContent||(!c?.templateVersion&&c?.pageContent?.es&&c?.pageContent?.en?c.pageContent:templates[current]);
      es.value=data.es;en.value=data.en;
      render(c?.terms||{});preview();
    }
    initialValues=JSON.stringify([read(),body()]);
  }
  function change(){
    if(current===type.value)return false;
    if(JSON.stringify([read(),body()])!==initialValues&&!confirm('Cambiar de plantilla reemplaza los textos y condiciones sin guardar. ¿Continuar?')){
      type.value=current;return false;
    }
    configure();return true;
  }
  return {configure,change,terms:()=>managed?read():null,
    revision:()=>original?.pageRevision||1,
    assigned:()=>{if(managed&&!locked){const selected=!!byId('contractArtist').value;if(selected)byId('contractInviteEmail').value='';byId('contractInviteEmail').disabled=selected;}}
  };
}
