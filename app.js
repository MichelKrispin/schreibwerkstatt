import {example, project, scene, relationTypes, uid} from './sample.js';
import {download, markdown, unpack} from './export.js';
import {areas, defaultArea, home, href, readRoute, routeExists, sceneRoute, sceneTabs} from './routes.js';
import {esc, link, nameOf, renderPage, renderSheet, sceneMatches, titleOf, typeOptions} from './views.js';

const $ = selector => document.querySelector(selector);
const page = $('#page');
const status = $('#save');
const dialog = $('#sheet');
const sheetBody = $('#sheet-body');
const key = 'werkstatt:' + new URL('.', import.meta.url).pathname;
const saves = new Map();
const visits = new Map();
const positions = new Map();
let projects = [], p, db, entry;
let writing = false;
let backPending = false;
let returningToEditor = false;
let sheetOpener = null;
let offline = 'Offline-Status wird geprüft …';
const recent = () => p.scenes.find(s => s.id === p.last) ?? p.scenes[0];
const currentScene = () => p.scenes.find(s => s.id === entry.route.sceneId);
const projectFor = route => projects.find(q => q.id === route?.projectId);
const valid = route => routeExists(projectFor(route), route);
const appState = (state = history.state) => state?.app === key && state.route ? state : null;
const tabKey = (id, area) => JSON.stringify([id, area]);
const positionKey = state => JSON.stringify([state.id, href(state.route)]);
const summary = s => ({id: s.id, route: s.route, match: s.match});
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

function readPreference(name) {
  try { return localStorage.getItem(name); }
  catch { return null; }
}

function writePreference(name, value) {
  try { localStorage.setItem(name, value); }
  catch { /* The project still lives in IndexedDB. */ }
}

const typeSettings = {};
const defaultTypeLayout = Object.values(typeOptions).map(options => options[1][0]).join(' ');
const typeLayout = () => Object.values(typeSettings).join(' ');
for (const [setting, options] of Object.entries(typeOptions)) {
  const stored = readPreference(key + ':type:' + setting);
  typeSettings[setting] = options.some(([value]) => value === stored) ? stored : options[1][0];
  document.documentElement.style.setProperty('--type-' + setting, typeSettings[setting]);
}

function updateBackupStatus() {
  const nodes = document.querySelectorAll('[data-backup-status]');
  if (!nodes.length) return;
  const stamp = Date.parse(readPreference(key + ':backup:' + p.id));
  const label = Number.isFinite(stamp)
    ? 'Letzter Sicherungsdownload gestartet am ' + new Date(stamp).toLocaleString('de-DE', {dateStyle: 'medium', timeStyle: 'short'}) + ' Uhr.'
    : 'Noch kein Sicherungsdownload auf diesem Gerät erfasst.';
  for (const node of nodes) node.textContent = label;
}
window.addEventListener('storage', event => {
  if (p && (event.key === null || event.key === key + ':backup:' + p.id)) updateBackupStatus();
});

function selectProject(q) {
  p = q;
  p.relations ??= [];
  writePreference(key, p.id);
  updateSaveStatus();
}

function editorKey() {
  return key + ':cursor:' + JSON.stringify([p.id, entry.route.sceneId]);
}

function rememberEditor() {
  const prose = $('#prose');
  // Looking up a hit leaves the saved writing position intact.
  if (!prose || entry.match?.tab === 'Text') return;
  writePreference(editorKey(), JSON.stringify({
    start: prose.selectionStart,
    end: prose.selectionEnd,
    direction: prose.selectionDirection,
    scroll: prose.scrollTop,
    layout: typeLayout(),
  }));
}

function revealProsePosition(prose, offset) {
  // Measure the wrapped prefix without changing the manuscript or its undo history.
  const measure = document.createElement('textarea');
  measure.className = 'manuscript measure-prefix';
  measure.style.width = prose.getBoundingClientRect().width + 'px';
  measure.tabIndex = -1;
  measure.setAttribute('aria-hidden', 'true');
  measure.value = prose.value.slice(0, offset) + '\u200b';
  prose.after(measure);
  prose.scrollTop = measure.scrollHeight - prose.clientHeight / 2;
  measure.remove();
}

