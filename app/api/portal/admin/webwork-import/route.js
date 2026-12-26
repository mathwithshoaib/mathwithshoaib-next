// POST { csv } -> loads/refreshes Webwork totals. CSV needs an ID column and
// an "Out of 10" column (Name and Section optional); any other numeric
// columns are stored per-assignment for staff reference. Re-uploading
// overwrites rows with the same ID.
import { cookies } from 'next/headers';
import { sbUpsert } from '../../../../../lib/supabaseAdmin';
import { COURSE_CODE } from '../../../../../lib/scheduleConfig';
import { normalizeId } from '../../../../../lib/examResultsAuth';
import { readPortalAdmin, logAudit } from '../../../../../lib/portalAuth';

function parseCsv(text) {
  const rows = []; let row = []; let field = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ''));
}

export async function POST(req) {
  const admin = await readPortalAdmin(await cookies());
  if (!admin) return Response.json({ error: 'Not signed in.' }, { status: 401 });
  try {
    const { csv } = await req.json();
    if (typeof csv !== 'string' || !csv.trim()) return Response.json({ error: 'No file content received.' }, { status: 400 });
    const rows = parseCsv(csv);
    if (rows.length < 2) return Response.json({ error: 'That file has no data rows.' }, { status: 400 });
    const headers = rows[0].map((h) => h.trim());
    const low = headers.map((h) => h.toLowerCase());
    const idIdx = low.findIndex((h) => ['login id', 'id', 'roll number', 'campus id', 'student id'].includes(h));
    const outIdx = low.findIndex((h) => h === 'out of 10' || h === 'result' || h.includes('out of 10'));
    const nameIdx = low.findIndex((h) => h === 'name' || h === 'student name' || h === 'last name');
    const secIdx = low.findIndex((h) => h === 'section');
    if (idIdx === -1 || outIdx === -1) return Response.json({ error: 'Need an ID column and an "Out of 10" column.' }, { status: 400 });

    const byRoll = new Map();
    let skipped = 0;
    for (const r of rows.slice(1)) {
      const roll = normalizeId(r[idIdx]);
      const total = parseFloat((r[outIdx] || '').trim());
      if (!roll || !Number.isFinite(total) || total < 0 || total > 10) { skipped++; continue; }
      const assignments = {};
      headers.forEach((h, i) => {
        if ([idIdx, outIdx, nameIdx, secIdx].includes(i) || !h) return;
        const v = (r[i] || '').trim();
        if (v !== '' && /^-?\d+(\.\d+)?$/.test(v)) assignments[h] = +v;
      });
      byRoll.set(roll, {
        course_code: COURSE_CODE, roll_number: roll,
        student_name: (nameIdx >= 0 ? (r[nameIdx] || '').trim() : '') || roll,
        section: secIdx >= 0 ? (r[secIdx] || '').trim() || null : null,
        total_out_of_10: total, assignments, updated_at: new Date().toISOString(),
      });
    }
    const payload = [...byRoll.values()];
    if (!payload.length) return Response.json({ error: 'No valid rows found.' }, { status: 400 });
    for (let i = 0; i < payload.length; i += 200) {
      await sbUpsert('webwork_scores', payload.slice(i, i + 200), 'course_code,roll_number');
    }
    logAudit(admin.username, 'import', 'webwork', { rows: payload.length, skipped });
    return Response.json({ ok: true, imported: payload.length, skipped });
  } catch (err) {
    console.error('portal webwork import error:', err);
    return Response.json({ error: 'Server error.' }, { status: 500 });
  }
}
