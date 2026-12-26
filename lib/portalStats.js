// lib/portalStats.js
//
// Server-side only. Live course statistics for the staff page, computed from
// the marks tables on every request — so they always reflect the latest
// corrections. Rules (these reproduce the instructors' own spreadsheet):
//   • the class is the Final-exam roster (the enrolled students);
//   • a student who is absent for an exam (no row, or total 0) is left out of
//     that exam's statistics;
//   • Webwork counts everyone on the roster (a missing row = 0);
//   • "Overall" = (Mid-1 + Mid-2 + Final + Webwork) / 190, only for students
//     who sat all three exams;
//   • spread is the population standard deviation; "middle half" is the
//     inclusive 25th–75th percentile range.

import { sbSelect } from './supabaseAdmin';
import { COURSE_CODE } from './scheduleConfig';
import { classifyExam } from './portalAuth';

export const SECTION_NAMES = { 3: 'Imran Anwar', 4: 'Omar Malik', 5: 'Adnan Khan' };
const MAX = { mid1: 50, mid2: 50, final: 80, webwork: 10 };
const OVERALL_MAX = 190;
const BANDS = [['90 and above', 90, 101], ['80–90', 80, 90], ['70–80', 70, 80], ['60–70', 60, 70], ['50–60', 50, 60], ['40–50', 40, 50], ['Below 40', -1, 40]];

// tiny epsilon so values like 90.95 round half-up instead of to 90.9 (float noise)
const r2 = (x) => Math.round((x + 1e-9) * 100) / 100;
const r1 = (x) => Math.round((x + 1e-9) * 10) / 10;

function quantile(sorted, p) {
  if (!sorted.length) return null;
  const pos = (sorted.length - 1) * p;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function describe(values, round = r2) {
  const v = values.filter((x) => Number.isFinite(x));
  if (!v.length) return { n: 0, mean: null, median: null, sd: null, max: null, min: null, q1: null, q3: null };
  const s = [...v].sort((a, b) => a - b);
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  const sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length);
  return { n: v.length, mean: round(mean), median: round(quantile(s, 0.5)), sd: round(sd), max: round(s[s.length - 1]), min: round(s[0]), q1: round(quantile(s, 0.25)), q3: round(quantile(s, 0.75)) };
}

async function fetchAll(table, query, orderCol = 'id') {
  const out = [];
  for (let off = 0; ; off += 1000) {
    const page = await sbSelect(table, `${query}&order=${orderCol}&limit=1000&offset=${off}`);
    out.push(...(page || []));
    if (!page || page.length < 1000) return out;
  }
}

const num = (x) => (x === null || x === undefined || x === '' ? null : Number(x));

export async function computeCourseStats() {
  const [examRows, wwRows, reqRows, activityRows] = await Promise.all([
    fetchAll('exam_results', `course_code=eq.${COURSE_CODE}&select=id,exam,roll_number,section,total`),
    fetchAll('webwork_scores', `course_code=eq.${COURSE_CODE}&select=id,roll_number,total_out_of_10`),
    fetchAll('marks_requests', `course_code=eq.${COURSE_CODE}&select=id,roll_number,category,status`),
    fetchAll('portal_student_activity', `course_code=eq.${COURSE_CODE}&select=roll_number`, 'roll_number').catch(() => []),
  ]);

  const byCat = { mid1: new Map(), mid2: new Map(), final: new Map() };
  for (const r of examRows) {
    const c = classifyExam(r.exam);
    if (c) byCat[c].set(r.roll_number, r);
  }
  const roster = [...byCat.final.keys()];
  const ww = new Map(wwRows.map((r) => [r.roll_number, Number(r.total_out_of_10)]));

  const present = (c, roll) => { const t = num(byCat[c].get(roll)?.total); return t && t > 0 ? t : null; };
  const sectionOf = (roll) => String(byCat.final.get(roll)?.section || '').trim();

  const series = {
    mid1: roster.map((k) => present('mid1', k)).filter((x) => x !== null),
    mid2: roster.map((k) => present('mid2', k)).filter((x) => x !== null),
    webwork: roster.map((k) => ww.get(k) ?? 0),
    final: roster.map((k) => present('final', k)).filter((x) => x !== null),
  };
  const labels = { mid1: 'Mid-1', mid2: 'Mid-2', webwork: 'Webwork', final: 'Final' };
  const modules = ['mid1', 'mid2', 'webwork', 'final'].map((k) => ({ key: k, label: labels[k], outOf: MAX[k], ...describe(series[k]) }));

  // overall %, only for students who sat all three exams
  const overall = [];
  for (const k of roster) {
    const a = present('mid1', k), b = present('mid2', k), c = present('final', k);
    if (a && b && c) overall.push({ roll: k, section: sectionOf(k), pct: ((a + b + c + (ww.get(k) ?? 0)) / OVERALL_MAX) * 100 });
  }
  const pcts = overall.map((o) => o.pct);
  const bands = BANDS.map(([label, lo, hi]) => {
    const count = pcts.filter((p) => p >= lo && p < hi).length;
    return { label, count, share: pcts.length ? r1((count / pcts.length) * 100) : 0 };
  });

  const secKeys = [...new Set(roster.map(sectionOf).filter(Boolean))].sort();
  const sections = secKeys.map((s) => {
    const rolls = roster.filter((k) => sectionOf(k) === s);
    const mine = overall.filter((o) => o.section === s).map((o) => o.pct);
    const mean = (arr) => (arr.length ? r2(arr.reduce((x, y) => x + y, 0) / arr.length) : null);
    return {
      section: s, name: SECTION_NAMES[s] || '', enrolled: rolls.length,
      overall: describe(mine, r1),
      means: {
        mid1: mean(rolls.map((k) => present('mid1', k)).filter((x) => x !== null)),
        mid2: mean(rolls.map((k) => present('mid2', k)).filter((x) => x !== null)),
        webwork: mean(rolls.map((k) => ww.get(k) ?? 0)),
        final: mean(rolls.map((k) => present('final', k)).filter((x) => x !== null)),
      },
    };
  });

  const byCategory = {};
  let open = 0;
  for (const r of reqRows) {
    byCategory[r.category] = (byCategory[r.category] || 0) + 1;
    if (r.status === 'pending' || r.status === 'under_review') open++;
  }

  return {
    enrolled: roster.length,
    modules,
    overall: { ...describe(pcts, r1), outOf: OVERALL_MAX },
    bands,
    sections,
    concerns: { total: reqRows.length, students: new Set(reqRows.map((r) => r.roll_number)).size, open, byCategory },
    usage: { uniqueStudents: activityRows.length },
  };
}