function restoreEditor(focusMatch = false) {
  const prose = $('#prose');
  const {match, route} = entry;
  if (match && match.tab === route.tab) {
    const field = match.tab === 'Text' ? prose : $('#title');
    if (field && field.value.slice(match.start, match.end) === match.text) {
      field.setSelectionRange(match.start, match.end);
      if (focusMatch) field.focus();
      if (field === prose) revealProsePosition(prose, match.start);
      return focusMatch;
    }
  }
  if (!prose) return false;
  const raw = readPreference(editorKey());
  if (raw) {
    try {
      const {start, end, direction, scroll, layout = defaultTypeLayout} = JSON.parse(raw);
      prose.setSelectionRange(start, end, direction);
      if (layout === typeLayout()) prose.scrollTop = scroll;
      else revealProsePosition(prose, direction === 'backward' ? prose.selectionStart : prose.selectionEnd);
    } catch { /* A missing or unreadable preference needs no migration. */ }
  }
  return false;
}

function setWriting(value) {
  writing = value;
  document.body.classList.toggle('writing', value);
  $('#done').hidden = !value;
}

function viewLabel(route) {
  const q = projectFor(route);
  if (route.view === 'Szene') return titleOf(q.scenes.find(s => s.id === route.sceneId));
  if (route.view === 'Figur') return nameOf(q.people.find(c => c.id === route.personId));
  if (route.view === 'Geschichte') return 'Szenen';
  if (route.view === 'Regal') return 'Bücherregal';
  if (route.view === 'Fassung') return 'Fassung';
  if (route.view === 'Export') return 'Export';
  return route.view;
}

function renderHeader() {
  const isText = entry.route.view === 'Szene' && entry.route.tab === 'Text';
  const parent = entry.parents.findLast(item => valid(item.route));
  const backButton = $('#back');
  backButton.hidden = !parent;
  $('#back-label').textContent = parent ? viewLabel(parent.route) : '';
  backButton.setAttribute('aria-label', parent ? 'Zurück zu „' + viewLabel(parent.route) + '“' : 'Zurück');
  $('#context').hidden = !isText;
  $('#appearance').hidden = !isText;
  $('#project-menu').hidden = isText;
  updateHeaderTitle();
}

function updateHeaderTitle() {
  const compact = page.classList.contains('editor');
  $('#header-title').textContent = $('h1')?.textContent ?? '';
  $('#header-title').hidden = !compact && page.scrollTop < 78;
}

function renderNav() {
  $('#areas').innerHTML = areas.map(area => link(area, home(p.id, area), {
    cls: 'nav-link',
    attrs: 'data-area="' + area + '"' + (entry.area === area ? ' aria-current="true"' : ''),
  })).join('');
}

function rememberView(origin = document.activeElement) {
  if (!entry) return;
  rememberEditor();
  const prior = positions.get(positionKey(entry));
  const inside = page.contains(origin) || $('header').contains(origin);
  const target = inside && origin !== $('h1') ? {
    id: origin.id,
    href: origin.getAttribute('href'),
  } : prior?.target;
  positions.set(positionKey(entry), {
    top: page.scrollTop,
    search: $('#scene-search')?.value,
    shown: $('#search-results')?.childElementCount,
    details: Array.from(page.querySelectorAll('details[id][open]'), item => item.id),
    target,
  });
}

function render({focus = true, focusMatch = false, restore = true, notice = ''} = {}) {
  const {route, area} = entry;
  document.body.dataset.view = route.view;
  page.classList.toggle('editor', route.view === 'Szene' && route.tab === 'Text');
  const current = currentScene();
  page.innerHTML = (notice ? '<p class="notice" role="status">' + esc(notice) + '</p>' : '') + renderPage(p, route, {
    projects, saveStates: saves, scene: route.view === 'Export' ? current ?? recent() : current, recent: recent(),
  });
  renderHeader();
  renderNav();
  updateBackupStatus();
  const position = restore ? positions.get(positionKey(entry)) : null;
  if (position?.search && $('#scene-search')) {
    $('#scene-search').value = position.search;
    updateSceneSearch(position.shown);
  }
  for (const id of position?.details ?? []) {
    const details = document.getElementById(id);
    if (details) details.open = true;
  }
  page.scrollTop = position?.top ?? 0;
  updateHeaderTitle();
  const focusedMatch = restoreEditor(focusMatch);
  if (focus && !focusedMatch) {
    const target = position?.target;
    const control = (target?.id && document.getElementById(target.id)) ||
      (target?.href && Array.from(page.querySelectorAll('a')).find(a => a.getAttribute('href') === target.href));
    // Returning to a document restores its selection without reopening the keyboard.
    (control?.id === 'prose' ? $('h1') : control || $('h1')).focus({preventScroll: true});
  }
  if (!['Regal', 'Export'].includes(route.view)) visits.set(tabKey(p.id, area), entry);
}

