export const areas = ['Heute', 'Geschichte', 'Material'];
export const sceneTabs = ['Text', 'Plan', 'Überarbeiten'];

export function home(projectId, view = 'Heute') {
  return {projectId, view};
}

export function sceneRoute(projectId, sceneId, tab = 'Text') {
  return {projectId, view: 'Szene', sceneId, tab};
}

export function defaultArea(route) {
  if (route.view === 'Szene' || route.view === 'Fassung') return 'Geschichte';
  if (route.view === 'Figur') return 'Material';
  return areas.includes(route.view) ? route.view : 'Heute';
}

export function href(route) {
  const params = new URLSearchParams({projekt: route.projectId, ansicht: route.view});
  for (const [key, name] of [['sceneId', 'szene'], ['tab', 'modus'], ['personId', 'figur'], ['version', 'fassung']]) {
    if (route[key] !== undefined) params.set(name, route[key]);
  }
  return '#' + params;
}

export function readRoute(hash) {
  const params = new URLSearchParams(hash.slice(1));
  if (!params.has('projekt') || !params.has('ansicht')) return null;
  const route = {projectId: params.get('projekt'), view: params.get('ansicht')};
  for (const [key, name] of [['sceneId', 'szene'], ['tab', 'modus'], ['personId', 'figur'], ['version', 'fassung']]) {
    if (params.has(name)) route[key] = params.get(name);
  }
  return route;
}

export function routeExists(project, route) {
  if (!project || !route) return false;
  if (route.view === 'Szene') {
    return sceneTabs.includes(route.tab) && project.scenes.some(s => s.id === route.sceneId);
  }
  if (route.view === 'Fassung') {
    const scene = project.scenes.find(s => s.id === route.sceneId);
    return /^(0|[1-9]\d*)$/.test(route.version) && Boolean(scene?.versions[Number(route.version)]);
  }
  if (route.view === 'Figur') return project.people.some(c => c.id === route.personId);
  return [...areas, 'Regal', 'Export'].includes(route.view);
}
