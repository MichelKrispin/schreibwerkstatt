export const uid = () => crypto.randomUUID();
export const sceneStatuses = ['Skizze','Rohfassung','Überarbeitet'];
export const relationTypes = {
  setup: ['Bereitet vor', 'Löst auf'],
  continuation: ['Wird fortgesetzt in', 'Setzt fort'],
};
export function scene(title='Neue Szene',part='Teil 1'){
  return {id:uid(),title,part,status:'Skizze',summary:'',purpose:'',question:'',cast:[],text:'',next:'',versions:[]};
}
export function project(title){
  const first=scene();
  return {id:uid(),title,premise:'',theme:'',plot:'',scenes:[first],people:[],ideas:'',relations:[],last:first.id,rev:0};
}
export function example(){
  const p=project('Die Fundsache');
  p.premise='Am letzten Tag des Bahnhofsfundbüros muss Mina einen Koffer zurückgeben, den niemand verloren haben will.';
  p.theme='Wem gehört eine Erinnerung, wenn zwei Menschen sie unterschiedlich erzählen?';
  p.plot='I · Der Auftrag: Mina findet einen Abholschein aus dem Jahr ihrer Geburt.\nII · Die Gegenstimme: Eine ehemalige Schaffnerin widerspricht dem Eintrag.\nIII · Die Rückgabe: Mina muss entscheiden, was ins neue Inventar kommt.';
  const mina={id:uid(),name:'Mina Kern',bio:'Räumt das Fundbüro ihres Vaters. Vertraut Listen mehr als Erzählungen.'};
  const ruth={id:uid(),name:'Ruth Berger',bio:'Ehemalige Schaffnerin. Möchte genau eine Sache aus dem Koffer zurück.'};
  p.people=[mina,ruth];
  p.scenes=['Das letzte Fach','Zwei Marken Tee','Die Durchsage','Inventur'].map((t,i)=>scene(t,['I · Der Auftrag','II · Die Gegenstimme','II · Die Gegenstimme','III · Die Rückgabe'][i]));
  const [a,b,c,d]=p.scenes;
  Object.assign(a,{status:'Überarbeitet',cast:[mina.id],summary:'Mina öffnet Fach 19. Auf dem Abholschein steht ihre alte Adresse.',purpose:'Ein Routineauftrag wird persönlich.',text:'Für die Regenschirme brauchte Mina drei Kartons, für die Handschuhe einen. Alles andere passte in die blaue Wanne. Als sie die Wanne mit dem Knie zur Tür schob, fiel hinter ihr eine Klappe zu.\n\nFach neunzehn. Sie hatte es für eine Blende gehalten. Darin stand ein kleiner Koffer, mit einem Schnürsenkel statt eines Griffs. Auf dem Abholschein erkannte sie zuerst die Sieben, durch die ihr Vater immer zwei Striche zog. Dann die Adresse.\n\nSie zog die Wanne zurück ins Zimmer und schloss die Tür.'});
  Object.assign(b,{status:'Rohfassung',cast:[mina.id,ruth.id],summary:'Ruth kommt wegen einer Thermoskanne. Den Koffer erkennt sie am Griff.',purpose:'Ruths Erinnerung widerspricht dem Abholschein.',question:'Warum hat Ruth dreißig Jahre gewartet?',next:'Ruth soll den Schnürsenkel lösen, bevor Mina ihre Frage stellen kann.',text:'Die Frau stellte zwei Becher auf den Tresen. Der eine hatte einen goldenen Rand.\n\n»Für schwarzen Tee«, sagte sie und tippte dagegen. »Im anderen schmeckt er nach Pfefferminze.«\n\nMina sah auf die Uhr. »Wir schließen.«\n\n»Ich weiß. Deswegen bin ich ja hier.«'});
  Object.assign(c,{cast:[ruth.id],summary:'Eine alte Durchsage bekommt durch Ruths Erzählung eine zweite Bedeutung.'});
  Object.assign(d,{cast:[mina.id],summary:'Mina schreibt den letzten Eintrag. Was trägt sie als zurückgegeben ein?'});
  p.last=b.id;p.ideas='Der goldene Rand könnte später auf einem Foto wiederkehren.';return p;
}