function show(next, options) {
  $('#prose')?.blur();
  const q = projectFor(next.route);
  if (q !== p) selectProject(q);
  entry = next;
  setWriting(false);
  render(options);
}

function makeEntry(route, area = defaultArea(route), parents = [], previousId = null, id = uid()) {
  return {app: key, id, route, area, parents, previousId};
}

function commit(next, replace, options) {
  history[replace ? 'replaceState' : 'pushState'](next, '', href(next.route));
  show(next, options);
}

function go(route, {area = entry.area, child = true, origin, focus = true, match} = {}) {
  if (!valid(route)) return;
  const wasSheet = Boolean(appState()?.sheet);
  if (!wasSheet) rememberView(origin);
  hideSheet();
  const parents = child ? [...entry.parents, summary(entry)] : [];
  const next = {...makeEntry(route, area, parents, entry.id), match};
  commit(next, wasSheet, {focus, focusMatch: Boolean(match)});
}

function switchArea(area, origin) {
  const cached = visits.get(tabKey(p.id, area));
  if (area === entry.area && entry.route.view === area) return;
  rememberView(origin);
  if (area === entry.area && !['Export', 'Regal'].includes(entry.route.view)) {
    const root = entry.parents.find(parent => parent.route.view === area && valid(parent.route));
    const next = makeEntry(home(p.id, area), area, [], entry.id);
    if (root && positions.has(positionKey(root))) positions.set(positionKey(next), positions.get(positionKey(root)));
    commit(next, false);
    return;
  }
  if (!cached || !valid(cached.route)) {
    commit(makeEntry(home(p.id, area), area, [], entry.id), false);
    return;
  }
  const parents = cached.parents.filter(parent => valid(parent.route));
  const next = {...makeEntry(cached.route, area, parents, entry.id), match: cached.match};
  if (positions.has(positionKey(cached))) positions.set(positionKey(next), positions.get(positionKey(cached)));
  commit(next, false);
}

function switchMode(tab) {
  if (!sceneTabs.includes(tab) || entry.route.tab === tab) return;
  rememberView();
  commit({...entry, route: sceneRoute(p.id, currentScene().id, tab)}, true, {focus: false});
  $('.tabs [aria-pressed="true"]').focus({preventScroll: true});
}

function back() {
  if (backPending) return;
  if (dialog.open) {
    closeSheet();
    return;
  }
  rememberView();
  const index = entry.parents.findLastIndex(parent => valid(parent.route));
  if (index < 0) return;
  const parent = entry.parents[index];
  if (parent.id === entry.previousId) {
    backPending = true;
    history.back();
    return;
  }
  const next = makeEntry(parent.route, entry.area, entry.parents.slice(0, index), entry.previousId, parent.id);
  commit({...next, match: parent.match}, true);
}

function entryForUrl() {
  const route = readRoute(location.hash);
  if (valid(route)) {
    const area = defaultArea(route);
    const root = makeEntry(home(route.projectId, area), area);
    if (route.view === 'Fassung') {
      const revise = makeEntry(sceneRoute(route.projectId, route.sceneId, 'Überarbeiten'), area);
      return makeEntry(route, area, [summary(root), summary(revise)]);
    }
    return makeEntry(route, area, route.view === area ? [] : [summary(root)]);
  }
  const fallback = projects.find(q => q.id === readPreference(key)) ?? projects[0];
  return makeEntry(home(fallback.id));
}

