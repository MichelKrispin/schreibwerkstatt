import {relationTypes, sceneStatuses} from './sample.js';
import {home, href, sceneRoute, sceneTabs} from './routes.js';

export const esc = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));
export const titleOf = scene => scene.title || 'Ohne Titel';
export const nameOf = person => person.name || 'Neue Figur';
const personRoute = (p, c) => ({...home(p.id, 'Figur'), personId: c.id});

export function button(label, action, {value = '', cls = '', attrs = ''} = {}) {
  return '<button type="button" class="' + cls + '" data-action="' + action + '" data-value="' + esc(value) + '" ' + attrs + '>' + esc(label) + '</button>';
}

export function link(label, route, {description = '', cls = 'item', attrs = ''} = {}) {
  const content = cls === 'item'
    ? '<span><strong>' + esc(label) + '</strong>' + (description ? '<small>' + esc(description) + '</small>' : '') + '</span><i aria-hidden="true">›</i>'
    : esc(label);
  return '<a class="' + cls + '" data-route href="' + esc(href(route)) + '" ' + attrs + '>' + content + '</a>';
}

function actionRow(label, description, action, value) {
  return '<button type="button" class="item" data-action="' + action + '" data-value="' + esc(value) +
    '"><span><strong>' + esc(label) + '</strong><small>' + esc(description) + '</small></span><i aria-hidden="true">›</i></button>';
}

const backupStatus = '<p class="help" data-backup-status role="status"></p>';

export const typeOptions = {
  size: [['1rem', 'Klein'], ['1.1875rem', 'Mittel'], ['1.375rem', 'Groß'], ['1.625rem', 'Sehr groß']],
  spacing: [['1.35', 'Eng'], ['1.65', 'Normal'], ['1.95', 'Weit']],
};

function typeSelect(setting, label) {
  return '<label for="type-' + setting + '">' + label + '</label><select id="type-' + setting +
    '" data-type-setting="' + setting + '">' + typeOptions[setting].map(([value, name]) =>
      '<option value="' + value + '">' + name + '</option>').join('') + '</select>';
}

function field(name, label, value, {id = name, rows = 3, cls = ''} = {}) {
  const attrs = ' id="' + id + '" class="' + cls + '" data-field="' + name + '"';
  return '<label for="' + id + '"' + (id === 'prose' ? ' class="sr-only"' : '') + '>' + label + '</label>' +
    // The HTML parser strips the first line break after a textarea opening tag.
    (rows ? '<textarea rows="' + rows + '"' + attrs + '>\n' + esc(value) + '</textarea>' : '<input' + attrs + ' value="' + esc(value) + '">');
}

function heading(title, meta = '', cls = '') {
  return (meta ? '<p class="eyebrow">' + esc(meta) + '</p>' : '') +
    '<h1 class="' + cls + '" tabindex="-1">' + esc(title || 'Ohne Titel') + '</h1>';
}

function summaryText(label, text) {
  return text ? '<dt>' + label + '</dt><dd>' + esc(text) + '</dd>' : '';
}

function dateOf(version) {
  return new Date(version.date).toLocaleString('de-DE', {dateStyle: 'medium', timeStyle: 'medium'});
}

function castRows(p, s) {
  return p.people.filter(c => s.cast.includes(c.id)).map(c => link(nameOf(c), personRoute(p, c), {
    description: c.bio,
  })).join('');
}

function relationRows(p, s, editable = false) {
  return p.relations.map((r, i) => {
    if (r.from !== s.id && r.to !== s.id) return '';
    const incoming = r.to === s.id;
    const target = p.scenes.find(sc => sc.id === (incoming ? r.from : r.to));
    const label = relationTypes[r.type][Number(incoming)];
    const row = link(titleOf(target), sceneRoute(p.id, target.id, 'Plan'), {
      description: label + (r.note ? ' · ' + r.note : ''),
    });
    if (!editable) return row;
    return '<div class="relation-row">' + row + button('Entfernen', 'removeRelation', {
      value: i,
      cls: 'quiet',
      attrs: 'aria-label="' + esc('Bezug zu ' + titleOf(target) + ' entfernen') + '"',
    }) + '</div>';
  }).join('');
}

function tabs(tab) {
  return '<div class="tabs" role="group" aria-label="Szenenansicht">' + sceneTabs.map(t =>
    button(t, 'tab', {value: t, attrs: 'aria-pressed="' + (t === tab) + '"'})).join('') + '</div>';
}

