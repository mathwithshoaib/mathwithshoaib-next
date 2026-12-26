// GET ?roll=30110131 -> everything staff need beside a concern: the
// student's actual marks in every category (ignoring student-facing
// visibility switches) and all of their concerns.
import { cookies } from 'next/headers';
import { sbSelect } from '../../../../../lib/supabaseAdmin';
import { COURSE_CODE } from '../../../../../lib/scheduleConfig';
import { normalizeId } from '../../../../../lib/examResultsAuth';
import { readPortalAdmin, getStudentMarks } from '../../../../../lib/portalAuth';

export async function GET(req) {
  const admin = await readPortalAdmin(await cookies());
  if (!admin) return Response.json({ error: 'Not signed in.' }, { status: 401 });
  try {
    const roll = normalizeId(new URL(req.url).searchParams.get('roll'));
    if (!roll) return Response.json({ error: 'Missing ID.' }, { status: 400 });
    const [data, reqs] = await Promise.all([
      getStudentMarks(roll),
      sbSelect('marks_requests', `course_code=eq.${COURSE_CODE}&roll_number=eq.${encodeURIComponent(roll)}&select=id,category,status`),
    ]);
    return Response.json({ roll, ...data, requests: reqs || [] });
  } catch (err) {
    console.error('portal admin student error:', err);
    return Response.json({ error: 'Server error.' }, { status: 500 });
  }
}