function showSheet(name, opener = null) {
  const s = currentScene();
  if (!['project', 'context', 'appearance', 'cast', 'relation'].includes(name) || (name !== 'project' && !s)) return false;
  sheetOpener = opener ?? document.querySelector('[data-action="sheet"][data-value="' + name + '"]');
  returningToEditor = writing;
  const [title, body] = renderSheet(name, p, s, offline);
  $('#sheet-title').textContent = title;
  sheetBody.innerHTML = body;
  if (name === 'appearance') {
    for (const control of sheetBody.querySelectorAll('[data-type-setting]')) {
      control.value = typeSettings[control.dataset.typeSetting];
    }
  }
  updateBackupStatus();
  dialog.dataset.sheet = name;
  dialog.showModal();
  sheetBody.scrollTop = 0;
  return true;
}

function openSheet(name, opener) {
  if (dialog.open) return;
  rememberView(opener);
  if (showSheet(name, opener)) history.pushState({...entry, sheet: name}, '', href(entry.route));
}

function hideSheet({restoreFocus = false, resume = false} = {}) {
  if (!dialog.open) return;
  dialog.close();
  if (restoreFocus) {
    if (returningToEditor && resume && $('#prose')) {
      $('#prose').focus({preventScroll: true});
      restoreEditor();
    } else {
      if (returningToEditor) setWriting(false);
      sheetOpener?.focus({preventScroll: true});
      restoreEditor();
    }
  }
  returningToEditor = false;
  sheetOpener = null;
}

function closeSheet({resume = false, refresh = false} = {}) {
  if (backPending) return;
  const name = dialog.dataset.sheet;
  hideSheet({restoreFocus: !refresh, resume});
  if (refresh) {
    render({focus: false});
    (name === 'cast' ? $('#assign-cast') : $('#add-relation'))?.focus({preventScroll: true});
  }
  if (appState()?.sheet) {
    backPending = true;
    history.back();
  }
}

window.addEventListener('popstate', event => {
  backPending = false;
  if (!p) return;
  const state = appState(event.state);
  if (state?.id === entry.id && href(state.route) === href(entry.route)) {
    if (state.sheet && !dialog.open) showSheet(state.sheet);
    if (!state.sheet && dialog.open) {
      const name = dialog.dataset.sheet;
      hideSheet({restoreFocus: true});
      if (name === 'cast') {
        render({focus: false});
        $('#assign-cast')?.focus({preventScroll: true});
      }
    }
    return;
  }
  if (!dialog.open) rememberView();
  hideSheet();
  if (state && valid(state.route)) {
    const {sheet, ...next} = state;
    show(next);
    if (sheet) showSheet(sheet);
    return;
  }
  const next = entryForUrl();
  commit(next, true, {notice: readRoute(location.hash) && !valid(readRoute(location.hash))
    ? 'Das verlinkte Projekt oder Ziel ist hier nicht verfügbar.' : ''});
});

function enableEdgeSwipe() {
  if (navigator.standalone !== true && !matchMedia('(display-mode: standalone)').matches) return;
  document.body.classList.add('edge-swipe');
  let start;
  window.addEventListener('pointerdown', event => {
    start = null;
    if (event.pointerType !== 'touch' || !event.isPrimary || event.clientX > 24 ||
        !entry?.parents.length || dialog.open || event.target.closest('input,textarea,select,[contenteditable]')) return;
    start = {id: event.pointerId, x: event.clientX, y: event.clientY};
  });
  window.addEventListener('pointerup', event => {
    if (start?.id !== event.pointerId) return;
    const distance = event.clientX - start.x;
    const drift = Math.abs(event.clientY - start.y);
    start = null;
    if (distance >= 64 && distance > drift * 1.5) back();
  });
  window.addEventListener('pointercancel', () => { start = null; });
  window.addEventListener('popstate', () => { start = null; });
}

