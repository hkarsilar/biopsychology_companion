import { PLACES } from '../detective/model';
import { caseFiles } from './cases';
import { lessonLinks } from './lessons';
import { url } from './url';

/** Addresses that the detective and the tool "Where is the lesion?" need: atlas, lessons, and real people with damage at the same place */
export async function detectiveLinks() {
  const all = await lessonLinks();
  const lessons = Object.fromEntries(
    [...new Set(PLACES.map((p) => p.lesson))].map((n) => {
      const l = all.find((x) => x.n === n && x.ready);
      if (!l) throw new Error(`src/detective/model.ts: there is no lesson ${n}`);
      return [n, [l.href, l.title] as [string, string]];
    }),
  );
  const cases: Record<string, [string, string][]> = {};
  for (const f of await caseFiles()) if (!f.data.invented) for (const p of f.data.where.parts) (cases[p] ??= []).push([f.href, f.data.name]);
  return { atlas: url('/atlas/'), lessons, cases };
}