function renderScene(p, s, tab) {
  const title = titleOf(s);
  if (tab === 'Text') {
    return heading(title, '', 'sr-only') + tabs(tab) +
      field('text', 'Manuskript', s.text, {id: 'prose', cls: 'manuscript'});
  }
  const header = heading(title, s.part) + tabs(tab);
  if (tab === 'Plan') {
    const position = p.scenes.indexOf(s);
    return header +
      field('title', 'Szenentitel', s.title, {rows: 0}) +
      field('part', 'Abschnitt', s.part, {rows: 0}) +
      field('summary', 'Was geschieht?', s.summary) +
      field('purpose', 'Was verändert sich?', s.purpose) +
      field('question', 'Offene Frage', s.question) +
      '<label for="state">Arbeitsstand</label><select id="state" data-field="status">' +
      sceneStatuses.map(v => '<option ' + (s.status === v ? 'selected' : '') + '>' + v + '</option>').join('') + '</select>' +
      '<h2>Figuren der Szene</h2>' + (castRows(p, s) || '<p class="help">Noch keine Figuren zugeordnet.</p>') +
      button('Figuren zuordnen', 'sheet', {value: 'cast', attrs: 'id="assign-cast" aria-haspopup="dialog"'}) +
      '<h2>Bezüge</h2>' + (relationRows(p, s, true) || '<p class="help">Noch keine Szenen verknüpft.</p>') +
      button('Szene verknüpfen', 'sheet', {
        value: 'relation', attrs: 'id="add-relation" aria-haspopup="dialog"' + (p.scenes.length < 2 ? ' disabled' : ''),
      }) + (p.scenes.length < 2 ? '<p class="help">Lege dafür zuerst eine zweite Szene an.</p>' : '') +
      '<h2>Reihenfolge</h2><p id="scene-position" role="status">Szene ' + (position + 1) + ' von ' + p.scenes.length + '</p>' +
      '<div class="row">' +
      button('Eine Szene früher', 'move', {value: -1, attrs: position === 0 ? 'disabled' : ''}) +
      button('Eine Szene später', 'move', {value: 1, attrs: position === p.scenes.length - 1 ? 'disabled' : ''}) +
      '</div><p>' + button('Szene löschen', 'deleteScene', {cls: 'danger'}) + '</p>';
  }
  return header + button('Textfassung sichern', 'version', {cls: 'primary', attrs: 'id="save-version"'}) +
    field('question', 'Offene Frage', s.question) + field('next', 'Nächster Schritt', s.next) +
    '<h2>Frühere Fassungen</h2>' + (s.versions.map((v, i) =>
      link(dateOf(v), {...home(p.id, 'Fassung'), sceneId: s.id, version: String(i)},
        {description: 'Mit dem aktuellen Manuskript vergleichen'})).reverse().join('') || '<p class="help">Noch keine Fassung gesichert.</p>');
}

function renderVersion(s, i) {
  const version = s.versions[i];
  return heading('Fassung vergleichen', titleOf(s)) +
    '<div class="comparison-bar"><div class="tabs comparison-tabs" role="group" aria-label="Fassung auswählen">' +
    button('Gesichert', 'compare', {value: 'saved', attrs: 'aria-pressed="true"'}) +
    button('Aktuell', 'compare', {value: 'current', attrs: 'aria-pressed="false"'}) +
    '</div>' + button('Gesicherte Fassung übernehmen', 'restore') + '</div>' +
    '<div class="version-columns" data-show-version="saved"><section data-version="saved"><h2>Gesichert am ' +
    esc(dateOf(version)) + '</h2><p class="version-text">' + esc(version.text || '(Leerer Text)') +
    '</p></section><section data-version="current"><h2>Aktuelles Manuskript</h2><p class="version-text">' +
    esc(s.text || '(Leerer Text)') + '</p></section></div>';
}

function importUI() {
  return '<details id="import"><summary>Projektsicherung importieren</summary>' +
    '<label for="restoreFile">JSON-Datei als eigenes Projekt öffnen</label><input type="file" id="restoreFile" accept=".json,application/json">' +
    '<p id="import-error" class="error" role="alert"></p></details>';
}

