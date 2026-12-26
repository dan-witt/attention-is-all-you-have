import { svg } from '../../ui/dom.ts';
import { FAN } from './model.ts';

const box = (x: number, y: number, width: number, height: number, cls = 'shell') => svg('rect', { x, y, width, height, rx: 1.5, class: cls });
const led = (cx: number, cy: number, i: number) => svg('circle', { cx, cy, r: 1.3, class: 'led', style: `animation-delay:${-(i * 0.37) % 1.3}s` });

/** Line drawings of the rigs on a 32 x 32 field. LEDs blink while the rig is on. */
export function rigIcon(kind: number): SVGSVGElement {
  const root = svg('svg', { viewBox: '0 0 32 32', class: 'st-rig', 'aria-hidden': 'true' });
  if (kind === 0) {
    root.append(box(4, 11, 24, 12), svg('circle', { cx: 12, cy: 17, r: 3.6, class: 'line' }), box(19, 14, 5, 2, 'vent'), box(7, 23, 12, 2.5, 'vent'), led(24, 20, 0));
  } else if (kind === 1) {
    root.append(box(9, 4, 14, 24), box(12, 8, 8, 2, 'vent'), box(12, 12, 8, 2, 'vent'), svg('circle', { cx: 16, cy: 21, r: 3, class: 'line' }), led(20, 26, 1));
  } else if (kind === 2) {
    [0, 1, 2].forEach((i) => root.append(box(4, 6 + i * 7.5, 24, 5.5), box(15, 8 + i * 7.5, 10, 1.6, 'vent'), led(7.5, 8.8 + i * 7.5, i), led(11, 8.8 + i * 7.5, i + 2)));
  } else if (kind === FAN) {
    const blades = [0, 90, 180, 270].map((a) => svg('path', { d: 'M16 16C13 10 16 5 21 6C22 10 20 14 16 16Z', transform: `rotate(${a} 16 16)`, class: 'blade' }));
    root.append(svg('circle', { cx: 16, cy: 16, r: 13, class: 'line' }), svg('g', { class: 'spin' }, ...blades));
  } else {
    root.append(box(6, 1.5, 20, 29));
    for (let i = 0; i < 6; i++) root.append(box(9, 4.5 + i * 4.2, 14, 2.6, 'vent'), led(11, 5.8 + i * 4.2, i), led(14, 5.8 + i * 4.2, i * 3 + 1));
  }
  return root;
}