function keepFieldVisible(field) {
  const scroller = field.closest('#page, #sheet-body');
  if (!scroller) return;
  const bounds = scroller.getBoundingClientRect();
  const rect = field.getBoundingClientRect();
  const gap = 8;
  if (rect.height > bounds.height - 2 * gap) {
    // Let the browser track the caret within a tall textarea already in view.
    if (rect.top >= bounds.bottom || rect.bottom <= bounds.top) scroller.scrollTop += rect.top - bounds.top;
  } else if (rect.bottom > bounds.bottom - gap) {
    scroller.scrollTop += rect.bottom - bounds.bottom + gap;
  } else if (rect.top < bounds.top + gap) {
    scroller.scrollTop += rect.top - bounds.top - gap;
  }
}

function fitVisibleViewport() {
  const viewport = window.visualViewport;
  if (!viewport) return;
  const style = document.documentElement.style;
  const touch = matchMedia('(any-pointer: coarse)');
  let width = window.innerWidth;
  let restingHeight = window.innerHeight;
  let lastField = null;
  let lastHeight = 0;
  let frame = 0;

  function update() {
    frame = 0;
    const field = document.activeElement;
    const editing = field?.matches('textarea, input:not([type]), input[type="text"], input[type="search"]');
    if (!editing || width !== window.innerWidth) {
      restingHeight = window.innerHeight;
      width = window.innerWidth;
    }

    // Safari shrinks the visual viewport. Other browsers can resize both viewports.
    const height = Math.round(viewport.height);
    const obscured = Math.max(restingHeight, window.innerHeight) - height;
    const keyboardOpen = touch.matches && editing && viewport.scale === 1 && obscured > 100;
    document.body.classList.toggle('keyboard-open', Boolean(keyboardOpen));
    if (viewport.scale === 1 && height < window.innerHeight) {
      style.setProperty('--app-height', height + 'px');
      style.setProperty('--app-top', Math.max(0, Math.round(viewport.offsetTop)) + 'px');
    } else {
      style.removeProperty('--app-height');
      style.removeProperty('--app-top');
    }

    // Keep the focused form field inside its own scroll area as the keyboard slides in.
    if (keyboardOpen && field.id !== 'prose' && (field !== lastField || height !== lastHeight)) {
      keepFieldVisible(field);
    }
    lastField = keyboardOpen ? field : null;
    lastHeight = height;
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  viewport.addEventListener('resize', schedule);
  viewport.addEventListener('scroll', schedule);
  window.addEventListener('resize', schedule);
  window.addEventListener('pageshow', schedule);
  document.addEventListener('focusin', schedule);
  document.addEventListener('focusout', schedule);
  update();
}

function finishWriting() {
  rememberEditor();
  $('#prose')?.blur();
  setWriting(false);
  restoreEditor();
  $('#context').focus({preventScroll: true});
}

function saveVersion(s) {
  s.versions.push({date: new Date().toISOString(), text: s.text});
}

function addScene() {
  const s = scene('Neue Szene', p.scenes.at(-1)?.part);
  p.scenes.push(s);
  if (p.scenes.length === 1) p.last = s.id;
  save();
  go(sceneRoute(p.id, s.id, 'Plan'));
  $('#title').select();
}

function moveScene(s, offset) {
  const from = p.scenes.indexOf(s), to = from + offset;
  if (to < 0 || to >= p.scenes.length) return;
  p.scenes.splice(from, 1);
  p.scenes.splice(to, 0, s);
  save();
  $('#scene-position').textContent = 'Szene ' + (to + 1) + ' von ' + p.scenes.length;
  const [earlier, later] = page.querySelectorAll('[data-action="move"]');
  earlier.disabled = to === 0;
  later.disabled = to === p.scenes.length - 1;
  if (earlier.disabled) later.focus({preventScroll: true});
  if (later.disabled) earlier.focus({preventScroll: true});
}

function deleteScene(s) {
  if (!window.confirm('Szene „' + titleOf(s) + '“ löschen?\n\nAuch ihr Text, ihre Notizen, Bezüge und früheren Fassungen werden gelöscht.')) return;
  const index = p.scenes.indexOf(s);
  p.scenes.splice(index, 1);
  p.relations = p.relations.filter(r => r.from !== s.id && r.to !== s.id);
  if (p.last === s.id) p.last = (p.scenes[index] ?? p.scenes.at(-1))?.id ?? '';
  save();
  back();
}

function addPerson() {
  const c = {id: uid(), name: 'Neue Figur', bio: ''};
  p.people.push(c);
  if (dialog.open && dialog.dataset.sheet === 'cast') currentScene().cast.push(c.id);
  save();
  go({...home(p.id, 'Figur'), personId: c.id});
  $('#name').select();
}

function deletePerson() {
  const id = entry.route.personId;
  const c = p.people.find(person => person.id === id);
  if (!window.confirm('Figur „' + nameOf(c) + '“ löschen?\n\nAuch ihre Zuordnungen zu Szenen werden entfernt.')) return;
  p.people = p.people.filter(person => person !== c);
  for (const s of p.scenes) s.cast = s.cast.filter(personId => personId !== id);
  save();
  back();
}

function restoreVersion(s) {
  const old = s.versions[Number(entry.route.version)].text;
  if (!window.confirm('Diese Fassung übernehmen? Die aktuelle Fassung wird vorher gesichert.')) return;
  saveVersion(s);
  s.text = old;
  p.last = s.id;
  writePreference(editorKey(), '');
  save();
  const origin = entry.parents.at(-1);
  const parents = origin?.route.view === 'Szene' ? entry.parents.slice(0, -1) : entry.parents;
  // A restored document stays within the scene's existing navigation hierarchy.
  commit(makeEntry(sceneRoute(p.id, s.id), entry.area, parents, entry.previousId), true);
}

function exportProject(kind) {
  const s = currentScene() ?? recent();
  const backup = kind === 'backup';
  download(p.title + '-' + ({backup: 'Sicherung', full: 'Projekt', scene: s?.title, text: 'Manuskript'}[kind]) +
    (backup ? '.json' : '.md'), backup ? JSON.stringify({format: 'schreibwerkstatt', version: 1, project: p}, null, 2)
    : markdown(p, kind, s), backup ? 'application/json' : 'text/markdown;charset=utf-8');
  if (backup) {
    writePreference(key + ':backup:' + p.id, new Date().toISOString());
    updateBackupStatus();
  }
}

const searchPageSize = 30;
function updateSceneSearch(limit = searchPageSize) {
  const query = $('#scene-search').value.trim();
  const results = $('#search-results');
  $('#scene-overview').hidden = Boolean(query);
  results.hidden = !query;
  let html = '', count = 0, more = false;
  if (query) {
    for (const hit of sceneMatches(p, query)) {
      if (count === limit) { more = true; break; }
      const titleHit = hit.field === 'title';
      html += link(titleOf(hit.scene), sceneRoute(p.id, hit.scene.id, titleHit ? 'Plan' : 'Text'), {
        description: (titleHit ? 'Szenentitel · ' : '') + hit.snippet,
        attrs: 'id="hit-' + count + '" data-start="' + hit.start + '" data-end="' + hit.end +
          '" data-match="' + esc(hit.text) + '"',
      });
      count++;
    }
  }
  results.innerHTML = html;
  $('#more-hits').hidden = !more;
  $('#search-status').textContent = !query ? '' : !count ? 'Keine passenden Szenen gefunden.' :
    more ? count + ' Treffer angezeigt. Weitere Treffer verfügbar.' : count + ' Treffer';
}

document.addEventListener('click', event => {
  if (!p || event.defaultPrevented) return;
  const anchor = event.target.closest('a[data-route]');
  if (anchor) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (backPending) return;
    const route = readRoute(anchor.hash);
    if (anchor.hasAttribute('data-area')) {
      switchArea(route.view, anchor);
    } else if (anchor.hasAttribute('data-project')) {
      go(route, {area: 'Heute', child: false, origin: anchor});
    } else if (anchor.hasAttribute('data-match')) {
      const {start, end, match} = anchor.dataset;
      go(route, {origin: anchor, match: {tab: route.tab, start: Number(start), end: Number(end), text: match}});
    } else if (areas.includes(route.view)) {
      go(route, {area: route.view, child: false, origin: anchor});
      if (anchor.hasAttribute('data-ideas')) $('#ideas')?.focus();
    } else {
      go(route, {origin: anchor, focus: !anchor.hasAttribute('data-resume')});
      if (anchor.hasAttribute('data-resume') && $('#prose')) {
        $('#prose').focus({preventScroll: true});
        restoreEditor();
      }
    }
    return;
  }

  const button = event.target.closest('button[data-action]');
  if (!button || backPending) return;
  const {action, value} = button.dataset;
  const s = currentScene();
  switch (action) {
    case 'back': back(); break;
    case 'done': finishWriting(); break;
    case 'sheet': openSheet(value, button); break;
    case 'closeSheet': closeSheet({resume: true, refresh: dialog.dataset.sheet === 'cast'}); break;
    case 'tab': switchMode(value); break;
    case 'moreHits': {
      const count = $('#search-results').childElementCount;
      updateSceneSearch(count + searchPageSize);
      $('#hit-' + count)?.focus();
      break;
    }
    case 'addScene': addScene(); break;
    case 'move': moveScene(s, Number(value)); break;
    case 'deleteScene': deleteScene(s); break;
    case 'addPerson': addPerson(); break;
    case 'deletePerson': deletePerson(); break;
    case 'removeRelation':
      p.relations.splice(Number(value), 1);
      save();
      rememberView();
      render({focus: false});
      $('#add-relation').focus({preventScroll: true});
      break;
    case 'version':
      saveVersion(s);
      save();
      rememberView();
      render();
      break;
    case 'compare':
      $('.version-columns').dataset.showVersion = value;
      for (const control of page.querySelectorAll('[data-action="compare"]')) {
        control.setAttribute('aria-pressed', String(control === button));
      }
      break;
    case 'restore': restoreVersion(s); break;
    case 'export': exportProject(value); break;
  }
});

