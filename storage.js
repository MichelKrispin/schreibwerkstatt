const dbName='schreibwerkstatt:'+new URL('.',import.meta.url).pathname;
const db=await new Promise((resolve,reject)=>{
  const req=indexedDB.open(dbName,1);
  req.onupgradeneeded=()=>req.result.createObjectStore('projects',{keyPath:'id'});
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error);
});
export function loadProjects(createExample){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('projects','readwrite');
    const store=tx.objectStore('projects');
    const req=store.getAll();
    let projects;
    req.onsuccess=()=>{
      projects=req.result;
      if(projects.length)return;
      const sample=createExample();
      store.add(sample);
      projects.push(sample);
    };
    tx.oncomplete=()=>resolve(projects);
    tx.onabort=()=>reject(tx.error);
  });
}
export function write(snapshot,expected){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('projects','readwrite');
    const store=tx.objectStore('projects');
    const req=store.get(snapshot.id);
    let conflict=false;
    req.onsuccess=()=>{
      if((req.result?.rev??0)!==expected){conflict=true;tx.abort();return}
      store.put(snapshot);
    };
    tx.oncomplete=resolve;
    tx.onabort=()=>reject(Error(conflict
      ?'Dieses Projekt wurde in einem anderen Tab geändert. Lade eine Projektsicherung herunter und öffne die Werkstatt neu.'
      :'Speichern fehlgeschlagen. Lade eine Projektsicherung herunter.'));
  });
}
