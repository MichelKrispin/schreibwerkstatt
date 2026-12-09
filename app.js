import {example,project,scene,sceneStatuses,uid} from './sample.js';
import {download,markdown,unpack} from './export.js';
const $=q=>document.querySelector(q), page=$('#page'), status=$('#save');
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key='werkstatt:'+new URL('.',import.meta.url).pathname;
let projects=[],p,db;
const saves=new Map();
let view='Heute', tab='Text',personId='',savedCursor=null;
const active=()=>p.scenes.find(s=>s.id===p.last)||p.scenes[0];
function updateSaveStatus(){
  const state=saves.get(p.id);
  const error=state?.error;
  status.classList.toggle('error',Boolean(error));
  status.textContent=error?'Änderungen nicht gespeichert':state?.pending?'Speichert …':'Lokal gespeichert';
  $('#save-error-text').textContent=error||'';
  $('#save-error').hidden=!error;
}
function warnBeforeLeaving(event){
  event.preventDefault();
  event.returnValue='';
}
function updateUnloadWarning(){
  const hasUnsavedChanges=[...saves.values()].some(state=>state.pending||state.error);
  if(hasUnsavedChanges)window.addEventListener('beforeunload',warnBeforeLeaving);
  else window.removeEventListener('beforeunload',warnBeforeLeaving);
}
function save(){
  let state=saves.get(p.id);
  if(!state){
    state={queue:Promise.resolve(),pending:0,error:''};
    saves.set(p.id,state);
  }
  if(state.error)return;
  const expected=p.rev++;
  const snapshot=structuredClone(p);
  state.pending++;
  updateSaveStatus();
  updateUnloadWarning();
  state.queue=state.queue.then(()=>{
    if(!state.error)return db.write(snapshot,expected);
  }).catch(error=>{
    state.error=error.message||'Speichern fehlgeschlagen.';
  }).finally(()=>{
    state.pending--;
    if(p.id===snapshot.id)updateSaveStatus();
    updateUnloadWarning();
  });
}
function btn(label,action,value='',cls='',attrs=''){
  return '<button class="'+cls+'" data-action="'+action+'" data-value="'+esc(value)+'" '+attrs+'>'+esc(label)+'</button>';
}
function item(label,desc,action,id){
  return '<button class="item" data-action="'+action+'" data-value="'+esc(id)+'"><span><strong>'+esc(label||'Ohne Titel')+'</strong><small>'+esc(desc)+'</small></span><i aria-hidden="true">›</i></button>';
}
function field(name,label,value,multi=true,id=name){
  const attrs=' id="'+esc(id)+'" data-field="'+name+'"';
  // HTML discards the first newline immediately after a textarea opening tag.
  return '<label for="'+esc(id)+'">'+label+'</label>'+(multi?'<textarea rows="3"'+attrs+'>\n'+esc(value)+'</textarea>':'<input'+attrs+' value="'+esc(value)+'">');
}
function heading(kicker,title){return '<div class="eyebrow">'+esc(kicker)+'</div><h1 tabindex="-1">'+esc(title||'Ohne Titel')+'</h1>'}
const navItems=[['Heute','◷'],['Geschichte','¶'],['Material','✧'],['Export','⇩']];
function render(){
  const s=active();
  $('nav').innerHTML=navItems.map(([n,i])=>'<button data-action="go" data-value="'+n+'" '+((view===n||(view==='Szene'&&n==='Geschichte'))?'aria-current="page"':'')+'><b aria-hidden="true">'+i+'</b>'+n+'</button>').join('');
  let h='';
  if(view==='Heute'){
    const hero=s
      ?'<span class="eyebrow">Weiter bei · '+esc(s.part)+'</span><h2>'+esc(s.title||'Ohne Titel')+'</h2><p>'+esc(s.next||s.summary||'Was soll sich in dieser Szene verändern?')+'</p>'+btn('Weiterschreiben','open',s.id,'primary')
      :'<h2>Noch keine Szene</h2>'+btn('Erste Szene anlegen','addScene','','primary');
    h=heading('Schreibtisch',p.title)+'<section class="hero">'+hero+'</section><h2>Dein Manuskript</h2><p>'+p.scenes.length+' Szenen · '+p.scenes.filter(s=>s.text.trim()).length+' mit Text</p>'+item('Handlungsgerüst',p.premise||'Prämisse, Plot und Szenen','go','Geschichte')+item('Idee festhalten','Gedanken für später sammeln','ideas','');
  }else if(view==='Geschichte'){
    h=heading('Handlungsgerüst',p.title)+'<details><summary>Grundidee und Plot bearbeiten</summary>'+field('title','Projekttitel',p.title,false)+field('premise','Prämisse',p.premise)+field('theme','Thema oder zentrale Frage',p.theme)+field('plot','Plot und Wendepunkte',p.plot)+'</details>';
    let part=null;
    for(const sc of p.scenes){
      if(part!==sc.part){part=sc.part;h+='<h2>'+esc(part||'Ohne Abschnitt')+'</h2>'}
      h+=item(sc.title,sc.status+(sc.summary?' · '+sc.summary:''),'plan',sc.id);
    }
    h+='<p>'+btn('+ Szene anlegen','addScene')+'</p>';
  }else if(view==='Szene'){
    h=heading(s.part,s.title)+'<div class="tabs" role="group" aria-label="Szenenansicht">'+['Text','Plan','Überarbeiten'].map(t=>btn(t,'tab',t,t===tab?'selected':'','aria-pressed="'+(t===tab)+'"')).join('')+'</div>';
    if(tab==='Text'){
      h+='<details><summary>Szenenkontext</summary><p>'+esc([s.summary,s.purpose,s.question].filter(Boolean).join('\n\n')||'Ergänze den Kontext im Szenenplan.')+'</p>'+p.people.filter(c=>s.cast.includes(c.id)).map(c=>'<p><b>'+esc(c.name)+'</b> · '+esc(c.bio)+'</p>').join('')+'</details>'+field('text','Manuskript',s.text,true,'prose')+field('next','Beim nächsten Mal',s.next);
    }else if(tab==='Plan'){
      const position=p.scenes.indexOf(s);
      h+=field('title','Szenentitel',s.title,false)+field('part','Abschnitt',s.part,false)+field('summary','Was geschieht?',s.summary)+field('purpose','Was verändert sich?',s.purpose)+field('question','Offene Frage',s.question)+'<label for="state">Arbeitsstand</label><select id="state" data-field="status">'+sceneStatuses.map(v=>'<option '+(s.status===v?'selected':'')+'>'+v+'</option>').join('')+'</select><h2>Figuren der Szene</h2>'+p.people.map(c=>'<label class="cast"><input type="checkbox" data-cast="'+esc(c.id)+'" '+(s.cast.includes(c.id)?'checked':'')+'> '+esc(c.name||'Neue Figur')+'</label>').join('')+btn('Figuren bearbeiten','scenePeople')+'<h2>Reihenfolge</h2><p id="scene-position" role="status">Szene '+(position+1)+' von '+p.scenes.length+'</p><div class="row">'+btn('Eine Szene früher','move','-1','',position===0?'disabled':'')+btn('Eine Szene später','move','1','',position===p.scenes.length-1?'disabled':'')+'</div>';
      h+='<p>'+btn('Szene löschen','deleteScene','','error')+'</p>';
    }else{
      h+='<p>Halte vor einem neuen Durchgang die aktuelle Textfassung fest.</p>'+btn('Textfassung sichern','version')+field('question','Überarbeitungsfrage',s.question)+field('next','Nächster Schritt',s.next)+'<h2>Frühere Fassungen</h2>'+(s.versions.map((v,i)=>'<details><summary>'+esc(new Date(v.date).toLocaleString('de-DE'))+'</summary><p class="version-text">'+esc(v.text||'(Leerer Text)')+'</p>'+btn('Als aktuellen Text übernehmen','restore',i)+'</details>').reverse().join('')||'<p>Noch keine Fassung gesichert.</p>');
    }
  }else if(view==='Material'){
    const cards=p.people.map(c=>{
      const scenes=p.scenes.filter(sc=>sc.cast.includes(c.id));
      return '<details '+(personId===c.id?'open':'')+' data-person="'+esc(c.id)+'">'+
        '<summary>'+esc(c.name||'Neue Figur')+'</summary>'+
        field('name','Name',c.name,false,'n'+c.id)+
        field('bio','Motiv und Hintergrund',c.bio,true,'b'+c.id)+
        scenes.map(sc=>item(sc.title,sc.part,'plan',sc.id)).join('')+
        '<p>'+btn('Figur löschen','deletePerson','','error')+'</p>'+
        '</details>';
    }).join('');
    h=heading(p.title,'Figuren und Ideen')+cards+btn('+ Figur anlegen','addPerson')+
      field('ideas','Ideenspeicher',p.ideas);
  }else if(view==='Regal'){
    h=heading('Bücherregal','Deine Projekte')+projects.map(q=>item(q.title,q.scenes.length+' Szenen'+(q===p?' · geöffnet':'')+(saves.get(q.id)?.error?' · Änderungen nicht gespeichert':''),'switch',q.id)).join('')+'<form id="newProject"><h2>Neues Projekt</h2><label for="newTitle">Arbeitstitel</label><input id="newTitle" required maxlength="200"><p><button class="primary">Projekt anlegen</button></p></form>'+importUI();
  }else{
    h=heading(p.title,'Exportieren')+'<p>Speichere eine Datei. Für Feedback kannst du sie anschließend im Chat anhängen.</p>'+
      item('Gesamtes Projekt','Markdown · Plot, Figuren, Szenen, Manuskript und Notizen','export','full')+
      (s?item('Aktuelle Szene','Markdown · '+s.title+' samt Kontext','export','scene')+
        item('Nur das Manuskript','Markdown · Lesefassung in Szenenreihenfolge','export','text'):'')+
      item('Projektsicherung','JSON · einschließlich aller Textfassungen','export','backup')+importUI();
  }
  page.innerHTML=h;
}
function importUI(){return '<details><summary>Projektsicherung importieren</summary><label for="restoreFile">JSON-Datei als eigenes Projekt öffnen</label><input type="file" id="restoreFile" accept=".json,application/json"><div id="import-error" class="error" role="alert"></div></details>'}
function appRoute(state=history.state){
  return state?.app===key?state:null;
}
function recordRoute(replace){
  const previous=appRoute();
  const route={
    app:key,
    depth:previous?.depth??0,
    projectId:p.id,
    view,
    sceneId:view==='Szene'?active().id:null,
    tab:view==='Szene'?tab:null,
  };
  if(replace){
    history.replaceState(route,'');
    return;
  }
  if(previous&&['projectId','view','sceneId','tab'].every(name=>previous[name]===route[name]))return;
  if(previous)history.replaceState({...previous,scrollTop:page.scrollTop,windowY:window.scrollY},'');
  route.depth++;
  history.pushState(route,'');
}
function showView({focusHeading=true,scrollTop=0,windowY=0}={}){
  render();
  $('#back').hidden=!appRoute()?.depth;
  if(focusHeading)$('h1').focus({preventScroll:true});
  page.scrollTop=scrollTop;
  window.scrollTo(0,windowY);
}
function go(v,{focusHeading=true,replace=false}={}){
  view=v;
  recordRoute(replace);
  showView({focusHeading});
}
function rememberProject(){
  try{return localStorage.getItem(key)}
  catch{return null}
}
function selectProject(q){
  p=q;
  try{localStorage.setItem(key,p.id)}catch{/* IndexedDB also works without this preference. */}
  personId='';
  savedCursor=null;
  updateSaveStatus();
}
function choose(q,navigationOptions){
  selectProject(q);
  go('Heute',navigationOptions);
}
function selectScene(id){
  if(p.last===id)return;
  p.last=id;
  save();
}
let backPending=false;
function back(){
  if(!appRoute()?.depth||backPending)return;
  backPending=true;
  history.back();
}
window.addEventListener('popstate',e=>{
  backPending=false;
  const route=appRoute(e.state);
  if(!p||!route)return;
  const q=projects.find(project=>project.id===route.projectId);
  if(!q)return go('Heute',{replace:true});
  if(q!==p)selectProject(q);
  if(route.view==='Szene'){
    if(!p.scenes.some(s=>s.id===route.sceneId))return go('Geschichte',{replace:true});
    selectScene(route.sceneId);
    tab=route.tab;
  }
  view=route.view;
  showView(route);
});
function enableEdgeSwipe(){
  if(navigator.standalone!==true&&!matchMedia('(display-mode: standalone)').matches)return;
  document.body.classList.add('edge-swipe');
  let start;
  window.addEventListener('pointerdown',e=>{
    start=null;
    if(e.pointerType!=='touch'||!e.isPrimary||e.clientX>24||!appRoute()?.depth||
      e.target.closest('input,textarea,select,[contenteditable]'))return;
    start={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  window.addEventListener('pointerup',e=>{
    if(start?.id!==e.pointerId)return;
    const distance=e.clientX-start.x;
    const drift=Math.abs(e.clientY-start.y);
    start=null;
    if(distance>=64&&distance>drift*1.5)back();
  });
  window.addEventListener('pointercancel',()=>{start=null});
  window.addEventListener('popstate',()=>{start=null});
}
function version(s){s.versions.push({date:new Date().toISOString(),text:s.text})}
function fitVisibleViewport(){
  const viewport=window.visualViewport;
  if(!viewport)return;
  const style=document.documentElement.style;
  function update(){
    // The on-screen keyboard can resize and shift only the visual viewport.
    if(viewport.scale===1&&viewport.height<window.innerHeight){
      style.setProperty('--app-height',Math.round(viewport.height)+'px');
      style.setProperty('--app-top',Math.round(viewport.offsetTop)+'px');
    }else{
      style.removeProperty('--app-height');
      style.removeProperty('--app-top');
    }
  }
  viewport.addEventListener('resize',update);
  viewport.addEventListener('scroll',update);
  update();
}
fitVisibleViewport();
enableEdgeSwipe();
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b||!p)return;
  const a=b.dataset.action,v=b.dataset.value,s=active();
  if(b.id==='shelf')return go('Regal');
  if(a==='back')return back();
  if(a==='go')go(v);
  if(a==='scenePeople')go('Material');
  if(a==='ideas'){go('Material');$('#ideas').focus()}
  if(a==='switch')choose(projects.find(q=>q.id===v));
  if(a==='plan'||a==='open'){
    selectScene(v);
    tab=a==='plan'?'Plan':'Text';
    go('Szene');
  }
  if(a==='tab'){
    tab=v;
    recordRoute(true);
    render();
    $('.tabs [aria-pressed="true"]').focus({preventScroll:true});
    if(v==='Text'&&savedCursor?.id===s.id)$('#prose').setSelectionRange(savedCursor.pos,savedCursor.pos);
  }
  if(a==='addScene'){const n=scene('Neue Szene',p.scenes.at(-1)?.part);p.scenes.push(n);p.last=n.id;save();tab='Plan';go('Szene');$('#title').select()}
  if(a==='move'){
    const from=p.scenes.indexOf(s),to=from+Number(v);
    if(to<0||to>=p.scenes.length)return;
    p.scenes.splice(from,1);
    p.scenes.splice(to,0,s);
    save();
    $('#scene-position').textContent='Szene '+(to+1)+' von '+p.scenes.length;
    const [earlier,later]=page.querySelectorAll('[data-action="move"]');
    earlier.disabled=to===0;
    later.disabled=to===p.scenes.length-1;
    if(to===0)later.focus({preventScroll:true});
    if(to===p.scenes.length-1)earlier.focus({preventScroll:true});
  }
  if(a==='deleteScene'){
    const title=s.title||'Ohne Titel';
    if(!window.confirm('Szene „'+title+'“ löschen?\n\nAuch ihr Text, ihre Notizen und früheren Fassungen werden gelöscht.'))return;
    const index=p.scenes.indexOf(s);
    p.scenes.splice(index,1);
    p.last=(p.scenes[index]??p.scenes.at(-1))?.id??'';
    if(savedCursor?.id===s.id)savedCursor=null;
    save();
    go('Geschichte',{replace:true});
  }
  if(a==='addPerson'){personId=uid();p.people.push({id:personId,name:'Neue Figur',bio:''});save();render();page.querySelector('details[open] input').select()}
  if(a==='deletePerson'){
    const card=b.closest('[data-person]');
    const id=card.dataset.person;
    const person=p.people.find(c=>c.id===id);
    const name=person.name||'Neue Figur';
    if(!window.confirm('Figur „'+name+'“ löschen?\n\nAuch ihre Zuordnungen zu Szenen werden entfernt.'))return;
    p.people=p.people.filter(c=>c.id!==id);
    for(const sc of p.scenes)sc.cast=sc.cast.filter(castId=>castId!==id);
    if(personId===id)personId='';
    const nextControl=card.nextElementSibling?.querySelector('summary')
      ?? card.previousElementSibling?.querySelector('summary')
      ?? page.querySelector('[data-action="addPerson"]');
    card.remove();
    save();
    nextControl.focus();
  }
  if(a==='version'){version(s);save();render();$('[data-action="version"]').focus({preventScroll:true})}
  if(a==='restore'){
    const old=s.versions[Number(v)].text;
    version(s);
    s.text=old;
    save();
    tab='Text';
    recordRoute(true);
    render();
    $('#prose').focus();
  }
  if(a==='export'){
    const backup=v==='backup';
    download(p.title+'-'+({backup:'Sicherung',full:'Projekt',scene:s?.title,text:'Manuskript'}[v])+(backup?'.json':'.md'),backup?JSON.stringify({format:'schreibwerkstatt',version:1,project:p},null,2):markdown(p,v,s),backup?'application/json':'text/markdown;charset=utf-8');
  }
});
page.addEventListener('submit',e=>{
  e.preventDefault();
  const input=$('#newTitle'),title=input.value.trim();
  if(!title){input.value='';input.reportValidity();return}
  const q=project(title);projects.push(q);choose(q);save();
});
function editField(el){
  const k=el.dataset.field;
  const card=el.closest('[data-person]');
  const owner=card?p.people.find(c=>c.id===card.dataset.person):view==='Szene'?active():p;
  owner[k]=el.value;
  if(card&&k==='name')card.querySelector('summary').textContent=el.value||'Neue Figur';
  if(k==='title')$('h1').textContent=el.value||'Ohne Titel';
  save();
}
page.addEventListener('input',e=>{
  if(e.target.matches('input[data-field],textarea[data-field]'))editField(e.target);
});
page.addEventListener('focusout',e=>{
  if(e.target.id!=='prose')return;
  const s=active();
  if(s)savedCursor={id:s.id,pos:e.target.selectionStart};
});
page.addEventListener('change',async e=>{
  const el=e.target;
  if(el.matches('select[data-field]'))editField(el);
  if(el.hasAttribute('data-cast')){const s=active(),id=el.dataset.cast;s.cast=el.checked?[...s.cast,id]:s.cast.filter(v=>v!==id);save()}
  if(el.id==='restoreFile'&&el.files[0]){
    const message=$('#import-error');
    message.textContent='';
    el.disabled=true;
    try{
      const q=unpack(await el.files[0].text());
      if(!el.isConnected)return;
      projects.push(q);
      choose(q);
      save();
    }catch{
      message.textContent='Diese Datei ist keine gültige Projektsicherung der Schreibwerkstatt.';
      el.value='';
    }finally{
      el.disabled=false;
    }
  }
});
try{
  if(!window.isSecureContext)throw Error('Unsicherer Kontext');
  db=await import('./storage.js');
  projects=await db.loadProjects(example);
  const lastProject=rememberProject();
  history.scrollRestoration='manual';
  choose(projects.find(q=>q.id===lastProject)||projects[0],{focusHeading:false,replace:true});
  $('#brand').hidden=true;
  $('#shelf').hidden=false;
}catch{
  page.textContent=window.isSecureContext
    ?'Die Werkstatt konnte den lokalen Speicher nicht öffnen. Erlaube Website-Daten im Browser und lade die Seite neu.'
    :'Öffne die Schreibwerkstatt über HTTPS oder lokal über http://localhost.';
}
async function prepareOffline(){
  const offline=$('#offline');
  const unavailable='Offline-Modus nicht verfügbar';
  if(!('serviceWorker' in navigator)){
    offline.textContent=unavailable;
    return;
  }
  try{
    const registration=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
    if(registration.active){
      offline.textContent='Offline bereit';
      return;
    }
    const worker=registration.installing||registration.waiting;
    if(!worker){
      offline.textContent=unavailable;
      return;
    }
    function updateOfflineStatus(){
      if(worker.state==='activated')offline.textContent='Offline bereit';
      if(worker.state==='redundant')offline.textContent=unavailable;
    }
    worker.addEventListener('statechange',updateOfflineStatus);
    updateOfflineStatus();
  }catch{
    offline.textContent=unavailable;
  }
}
prepareOffline();
