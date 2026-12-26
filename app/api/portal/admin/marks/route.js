// PATCH { roll, category, changes: { q3: "5", total: "33.5" } } -> corrects
// one student's stored marks, writing the old and new value of every changed
// field to the audit log. category: mid1 | mid2 | final | webwork.
import { cookies } from 'next/headers';
import { sbSelect, sbUpdate } from '../../../../../lib/supabaseAdmin';
import { COURSE_CODE } from '../../../../../lib/scheduleConfig';
import { normalizeId } from '../../../../../lib/examResultsAuth';
import { readPortalAdmin, classifyExam, logAudit } from '../../../../../lib/portalAuth';

const EXAM_FIELDS = { mcqs: 'mcqs_marks', q2: 'q2', q3: 'q3', q4: 'q4', q5: 'q5', bonus: 'bonus', bonusTotal: 'bonus_total', total: 'total' };
const isNum = (v) => /^-?\d+(\.\d+)?$/.test(v);

export async function PATCH(req) {
  const admin = await readPortalAdmin(await cookies());
  if (!admin) return Response.json({ error: 'Not signed in.' }, { status: 401 });
  try {
    const { roll: rawRoll, category, changes } = await req.json();
    const roll = normalizeId(rawRoll);
    if (!roll || !changes || typeof changes !== 'object') return Response.json({ error: 'Bad request.' }, { status: 400 });
    const enc = encodeURIComponent(roll);
    const now = new Date().toISOString();

    if (category === 'webwork') {
      const v = String(changes.total ?? '').trim();
      if (!isNum(v) || +v < 0 || +v > 10) return Response.json({ error: 'Webwork total must be a number from 0 to 10.' }, { status: 400 });
      const rows = await sbSelect('webwork_scores', `course_code=eq.${COURSE_CODE}&roll_number=eq.${enc}&select=id,total_out_of_10`);
      if (!rows?.[0]) return Response.json({ error: 'No Webwork row for that student.' }, { status: 404 });
      await sbUpdate('webwork_scores', `id=eq.${rows[0].id}`, { total_out_of_10: +v, updated_at: now });
      logAudit(admin.username, 'mark_correction', `${roll} / webwork`, { field: 'total', old: String(rows[0].total_out_of_10), new: v });
      return Response.json({ ok: true });
    }

    if (!['mid1', 'mid2', 'final'].includes(category)) return Response.json({ error: 'Bad category.' }, { status: 400 });
    const rows = await sbSelect('exam_results', `course_code=eq.${COURSE_CODE}&roll_number=eq.${enc}&select=*`);
    const row = (rows || []).find((r) => classifyExam(r.exam) === category);
    if (!row) return Response.json({ error: 'No marks row for that student in this category.' }, { status: 404 });

    const patch = {};
    const log = [];
    for (const [k, raw] of Object.entries(changes)) {
      const col = EXAM_FIELDS[k];
      if (!col) return Response.json({ error: `Unknown field: ${k}` }, { status: 400 });
      const v = String(raw ?? '').trim();
      if (v !== '' && !isNum(v)) return Response.json({ error: `${k} must be a number (or empty).` }, { status: 400 });
      const next = v === '' ? null : v;
      if ((row[col] ?? null) !== next) { patch[col] = next; log.push({ field: k, old: row[col] ?? null, new: next }); }
    }
    if (!log.length) return Response.json({ ok: true, unchanged: true });
    await sbUpdate('exam_results', `id=eq.${row.id}`, patch);
    for (const l of log) logAudit(admin.username, 'mark_correction', `${roll} / ${category}`, l);
    return Response.json({ ok: true });
  } catch (err) {
    console.error('portal admin marks error:', err);
    return Response.json({ error: 'Server error.' }, { status: 500 });
  }
}
