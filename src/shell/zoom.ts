/** Verovio's scale, in percent. */
export const ZOOM_LEVELS = [25, 30, 35, 40, 45, 50, 60, 70, 80, 100, 120] as const;
export const USUAL_ZOOM = 45;

/** The next larger level (`by` 1) or smaller one (-1), or null at either end. */
export function zoomBy(scale: number, by: 1 | -1): number | null {
  const level = ZOOM_LEVELS.findIndex((each) => each === scale);
  return ZOOM_LEVELS[level + by] ?? null;
}