export function renderPage(p, route, {projects, saveStates, scene, recent}) {
  switch (route.view) {
    case 'Heute': {
      const hero = recent
        ? '<p class="eyebrow">' + esc(recent.part) + '</p><h2>' + esc(titleOf(recent)) + '</h2>' +
          (recent.next || recent.summary ? '<p>' + esc(recent.next || recent.summary) + '</p>' : '') +
          link('Weiterschreiben', sceneRoute(p.id, recent.id), {cls: 'primary control', attrs: 'data-resume'})
        : '<h2>Noch keine Szene</h2>' + button('Erste Szene anlegen', 'addScene', {cls: 'primary'});
      return heading(p.title) + '<section class="hero">' + hero + '</section>' +
        '<h2>Manuskript</h2><p>' + p.scenes.length + ' Szenen · ' +
        p.scenes.filter(s => s.text.trim()).length + ' mit Text</p>' +
        link('Handlungsgerüst', home(p.id, 'Geschichte'), {description: 'Prämisse, Plot und Szenen'}) +
        link('Idee festhalten', home(p.id, 'Material'), {description: 'Gedanken für später sammeln', attrs: 'data-ideas'});
    }
    case 'Geschichte': {
      let part;
      let list = '';
      for (const s of p.scenes) {
        if (part !== s.part) {
          part = s.part;
          list += '<h2>' + esc(part || 'Ohne Abschnitt') + '</h2>';
        }
        list += link(titleOf(s), sceneRoute(p.id, s.id), {
          description: s.status + (s.summary ? ' · ' + s.summary : ''),
        });
      }
      return heading('Geschichte', p.title) +
        '<label for="scene-search">Szenen durchsuchen</label>' +
        '<input type="search" id="scene-search" placeholder="Titel oder Manuskripttext" autocomplete="off">' +
        '<p id="search-status" class="search-status help" role="status"></p><div id="search-results" hidden></div>' +
        button('Weitere Treffer', 'moreHits', {attrs: 'id="more-hits" hidden'}) +
        '<div id="scene-overview"><details id="plot-fields"><summary>Grundidee und Plot bearbeiten</summary>' +
        field('title', 'Projekttitel', p.title, {rows: 0}) + field('premise', 'Prämisse', p.premise) +
        field('theme', 'Thema oder zentrale Frage', p.theme) + field('plot', 'Plot und Wendepunkte', p.plot) + '</details>' + list + '</div>' +
        '<p>' + button('+ Szene anlegen', 'addScene', {cls: 'primary'}) + '</p>';
    }
    case 'Szene': return renderScene(p, scene, route.tab);
    case 'Fassung': return renderVersion(scene, Number(route.version));
    case 'Material':
      return heading('Figuren und Ideen', p.title) +
        p.people.map(c => link(nameOf(c), personRoute(p, c), {description: c.bio})).join('') +
        '<p>' + button('+ Figur anlegen', 'addPerson', {attrs: 'id="add-person"'}) + '</p>' + field('ideas', 'Ideenspeicher', p.ideas);
    case 'Figur': {
      const c = p.people.find(person => person.id === route.personId);
      const appearances = p.scenes.filter(s => s.cast.includes(c.id));
      return heading(nameOf(c), 'Figur') +
        field('name', 'Name', c.name, {rows: 0}) + field('bio', 'Motiv und Hintergrund', c.bio) +
        '<h2>Auftritte</h2>' + (appearances.map(s => link(titleOf(s), sceneRoute(p.id, s.id, 'Plan'), {
          description: [s.part, s.summary].filter(Boolean).join(' · '),
        })).join('') || '<p class="help">Dieser Figur sind noch keine Szenen zugeordnet.</p>') +
        '<p>' + button('Figur löschen', 'deletePerson', {cls: 'danger'}) + '</p>';
    }
    case 'Regal':
      return heading('Bücherregal') + projects.map(q =>
        link(q.title, home(q.id), {
          description: q.scenes.length + ' Szenen' + (q === p ? ' · geöffnet' : '') +
            (saveStates.get(q.id)?.error ? ' · Änderungen nicht gespeichert' : ''),
          attrs: 'data-project',
        })).join('') +
        '<form id="newProject"><h2>Neues Projekt</h2><label for="newTitle">Arbeitstitel</label>' +
        '<input id="newTitle" required maxlength="200"><p><button class="primary">Projekt anlegen</button></p></form>' + importUI();
    case 'Export':
      return heading('Export und Sicherung', p.title) +
        actionRow('Gesamtes Projekt', 'Markdown · Plot, Figuren, Szenen, Manuskript und Bezüge', 'export', 'full') +
        (scene ? actionRow('Aktuelle Szene', 'Markdown · ' + titleOf(scene) + ' samt Kontext', 'export', 'scene') +
          actionRow('Nur das Manuskript', 'Markdown · Lesefassung in Szenenreihenfolge', 'export', 'text') : '') +
        actionRow('Projektsicherung', 'JSON · einschließlich aller Textfassungen', 'export', 'backup') + backupStatus + importUI();
  }
}

