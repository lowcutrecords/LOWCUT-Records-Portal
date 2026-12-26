import {repo,directory,categories,activeProfile,inTerm,scopesFor,permissions,publicFile,buildMaterial,destination,localDate} from './materials-model.mjs?v=20261226m1';

export function mountMaterials(root,api){
  const $=id=>root.querySelector('#pm-'+id);
  const L=(es,en)=>api.english()?en:es;
  const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  const stamp=v=>v?.toMillis?.()??0;
  const typeName=k=>categories[k]?.[Number(api.english())]||k;
  const option=(value,name)=>'<option value="'+esc(value)+'">'+esc(name)+'</option>';
  const link=(href,text)=>'<a href="'+esc(href)+'" rel="noopener noreferrer" target="_blank">'+esc(text)+' ↗</a>';
  const scopeName=c=>c?(c.title+' · '+(api.users().find(u=>u.id===c.signedBy)?.name||c.releaseData?.artist_name||c.artistId)+' · '+c.id.slice(-6)):L('Biblioteca pública','Public library');
  let admin=false,session='',shown=false,language='',scopes=[],editing=null,timer,busy=false;
  const feeds=new Map();
  const visibleScopes=()=>scopesFor(api.profile(),api.contracts());
  const current=id=>id?scopes.find(c=>c.id===id):null;
  let files=[],libraryRequest=0;
  function info(text,error=false){
    const el=$('status');if(!el)return;
    el.textContent=text;el.classList.toggle('pm-error',error);
  }
  function layout(){
    root.innerHTML=`
      <div class="pm-head">
        <div><div class="index">LOWCUT// &nbsp; / &nbsp; PRESS</div>
          <h2>${L('MATERIALES','MATERIALS')}</h2></div>
        ${admin?'<button type="button" id="pm-new" class="web-btn">+ '+L('AGREGAR MATERIAL','ADD MATERIAL')+'</button>':''}
      </div>
      <p class="pm-intro">${admin?L('Publicá recursos de prensa o asigná un archivo de Drive a un acuerdo firmado.','Publish press resources or assign a Drive file to a signed agreement.'):L('Consultá los usos permitidos de cada archivo. Un acceso anticipado no autoriza la difusión.','Check the permitted uses of each file. Early access does not authorize publication.')}</p>
      <div id="pm-editor" hidden></div>
      <div id="pm-status" class="pm-status" role="status"></div>
      <div class="pm-bar">
        <div class="pm-tabs" aria-label="${L('Visibilidad','Visibility')}">
          <button type="button" data-pm-tab="all" aria-pressed="true">${L('Todos','All')}</button>
          <button type="button" data-pm-tab="public" aria-pressed="false">${L('Públicos','Public')}</button>
          <button type="button" data-pm-tab="private" aria-pressed="false">${L('Privados','Private')}</button>
          ${admin?'<button type="button" data-pm-tab="off" aria-pressed="false">'+L('Retirados','Withdrawn')+'</button>':''}
        </div>
        <input id="pm-search" type="search" placeholder="${L('Buscar material…','Search materials…')}" aria-label="${L('Buscar material','Search materials')}">
        <select id="pm-filter" aria-label="${L('Acuerdo','Agreement')}"></select>
      </div>
      <div class="pm-count" id="pm-count" aria-live="polite"></div>
      <div id="pm-grid" class="pm-grid"></div>
      <div class="pm-footer"><p>${admin?L('Retirar una ficha la oculta en el portal. Revisá el acceso al archivo original en Drive o GitHub.','Withdrawing an entry hides it in the portal. Review access to the original in Drive or GitHub.'):L('No compartas archivos confidenciales, modifiques logos ni resubas canciones completas. Usá la cuenta autorizada para abrir Drive.','Do not share confidential files, change logos or reupload full songs. Use your authorized account to open Drive.')}</p>
        <button id="pm-refresh" type="button" class="web-btn alt">${L('ACTUALIZAR','REFRESH')}</button></div>`;
    $('new')?.addEventListener('click',()=>editor());
    $('search').oninput=draw;$('filter').onchange=draw;
    $('refresh').onclick=()=>{disconnect();sync();};
    root.querySelectorAll('[data-pm-tab]').forEach(button=>button.onclick=()=>{
      for(const b of root.querySelectorAll('[data-pm-tab]'))b.setAttribute('aria-pressed',String(b===button));
      if(['public','all'].includes(button.dataset.pmTab))$('filter').value='';
      draw();
    });
    $('grid').onclick=e=>{
      const btn=e.target.closest('button[data-action]');if(!btn||!admin||busy)return;
      const item=feeds.get(btn.dataset.scope)?.rows.find(x=>x.id===btn.dataset.key);
      if(!item)return;
      if(btn.dataset.action==='edit')editor(item);else withdraw(item);
    };
  }
  function card(m){
    const privateFile=!!m.scope,c=current(m.scope),url=destination(m,privateFile);
    const end=m.embargo?.toDate?.(),blocked=end&&end>new Date(),usable=!privateFile||inTerm(c);
    const key=' data-key="'+esc(m.id)+'" data-scope="'+esc(m.scope)+'"';
    const opening=privateFile?(m.download?L('Abrir y descargar','Open & download'):['unreleased','audio'].includes(m.kind)?L('Escuchar en Drive','Listen on Drive'):L('Ver en Drive','View on Drive')):L('Abrir archivo','Open file');
    const badge=privateFile?L('PRIVADO','PRIVATE'):L('PÚBLICO','PUBLIC');
    return `<article class="pm-card ${privateFile?'pm-private':''}">
      <div class="pm-flags"><b>${badge}</b><span>${esc(typeName(m.kind))}</span>${m.enabled?'':'<b>'+L('RETIRADO','WITHDRAWN')+'</b>'}</div>
      <h3>${esc(m.title)}</h3>
      <div class="pm-source">${privateFile?'Drive · '+esc(scopeName(c)):'GitHub · '+esc(m.file)}</div>
      ${!usable?'<p class="pm-warning">'+L('Acuerdo fuera de vigencia','Agreement inactive or outside term')+'</p>':''}
      ${end?'<p class="pm-embargo">'+(blocked?L('No difundir antes del ','Do not publish before '):L('Fin del embargo · ','Embargo ended · '))+esc(end.toLocaleString(api.english()?'en-GB':'es-AR',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Argentina/Buenos_Aires'}))+' ART</p>':''}
      <p class="pm-usage">${esc(m.usage)}</p>
      ${privateFile?'<div class="pm-rights">'+(m.download?L('Descarga autorizada','Download permitted'):L('Sin descarga','No download'))+' · '+(m.broadcast?L('Emisión según anexo','Broadcast per annex'):L('Sin emisión completa','No full broadcast'))+'</div>':''}
      <div class="pm-links">${url&&(admin||usable&&m.enabled)?link(url,opening):''}
        ${admin&&usable?'<button type="button" data-action="edit"'+key+'>'+(m.enabled?L('Editar','Edit'):L('Revisar y reactivar','Review & restore'))+'</button>':''}
        ${admin&&m.enabled?'<button type="button" data-action="withdraw"'+key+'>'+L('Retirar','Withdraw')+'</button>':''}
      </div></article>`;
  }
  function draw(){
    if(!shown||!$('grid'))return;
    const tab=root.querySelector('[data-pm-tab][aria-pressed="true"]').dataset.pmTab;
    const term=$('search').value.trim().toLowerCase(),filter=$('filter').value;
    const sources=[...feeds.values()];
    const rows=sources.flatMap(feed=>feed.rows).filter(m=>{
      if(tab==='off'?m.enabled:!m.enabled)return false;
      if(tab==='public'&&m.scope||tab==='private'&&!m.scope||filter&&filter!==m.scope)return false;
      if(!admin&&m.scope&&!inTerm(current(m.scope)))return false;
      return [m.title,m.usage,typeName(m.kind),scopeName(current(m.scope))].join(' ').toLowerCase().includes(term);
    }).sort((a,b)=>stamp(b.updatedAt)-stamp(a.updatedAt));
    const loading=sources.some(x=>x.waiting),failed=sources.some(x=>x.error);
    $('count').textContent=failed?L('No se pudo verificar todo el acceso. Actualizá la sección.','Some access could not be verified. Please refresh.'):loading?L('Cargando…','Loading…'):rows.length+' '+L(rows.length===1?'archivo':'archivos',rows.length===1?'file':'files');
    $('grid').innerHTML=rows.map(card).join('')||(!loading&&!failed?'<div class="pm-empty">'+(term||filter?L('Sin resultados.','No matches.'):tab==='off'?L('No hay materiales retirados.','No withdrawn materials.'):tab==='private'?L('Los archivos privados se asignan a acuerdos de partner vigentes y firmados por ambas partes.','Private files require a current partner agreement signed by both parties.'):admin?L('Todavía no hay materiales en esta vista. Usá Agregar material para empezar.','No materials in this view. Use Add material to get started.'):L('Cuando LOWCUT comparta material, lo vas a encontrar acá.','Files shared by LOWCUT will appear here.'))+'</div>':'');
  }
  function closeEditor(){
    editing=null;libraryRequest++;
    $('editor').hidden=true;$('editor').replaceChildren();
  }
  function editor(item=null){
    if(!admin||busy)return;
    info('');editing=item;
    const container=$('editor');container.hidden=false;
    container.innerHTML=`<form class="pm-form">
      <div class="pm-wide pm-subhead"><h3>${item?L('Editar material','Edit material'):L('Agregar material','Add material')}</h3>
        <button type="button" id="pm-cancel">${L('Cancelar','Cancel')}</button></div>
      <label>${L('Acceso','Access')}<select id="pm-access" ${item?'disabled':''}>
        ${option('private',L('Privado · Google Drive','Private · Google Drive'))}
        ${option('public',L('Público · GitHub','Public · GitHub'))}</select></label>
      <label>${L('Tipo de material','Material type')}<select id="pm-kind">${Object.keys(categories).map(k=>option(k,typeName(k))).join('')}</select></label>
      <label class="pm-wide">${L('Título','Title')}<input id="pm-title" maxlength="120" required></label>
      <fieldset class="pm-wide" id="pm-private">
        <label>${L('Partner y acuerdo vigente','Partner and active agreement')}<select id="pm-agreement" required ${item?'disabled':''}></select></label>
        <p id="pm-agreementNote"></p>
        <p>${link('https://drive.google.com/drive/my-drive',L('Abrir Drive','Open Drive'))} · ${L('Subí un solo archivo. En Compartir elegí Restringido y agregá al destinatario como lector. Desactivá la descarga, impresión y copia para lectores salvo permiso expreso.','Upload one file. Choose Restricted, add the recipient as a viewer and disable downloading, printing and copying unless explicitly permitted.')}</p>
        <label>${L('Enlace al archivo en Drive','Drive file link')}<input id="pm-link" type="url" autocomplete="off" required placeholder="https://drive.google.com/file/d/…/view"></label>
        <label>${L('Embargo de difusión hasta · hora argentina, opcional','Publication embargo until · Argentina time, optional')}<input id="pm-embargo" type="datetime-local"></label>
        <p>${L('El partner podrá acceder antes. El embargo indica desde cuándo puede difundirlo.','The partner can access it early. The embargo sets the earliest publication time.')}</p>
        <label class="pm-check" id="pm-approval"><input type="checkbox" id="pm-approved">${L('Tengo autorización previa del artista para compartir este inédito con este partner.','I have prior artist approval to share this unreleased track with this partner.')}</label>
        <label class="pm-check"><input type="checkbox" id="pm-download">${L('Autorizar descarga de este archivo','Allow download of this file')}</label>
        <label class="pm-check"><input type="checkbox" id="pm-broadcast">${L('Autorizar emisión completa según el anexo','Allow full broadcast under the annex')}</label>
        <p id="pm-rights"></p>
      </fieldset>
      <fieldset class="pm-wide" id="pm-public">
        <p><strong>${L('Solo archivos públicos.','Public files only.')}</strong> ${L('Todo lo que subas a GitHub será público, incluso antes de guardar la ficha. No subas inéditos, contratos ni datos personales.','GitHub uploads are public even before you save this entry. Never upload unreleased tracks, contracts or personal data.')}</p>
        <p>${link('https://github.com/'+repo+'/upload/main/'+directory,L('Subir en GitHub','Upload on GitHub'))} · ${L('Confirmá la subida en main, volvé y actualizá la lista.','Commit to main, return here and refresh the list.')}</p>
        <div class="pm-pick"><label>${L('Archivo público','Public file')}<select id="pm-file" required></select></label><button type="button" id="pm-reload">${L('Actualizar','Refresh')}</button></div>
        <p id="pm-gh" role="status"></p>
      </fieldset>
      <label class="pm-wide">${L('Usos permitidos, canales, fechas y créditos','Allowed uses, channels, dates and credits')}<textarea id="pm-usage" rows="3" required maxlength="900"></textarea></label>
      <label class="pm-wide pm-check"><input type="checkbox" id="pm-confirm" required><span id="pm-confirmText"></span></label>
      <div class="pm-wide pm-send"><button id="pm-save" type="submit"></button><span id="pm-error" role="alert"></span></div>
    </form>`;
    const eligible=scopes.filter(c=>inTerm(c));
    $('agreement').innerHTML=option('',eligible.length?L('Elegí un acuerdo','Select agreement'):L('Todavía no hay acuerdos vigentes con ambas firmas','No current agreements signed by both parties'))+eligible.map(c=>option(c.id,scopeName(c))).join('');
    $('agreement').value=item?.scope||'';
    $('access').value=item&&!item.scope?'public':'private';
    $('title').value=item?.title||'';$('usage').value=item?.usage||'';
    $('kind').value=item?.kind||'press';
    if(item?.scope){
      $('link').value='https://drive.google.com/file/d/'+item.file+'/view';
      $('download').checked=item.download;$('broadcast').checked=item.broadcast;
      if(item.embargo)$('embargo').value=localDate(item.embargo.toDate());
    }
    $('cancel').onclick=()=>{if(!busy)closeEditor();};
    $('reload').onclick=()=>loadFiles();
    const invalidate=()=>{$('confirm').checked=false;$('approved').checked=false;};
    const reset=()=>{invalidate();$('download').checked=false;$('broadcast').checked=false;};
    $('link').oninput=()=>{reset();updateFields();};
    $('file').onchange=invalidate;
    for(const id of ['access','kind','agreement','download','broadcast'])$(id).onchange=()=>{
      if(['access','kind','agreement'].includes(id))reset();else $('confirm').checked=false;
      if(id==='access'){
        $('title').value='';$('usage').value='';$('link').value='';$('embargo').value='';
        $('agreement').value='';$('kind').value='press';$('file').value='';
      }
      updateFields();
    };
    container.querySelector('form').onsubmit=save;
    updateFields();
    container.scrollIntoView({behavior:'smooth',block:'start'});
  }
  function updateFields(){
    const priv=$('access').value==='private',scope=current($('agreement').value),kind=$('kind').value;
    $('private').hidden=$('private').disabled=!priv;
    $('public').hidden=$('public').disabled=priv;
    $('kind').querySelector('[value=unreleased]').disabled=!priv;
    const allowed=permissions(scope,kind);
    const early=priv&&kind==='unreleased';
    $('approval').hidden=!early;$('approved').required=early;
    for(const right of ['download','broadcast']){
      $(right).disabled=!allowed[right];
      if(!allowed[right])$(right).checked=false;
    }
    $('agreementNote').textContent=scope?L('Destinatario · ','Recipient · ')+(api.users().find(u=>u.id===scope.signedBy)?.email||scope.signature?.email||scope.signedBy):L('Solo se muestran acuerdos activos firmados por ambas partes.','Only active agreements signed by both parties appear here.');
    $('rights').textContent=early&&!allowed.early?L('El anexo no permite compartir inéditos.','The annex does not cover unreleased tracks.'):L('Los permisos especiales requieren un anexo firmado que incluya este archivo.','Special permissions require a signed annex covering this file.');
    $('save').disabled=busy||priv&&(!inTerm(scope)||early&&!allowed.early);
    $('save').textContent=editing?.enabled?L('GUARDAR CAMBIOS','SAVE CHANGES'):priv?L('ASIGNAR AL PARTNER','ASSIGN TO PARTNER'):L('PUBLICAR EN MATERIALES','PUBLISH MATERIAL');
    $('confirmText').textContent=!priv?L('Verifiqué que el archivo y estos datos son públicos y se pueden difundir.','I verified that this file and its information can be publicly distributed.'):
      $('download').checked?L('Verifiqué el acceso restringido en Drive y el permiso escrito para descargar este archivo.','I verified restricted access in Drive and written authorization to download this file.'):
      L('Verifiqué en Drive que solo el destinatario autorizado tiene acceso como lector y que desactivé la descarga, impresión y copia. El portal no cambia esos permisos.','I verified in Drive that only the authorized recipient has viewer access and that downloading, printing and copying are disabled. The portal does not change these settings.');
    if(!priv&&!$('file').options.length)loadFiles();
  }
  async function loadFiles(){
    const token=++libraryRequest,sel=$('file'),selected=sel.value||editing?.file||'';
    $('gh').textContent=L('Consultando GitHub…','Checking GitHub…');
    $('reload').disabled=true;sel.replaceChildren();$('confirm').checked=false;
    try{
      files=await api.publicFiles();
      if(token!==libraryRequest)return;
      const names=files.filter(publicFile).sort((a,b)=>a.localeCompare(b));
      sel.innerHTML=option('',L('Elegí el archivo','Choose a file'))+names.map(n=>option(n,n)).join('');
      if(names.includes(selected))sel.value=selected;
      $('gh').textContent=names.length?L('Elegí un archivo de assets/partners.','Choose a file from assets/partners.'):L('Aún no hay archivos compatibles. Usá nombres simples y formatos de imagen, audio, video, PDF o ZIP.','No supported files yet. Use simple names for images, audio, video, PDFs or ZIPs.');
    }catch{
      if(token===libraryRequest)$('gh').textContent=L('GitHub no respondió. Volvé a intentar en unos minutos.','GitHub did not respond. Try again shortly.');
    }finally{if(token===libraryRequest)$('reload').disabled=false;}
  }
  async function save(e){
    e.preventDefault();if(busy||!admin)return;
    const priv=$('access').value==='private',scope=priv?current($('agreement').value):null;
    if(priv&&!scope){$('error').textContent=L('Elegí un acuerdo vigente.','Choose an active agreement.');return;}
    const id=scope?.id||'',token=session,form=e.currentTarget;
    try{
      const data=buildMaterial({title:$('title').value,usage:$('usage').value,kind:$('kind').value,
        link:$('link').value,file:$('file').value,embargo:priv?$('embargo').value:'',
        download:priv&&$('download').checked,broadcast:priv&&$('broadcast').checked,
        approved:priv&&$('kind').value==='unreleased'&&$('approved').checked,confirmed:$('confirm').checked},scope);
      if(editing&&editing.scope!==id)throw Error('El acuerdo cambió. Volvé a abrir el material.');
      busy=true;$('save').disabled=true;$('error').textContent=L('Guardando…','Saving…');
      await api.write(id,editing,data);
      if(token!==session||!form.isConnected)return;
      closeEditor();
      $('filter').value='';$('search').value='';root.querySelector('[data-pm-tab="all"]').click();
      info(priv?L('Material asignado al acuerdo. Los permisos se administran en Drive.','Assigned to the agreement. Manage permissions in Drive.'):L('Material publicado.','Material published.'));
    }catch(err){
      if(token===session&&form.isConnected)$('error').textContent=err.code?L('No se pudo guardar. Revisá el acceso y el acuerdo.','Could not save. Check access and the agreement.'):err.message;
    }finally{busy=false;if(form.isConnected)updateFields();}
  }
  async function withdraw(m){
    const warning=m.scope?L('Para cortar el acceso al archivo, quitá también el permiso en Drive.','To end file access, also remove the permission in Drive.'):L('El archivo seguirá siendo público en GitHub.','The original will remain public on GitHub.');
    if(!confirm(L('¿Retirar del portal «','Withdraw “')+m.title+L('»? ','”? ')+warning))return;
    const token=session;
    busy=true;
    try{
      await api.write(m.scope,m,{enabled:false});
      if(token!==session)return;
      if(editing?.id===m.id&&editing.scope===m.scope)closeEditor();
      info(L('Material retirado. ','Material withdrawn. ')+warning);
    }catch{if(token===session)info(L('No se pudo retirar. Actualizá y revisá el acceso.','Unable to withdraw. Refresh and check access.'),true);}
    finally{busy=false;}
  }
  function disconnect(){
    for(const f of feeds.values())f.stop?.();
    feeds.clear();clearInterval(timer);timer=null;
  }
  function reset(){
    disconnect();session='';shown=false;scopes=[];editing=null;libraryRequest++;
    root.replaceChildren();root.hidden=true;
  }
  function sync(){
    const profile=api.profile();
    if(!shown||!activeProfile(profile))return;
    const next=visibleScopes();scopes=next;
    const ids=['',...next.map(c=>c.id)];
    const filter=$('filter'),keep=filter.value;
    filter.innerHTML=option('',L('Todos los acuerdos','All agreements'))+next.map(c=>option(c.id,scopeName(c))).join('');
    filter.hidden=!next.length;
    if(ids.includes(keep))filter.value=keep;
    for(const [id,f] of feeds)if(!ids.includes(id)){f.stop?.();feeds.delete(id);}
    for(const id of ids){
      if(feeds.has(id))continue;
      const f={rows:[],waiting:true};feeds.set(id,f);
      f.stop=api.watch(id,admin,(rows,error)=>{
        if(feeds.get(id)!==f)return;
        f.rows=rows.filter(m=>admin||m.enabled===true).map(m=>({...m,scope:id}));
        f.waiting=false;f.error=error;draw();
      });
    }
    if(!timer)timer=setInterval(sync,30000);
    draw();
  }
  function select(open){
    const p=api.profile();
    if(!activeProfile(p)){reset();return;}
    if(!open){shown=false;disconnect();$('grid')?.replaceChildren();return;}
    const key=p.uid+'/'+p.role;
    if(key!==session||language!==api.english()){
      reset();session=key;admin=p.role==='admin';language=api.english();layout();
    }
    shown=true;root.hidden=false;sync();
  }
  return {select,sync,reset};
}
