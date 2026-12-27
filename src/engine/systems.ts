import type { PageSystems } from './types';

/** Reads from a page's SVG which measures it shows, by system. */
export function systemsIn(svg: string): PageSystems {
  const systems: PageSystems = [];
  for (const [tag, kind] of svg.matchAll(/<g\b[^>]*\bclass="(system|measure)\b[^>]*>/g)) {
    if (kind === 'system') systems.push([]);
    else systems.at(-1)?.push(/\bid="([^"]+)"/.exec(tag)?.[1] ?? '');
  }
  return systems.filter((measures) => measures.length > 0);
}
