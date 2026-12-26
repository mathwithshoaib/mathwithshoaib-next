// POST { entries: [{ category, message }, ...] } -> files new concerns and/or
// edits existing ones. One row per student per category (DB unique key); an
// existing row is editable only while `locked` is false (staff haven't replied).
import { cookies } from 'next/headers';
import { sbSelect, sbInsert, sbUpdate } from '../../../../../lib/supabaseAdmin';
import { COURSE_CODE } from '../../../../../lib/scheduleConfig';
import { readPortalStudent, getSettings, getStudentMarks, cleanMessage, CATEGORIES, SHOW_FLAG } from '../../../../../lib/portalAuth';

export async function POST(req) {
  const roll = readPortalStudent(await cookies());
  if (!roll) return Response.json({ error: 'Not signed in.' }, { status: 401 });
  try {
    const { entries } = await req.json();
    if (!Array.isArray(entries) || entries.length === 0 || entries.length > CATEGORIES.length) {
      return Response.json({ error: 'Nothing to submit.' }, { status: 400 });
    }
    const settings = await getSettings();
    if (!settings.requests_open) {
      return Response.json({ error: 'The concerns window is closed.' }, { status: 403 });
    }
    const data = await getStudentMarks(roll);
    const existingRows = await sbSelect('marks_requests', `course_code=eq.${COURSE_CODE}&roll_number=eq.${encodeURIComponent(roll)}&select=id,category,locked`);
    const existing = new Map((existingRows || []).map((r) => [r.category, r]));

    const results = [];
    const seen = new Set();
    for (const e of entries) {
      const category = e?.category;
      const message = cleanMessage(e?.message);
      if (!CATEGORIES.includes(category) || seen.has(category)) { results.push({ category, ok: false, error: 'Invalid category.' }); continue; }
      seen.add(category);
      if ((settings.closed_categories || []).includes(category)) { results.push({ category, ok: false, error: 'This category is closed.' }); continue; }
      if (!message || message.length > 2000) { results.push({ category, ok: false, error: 'Write between 1 and 2000 characters.' }); continue; }
      if (SHOW_FLAG[category] && (!settings[SHOW_FLAG[category]] || !data.marks[category])) {
        results.push({ category, ok: false, error: 'No released marks in this category.' }); continue;
      }
      const row = existing.get(category);
      if (row) {
        if (row.locked) { results.push({ category, ok: false, error: 'Staff have already replied — this entry can no longer be edited.' }); continue; }
        // `locked=eq.false` in the filter closes the race where staff reply between our read and write.
        const updated = await sbUpdate('marks_requests', `id=eq.${row.id}&locked=eq.false`, { message, updated_at: new Date().toISOString() });
        results.push(updated?.length ? { category, ok: true, edited: true } : { category, ok: false, error: 'Staff just replied — refresh to see it.' });
      } else {
        try {
          await sbInsert('marks_requests', { course_code: COURSE_CODE, roll_number: roll, student_name: data.name || null, category, message });
          results.push({ category, ok: true });
        } catch (err) {
          // unique-key race (double click / two tabs)
          results.push({ category, ok: false, error: 'Already submitted — refresh to see it.' });
        }
      }
    }
    return Response.json({ ok: results.every((r) => r.ok), results });
  } catch (err) {
    console.error('portal requests error:', err);
    return Response.json({ error: 'Server error.' }, { status: 500 });
  }
}
