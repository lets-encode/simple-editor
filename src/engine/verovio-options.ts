import type { VerovioOptions } from 'verovio';
import type { LayoutOptions } from './types';

/** Verovio measures pages before scaling them. */
const MIN_PAGE = 100;

/**
 * `breaks`: 'auto' lets Verovio end systems and pages where they are full; 'encoded' takes the
 * breaks written in the music.
 */
export function verovioOptions({ width, height, scale }: LayoutOptions, breaks: 'auto' | 'encoded'): VerovioOptions {
  const unscaled = (pixels: number) => Math.max(Math.round((pixels * 100) / scale), MIN_PAGE);
  return {
    scale,
    pageWidth: unscaled(width),
    pageHeight: unscaled(height),
    pageMarginTop: 40,
    pageMarginBottom: 40,
    pageMarginLeft: 30,
    pageMarginRight: 30,
    // A page that is drawn may be taller than the stage, so that nothing on it is cut off.
    adjustPageHeight: breaks === 'encoded',
    breaks,
    // Every movement. By default Verovio draws only the first.
    mdivAll: true,
    header: 'none',
    footer: 'none',
  };
}
