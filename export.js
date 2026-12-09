import {sceneStatuses,uid} from './sample.js';

export function download(name,content,type){
  const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');
  a.href=url;a.download=name.replace(/[\\/:*?"<>|]/g,'-');document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
export function markdown(p,kind,selected){
  const scenes=kind==='scene'?[selected]:p.scenes;
  if(kind==='text')return '# '+p.title+'\n\n'+scenes.filter(s=>s.text.trim()).map(s=>'## '+s.title+'\n\n'+s.text).join('\n\n');
  const field=(title,text)=>text?'\n\n### '+title+'\n\n'+text:'';
  const people=kind==='scene'?p.people.filter(c=>selected.cast.includes(c.id)):p.people;
  return '# '+p.title+field('Prämisse',p.premise)+field('Thema',p.theme)+field('Plot',p.plot)+field('Figuren',people.map(c=>c.name+' — '+c.bio).join('\n\n'))+
    scenes.map(s=>'\n\n## '+s.part+' / '+s.title+'\n\nStand: '+s.status+field('Figuren der Szene',people.filter(c=>s.cast.includes(c.id)).map(c=>c.name).join(', '))+field('Zusammenfassung',s.summary)+field('Absicht',s.purpose)+field('Offene Frage',s.question)+field('Manuskript',s.text)+field('Nächster Schritt',s.next)).join('')+(kind==='full'?field('Ideenspeicher',p.ideas):'');
}
export function unpack(raw){
  const {format,version,project:p}=JSON.parse(raw)??{};
  const strings=(o,keys)=>o&&keys.every(k=>typeof o[k]==='string');
  const invalid=()=>Error('Ungültige Projektsicherung');
  if(format!=='schreibwerkstatt'||version!==1||!strings(p,['title','premise','theme','plot','ideas','last'])||
    !Array.isArray(p.people)||!p.people.every(c=>strings(c,['id','name','bio']))||
    !Array.isArray(p.scenes)||!p.scenes.every(s=>strings(s,['id','part','title','summary','purpose','question','text','next','status'])))throw invalid();
  const personIds=new Set(p.people.map(c=>c.id));
  const sceneIds=new Set(p.scenes.map(s=>s.id));
  const hasValidLastScene=sceneIds.size?sceneIds.has(p.last):p.last==='';
  if(personIds.size!==p.people.length||sceneIds.size!==p.scenes.length||!hasValidLastScene||
    !p.scenes.every(s=>sceneStatuses.includes(s.status)&&Array.isArray(s.cast)&&s.cast.every(id=>personIds.has(id))&&
      Array.isArray(s.versions)&&s.versions.every(v=>strings(v,['date','text'])&&Number.isFinite(Date.parse(v.date)))))throw invalid();
  return {...p,id:uid(),rev:0,title:p.title+' (Import)'};
}
