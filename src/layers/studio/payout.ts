import { STUDIO as C } from '../../config/studio.ts';
import type { StudioSlice } from './model.ts';

/** Lessons for ending the run now. */
export function payout(s: StudioSlice): number {
  return s.stage === 1 ? 0 : C.lessons.flat + Math.floor(Math.sqrt(Math.max(0, s.revenue) / C.lessons.div[s.stage]));
}