dialog.addEventListener('cancel', event => {
  event.preventDefault();
  closeSheet({refresh: dialog.dataset.sheet === 'cast'});
});

let sheetDrag;
$('#sheet-handle').addEventListener('pointerdown', event => {
  if (event.pointerType !== 'touch' || !event.isPrimary) return;
  sheetDrag = {id: event.pointerId, y: event.clientY};
  event.currentTarget.setPointerCapture(event.pointerId);
});
$('#sheet-handle').addEventListener('pointerup', event => {
  if (sheetDrag?.id === event.pointerId && event.clientY - sheetDrag.y > 44) {
    closeSheet({refresh: dialog.dataset.sheet === 'cast'});
  }
  sheetDrag = null;
});
$('#sheet-handle').addEventListener('pointercancel', () => { sheetDrag = null; });

document.addEventListener('submit', event => {
  if (event.target.id === 'newProject') {
    event.preventDefault();
    const input = $('#newTitle'), title = input.value.trim();
    if (!title) {
      input.value = '';
      input.reportValidity();
      return;
    }
    const q = project(title);
    projects.push(q);
    go(home(q.id), {area: 'Heute', child: false});
    save();
  }
  if (event.target.id === 'relation-form') {
    event.preventDefault();
    const s = currentScene();
    const target = p.scenes.find(sc => sc.id === $('#relation-target').value);
    const [type, reverse] = $('#relation-direction').value.split(':');
    if (!target || target === s || !Object.hasOwn(relationTypes, type)) return;
    const [from, to] = reverse === '1' ? [target.id, s.id] : [s.id, target.id];
    if (p.relations.some(r => r.from === from && r.to === to && r.type === type)) {
      $('#relation-error').textContent = 'Dieser Bezug besteht bereits.';
      return;
    }
    p.relations.push({from, to, type, note: $('#relation-note').value.trim()});
    save();
    closeSheet({refresh: true});
  }
});

