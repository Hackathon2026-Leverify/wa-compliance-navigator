// The shared calculations, looked up by business id for the screens.
import { assumedFor, computeFor, profileFor } from '@shared/view';
import { biz } from './store';
export { ACTIVE } from '@shared/view';
export type { Obligation, Task } from '@shared/view';
export const profileOf = (id: string) => profileFor(biz(id)!);
export const assumed = (id: string) => assumedFor(biz(id)!);
export const compute = (id: string) => computeFor(biz(id)!);
