// GET ?cats=mid1,mid2&status=pending&q=3011 -> concerns (newest activity
// first) plus per-category counts for the sidebar.
import { cookies } from 'next/headers';
import { sbSelect } from '../../../../../lib/supabaseAdmin';
import { COURSE_CODE } from '../../../../../lib/scheduleConfig';
import { readPortalAdmin, CATEGORIES } from '../../../../../lib/portalAuth';

const STATUSES = ['pending', 'under_review', 'answered', 'resolved', 'rejected'];

export async function GET(req) {
  const admin = await readPortalAdmin(await cookies());
  if (!admin) return Response.json({ error: 'Not signed in.' }, { status: 401 });
  try {
    const sp = new URL(req.url).searchParams;
    const cats = (sp.get('cats') || '').split(',').filter((c) => CATEGORIES.includes(c));
    const status = sp.get('status') || '';
    const q = (sp.get('q') || '').replace(/[^0-9a-zA-Z ]/g, '').trim();

    let query = `course_code=eq.${COURSE_CODE}&select=*&order=updated_at.desc&limit=500`;
    if (cats.length) query += `&category=in.(${cats.join(',')})`;
    if (STATUSES.includes(status)) query += `&status=eq.${status}`;
    if (q) query += /^\d+$/.test(q) ? `&roll_number=like.*${q}*` : `&student_name=ilike.*${encodeURIComponent(q)}*`;

    const [rows, all] = await Promise.all([
      sbSelect('marks_requests', query),
      sbSelect('marks_requests', `course_code=eq.${COURSE_CODE}&select=category,status&limit=5000`),
    ]);
    const counts = {};
    for (const c of CATEGORIES) counts[c] = { total: 0, pending: 0 };
    for (const r of all || []) {
      counts[r.category].total++;
      if (r.status === 'pending') counts[r.category].pending++;
    }
    return Response.json({ requests: rows || [], counts });
  } catch (err) {
    console.error('portal admin requests error:', err);
    return Response.json({ error: 'Server error.' }, { status: 500 });
  }
}