function editField(element) {
  const {field} = element.dataset;
  const owner = entry.route.view === 'Figur'
    ? p.people.find(c => c.id === entry.route.personId)
    : currentScene() ?? p;
  const matchTab = entry.match?.tab;
  if ((matchTab === 'Text' && field === 'text') || (matchTab === 'Plan' && field === 'title')) {
    delete entry.match;
    const state = appState();
    if (state?.id === entry.id) history.replaceState({...state, match: undefined}, '');
  }
  owner[field] = element.value;
  if (field === 'name' || (field === 'title' && owner !== p)) {
    $('h1').textContent = owner.name || owner.title || (field === 'name' ? 'Neue Figur' : 'Ohne Titel');
    updateHeaderTitle();
  }
  if (field === 'title' && owner === p) {
    $('.eyebrow').textContent = p.title;
    renderHeader();
  }
  if (field === 'text') {
    p.last = owner.id;
    rememberEditor();
  }
  save();
}

document.addEventListener('input', event => {
  if (event.target.id === 'scene-search') updateSceneSearch();
  if (event.target.matches('input[data-field], textarea[data-field]')) editField(event.target);
});

page.addEventListener('focusin', event => {
  if (event.target.id === 'prose') setWriting(true);
});
page.addEventListener('scroll', updateHeaderTitle, {passive: true});
page.addEventListener('focusout', event => {
  if (event.target.id === 'prose') rememberEditor();
});
window.addEventListener('pagehide', rememberEditor);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') rememberEditor();
});

