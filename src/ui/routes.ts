// Hash routes, so that the app works in any folder and as a single file.
export type Route =
  | { name: 'path' }
  | { name: 'settings' }
  | { name: 'lesson' | 'practice' | 'done'; lessonId: string };

export function parseRoute(hash: string): Route {
  const [area, rawId, step, ...rest] = hash.replace(/^#?\/?/, '').split('/');
  if (area === 'settings' && rawId === undefined) return { name: 'settings' };
  if (area !== 'lesson' || !rawId || rest.length > 0) return { name: 'path' };
  let lessonId: string;
  try {
    lessonId = decodeURIComponent(rawId);
  } catch {
    return { name: 'path' };
  }
  if (step === undefined) return { name: 'lesson', lessonId };
  if (step === 'practice' || step === 'done') return { name: step, lessonId };
  return { name: 'path' };
}

export function routeHash(route: Route): string {
  switch (route.name) {
    case 'path':
      return '#/';
    case 'settings':
      return '#/settings';
    case 'lesson':
      return `#/lesson/${encodeURIComponent(route.lessonId)}`;
    default:
      return `#/lesson/${encodeURIComponent(route.lessonId)}/${route.name}`;
  }
}