// Match the original string so offsets also work with umlauts and UTF-16 selections.
export function* sceneMatches(project, query) {
  const pattern = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu');
  for (const scene of project.scenes) {
    for (const field of ['title', 'text']) {
      // Text controls normalize imported line endings before exposing selection offsets.
      const source = field === 'text' ? scene.text.replace(/\r\n?/g, '\n') : scene.title.replace(/[\r\n]/g, '');
      for (const match of source.matchAll(pattern)) {
        const start = match.index, end = start + match[0].length;
        const left = Math.max(0, start - 32), right = Math.min(source.length, end + 48);
        yield {scene, field, start, end, text: match[0], snippet: (left ? '…' : '') + source.slice(left, right) +
          (right < source.length ? '…' : '')};
      }
    }
  }
}

export function renderSheet(name, p, s, offline) {
  switch (name) {
    case 'project':
      return ['Projekt', link('Bücherregal', home(p.id, 'Regal')) +
        link('Export und Sicherung', {...home(p.id, 'Export'), sceneId: s?.id}) +
        actionRow('Projektsicherung herunterladen', 'JSON · einschließlich aller Textfassungen', 'export', 'backup') + backupStatus +
        '<p class="help" id="offline">' + esc(offline) + '</p>'];
    case 'appearance':
      return ['Texteinstellungen', typeSelect('size', 'Schriftgröße') + typeSelect('spacing', 'Zeilenabstand') +
        '<p class="type-preview" aria-label="Textvorschau">' +
        esc(s.text.trim().slice(0, 140) || 'Mit der ersten Zeile beginnt die Geschichte. Wie viel Platz soll zwischen den Zeilen bleiben?') + '</p>'];
    case 'context':
      return ['Szenenkontext',
        '<dl class="context">' + summaryText('Was geschieht?', s.summary) + summaryText('Was verändert sich?', s.purpose) +
        summaryText('Offene Frage', s.question) + '</dl><h3>Figuren</h3>' +
        (castRows(p, s) || '<p class="help">Noch keine Figuren zugeordnet.</p>') +
        '<h3>Bezüge</h3>' + (relationRows(p, s) || '<p class="help">Noch keine Szenen verknüpft.</p>') +
        field('next', 'Nächster Schritt', s.next, {id: 'context-next'})];
    case 'cast':
      return ['Figuren zuordnen', p.people.map(c => '<label class="cast"><input type="checkbox" data-cast="' + esc(c.id) + '" ' +
        (s.cast.includes(c.id) ? 'checked' : '') + '><span>' + esc(nameOf(c)) + '</span></label>').join('') +
        (p.people.length ? '' : '<p class="help">Lege eine Figur an, um sie der Szene zuzuordnen.</p>') +
        button('+ Figur anlegen', 'addPerson', {attrs: 'id="new-cast"'})];
    case 'relation':
      return ['Szene verknüpfen',
        '<form id="relation-form"><label for="relation-direction">Bezug</label><select id="relation-direction">' +
        Object.entries(relationTypes).map(([type, labels]) => labels.map((label, i) =>
          '<option value="' + type + ':' + i + '">' + label + '</option>').join('')).join('') +
        '</select><label for="relation-target">Verknüpfte Szene</label><select id="relation-target">' +
        p.scenes.filter(sc => sc !== s).map(sc => '<option value="' + esc(sc.id) + '">' +
          esc(titleOf(sc) + (sc.part ? ' · ' + sc.part : '')) + '</option>').join('') +
        '</select><label for="relation-note">Notiz zum Bezug</label><input id="relation-note" maxlength="240">' +
        '<p id="relation-error" class="error" role="alert"></p><button class="primary">Verknüpfen</button></form>'];
  }
}