document.addEventListener('change', async event => {
  const el = event.target;
  if (el.matches('select[data-type-setting]')) {
    const setting = el.dataset.typeSetting;
    typeSettings[setting] = el.value;
    document.documentElement.style.setProperty('--type-' + setting, el.value);
    writePreference(key + ':type:' + setting, el.value);
    restoreEditor();
  }
  if (el.matches('select[data-field]')) editField(el);
  if (el.hasAttribute('data-cast')) {
    const s = currentScene(), id = el.dataset.cast;
    s.cast = el.checked ? [...new Set([...s.cast, id])] : s.cast.filter(v => v !== id);
    save();
  }
  if (el.id !== 'restoreFile' || !el.files[0]) return;
  const message = $('#import-error');
  message.textContent = '';
  el.disabled = true;
  try {
    const q = unpack(await el.files[0].text());
    if (!el.isConnected) return;
    projects.push(q);
    go(home(q.id), {area: 'Heute', child: false});
    save();
  } catch {
    message.textContent = 'Diese Datei ist keine gültige Projektsicherung der Schreibwerkstatt.';
    el.value = '';
  } finally {
    el.disabled = false;
  }
});

function setOffline(message) {
  offline = message;
  if ($('#offline')) $('#offline').textContent = message;
}

async function prepareOffline() {
  const unavailable = 'Offline-Modus nicht verfügbar';
  if (!('serviceWorker' in navigator)) {
    setOffline(unavailable);
    return;
  }
  try {
    const registration = await navigator.serviceWorker.register('./sw.js', {updateViaCache: 'none'});
    if (registration.active) {
      setOffline('Offline bereit');
      return;
    }
    const worker = registration.installing || registration.waiting;
    if (!worker) {
      setOffline(unavailable);
      return;
    }
    function updateOfflineStatus() {
      if (worker.state === 'activated') setOffline('Offline bereit');
      if (worker.state === 'redundant') setOffline(unavailable);
    }
    worker.addEventListener('statechange', updateOfflineStatus);
    updateOfflineStatus();
  } catch {
    setOffline(unavailable);
  }
}

fitVisibleViewport();
enableEdgeSwipe();
try {
  if (!window.isSecureContext) throw Error('Unsicherer Kontext');
  db = await import('./storage.js');
  projects = await db.loadProjects(example);
  history.scrollRestoration = 'manual';
  const requested = readRoute(location.hash);
  const saved = appState();
  const notice = requested && !valid(requested) ? 'Das verlinkte Projekt oder Ziel ist hier nicht verfügbar.' : '';
  $('#brand').hidden = true;
  $('#save').hidden = false;
  document.body.classList.add('ready');
  if (saved && valid(saved.route) && href(saved.route) === location.hash) {
    const {sheet, ...next} = saved;
    show(next, {focus: false});
    if (sheet) showSheet(sheet);
  } else {
    commit(entryForUrl(), true, {focus: false, notice});
  }
  prepareOffline();
} catch (error) {
  console.error(error);
  page.textContent = window.isSecureContext
    ? 'Die Werkstatt konnte den lokalen Speicher nicht öffnen. Erlaube Website-Daten im Browser und lade die Seite neu.'
    : 'Öffne die Schreibwerkstatt über HTTPS oder lokal über http://localhost.';
}
