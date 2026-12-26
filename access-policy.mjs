// The archive is a snapshot of assignments, not a new grant.
// Firestore also checks the current authorizedUids for every document.
export const retentionMs=90*24*60*60*1000;
export const legalRevision='2026-12-25';
export function expired(timestamp,now=Date.now()){
  const t=timestamp?.toMillis?.();
  return Number.isFinite(t) && t>=0 && t<=now-retentionMs;
}
export function releasedBy(release,day){
  const status=String(release.publicStatus||release.status||'').toLowerCase();
  if(['coming_soon','presave','pending','draft'].includes(status))return false;
  const raw=String(release.releaseDate||'').trim();
  const d=raw.replace(/^(\d\d)[/-](\d\d)[/-](\d{4})$/,'$3-$2-$1');
  if(!/^\d{4}-\d\d-\d\d$/.test(d))return status==='released'&&!raw;
  return d<=day;
}
export function historical(c){
  return c.status==='signed'||(!['pending','pending-signature'].includes(c.status)
    && /^https:\/\/.+[.]pdf([?#].*)?$/.test(c.contractUrl||''));
}
export function archiveSelection(uid,contracts,releases,day){
  const keep=item=>!!uid&&!!item.id&&Array.isArray(item.authorizedUids)&&item.authorizedUids.includes(uid);
  return {
    archiveContractIds:contracts.filter(c=>keep(c)&&historical(c)).map(c=>c.id),
    archiveReleaseIds:releases.filter(r=>keep(r)&&releasedBy(r,day)).map(r=>r.id)
  };
}
export function buenosAiresDay(now=new Date()){
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(p=>[p.type,p.value]));
  return [parts.year,parts.month,parts.day].join('-');
}
