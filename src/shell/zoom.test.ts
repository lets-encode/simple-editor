import { expect, it } from 'vitest';
import { USUAL_ZOOM, ZOOM_LEVELS, zoomBy } from './zoom';

it('goes from level to level and stops at both ends', () => {
  expect(zoomBy(USUAL_ZOOM, 1)).toBe(50);
  expect(zoomBy(USUAL_ZOOM, -1)).toBe(40);
  expect(zoomBy(ZOOM_LEVELS[0], -1)).toBeNull();
  expect(zoomBy(120, 1)).toBeNull();
});
