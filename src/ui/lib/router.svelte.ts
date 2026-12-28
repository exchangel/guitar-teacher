export const SCREENS = [
  'today',
  'warmup',
  'rhythm',
  'songs',
  'improvise',
  'ear',
  'theory',
  'progress',
  'audio',
  'settings',
  'more',
] as const;
export type Screen = (typeof SCREENS)[number];

export const route = $state<{ screen: Screen; param: string }>({ screen: 'today', param: '' });

function parse(): void {
  const [screen = '', ...rest] = location.hash.replace(/^#\/?/, '').split('/');
  route.screen = (SCREENS as readonly string[]).includes(screen) ? (screen as Screen) : 'today';
  route.param = decodeURIComponent(rest.join('/'));
}

parse();
window.addEventListener('hashchange', parse);

export function go(path: string): void {
  location.hash = `#/${path}`;
}
