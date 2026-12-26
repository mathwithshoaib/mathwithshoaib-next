// GET -> the signed-in student's own marks (only categories staff have
// switched on) and their concerns. Everything is keyed off the session
// cookie's ID — there is no way to ask for anyone else's data.
import { cookies } from 'next/headers';
import { sbSelect } from '../../../../../lib/supabaseAdmin';
import { COURSE_CODE } from '../../../../../lib/scheduleConfig';
import { readPortalStudent, getSettings, getStudentMarks, SHOW_FLAG } from '../../../../../lib/portalAuth';

export async function GET() {
  const roll = readPortalStudent(await cookies());
  if (!roll) return Response.json({ error: 'Not signed in.' }, { status: 401 });
  try {
    const [settings, data, reqRows] = await Promise.all([
      getSettings(),
      getStudentMarks(roll),
      sbSelect('marks_requests', `course_code=eq.${COURSE_CODE}&roll_number=eq.${encodeURIComponent(roll)}&select=category,message,status,admin_reply,replied_by,replied_at,locked,created_at,updated_at`),
    ]);
    const visible = {};
    const marks = {};
    for (const cat of Object.keys(SHOW_FLAG)) {
      visible[cat] = !!settings[SHOW_FLAG[cat]];
      if (visible[cat] && data.marks[cat]) marks[cat] = data.marks[cat];
    }
    return Response.json({
      roll, name: data.name, section: data.section,
      requestsOpen: !!settings.requests_open,
      closedCategories: settings.closed_categories || [],
      visible, marks,
      requests: reqRows || [],
    });
  } catch (err) {
    console.error('portal me error:', err);
    return Response.json({ error: 'Server error.' }, { status: 500 });
  }
}
