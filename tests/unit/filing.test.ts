import { expect, test } from 'vitest'; import { REQUIREMENTS } from '../../shared/repository'; import { FILING } from '../../shared/knowledge/filing';
test('every return with a due date has long steps in plain words', () => {
  const dated = REQUIREMENTS.filter((r) => r.versions[0].deadlines.length).map((r) => r.code); expect(dated.filter((c) => !FILING[c])).toEqual([]);
  for (const [code, g] of Object.entries(FILING)) { expect(REQUIREMENTS.some((r) => r.code === code), code).toBe(true); expect(g.steps.length, code).toBeGreaterThanOrEqual(7); expect(g.steps.length, code).toBeLessThanOrEqual(14); expect(new Set(g.steps.map((s) => s.do)).size, code).toBe(g.steps.length);
    for (const s of g.steps) { expect(s.do.length, `${code}: ${s.do}`).toBeLessThan(70); expect(s.how.length, `${code}: ${s.do}`).toBeLessThan(320); } }
});
test('the examples in the steps add up', () => {
  const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1);
  near(50000 * .21, 10500); near(40000 * .9235 * .153, 5652); near(60000 * .9235 * .153, 8478); near(120000 * .21, 25200); near(25200 / 4, 6300); near(30000 * .124, 3720); near(30000 * .029, 870); near(1240 + 290 + 900, 2430); near(21000 * .006, 126); near(105000 * .006, 630); near(500 * .8, 400); near(15000 * .124, 1860); near(15000 * .029, 435);
});
