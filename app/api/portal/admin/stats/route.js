// GET  -> usage counters: total successful sign-ins, unique students, failed
//         attempts (wrong PINs + failed identity checks), and when last reset.
// POST -> reset all three (clears the per-student activity rows).
import { cookies } from 'next/headers';
import { sbSelect, sbUpdate, sbDelete } from '../../../../../lib/supabaseAdmin';
import { COURSE_CODE } from '../../../../../lib/scheduleConfig';
import { readPortalAdmin, logAudit } from '../../../../../lib/portalAuth';

export async function GET() {
  const admin = await readPortalAdmin(await cookies());
  if (!admin) return Response.json({ error: 'Not signed in.' }, { status: 401 });
  try {
    const [rows, settings] = await Promise.all([
      sbSelect('portal_student_activity', `course_code=eq.${COURSE_CODE}&select=sign_in_count&limit=5000`),
      sbSelect('portal_settings', `course_code=eq.${COURSE_CODE}&select=failed_attempts_count,usage_reset_at`),
    ]);
    return Response.json({
      uniqueStudents: (rows || []).length,
      signIns: (rows || []).reduce((n, r) => n + (r.sign_in_count || 0), 0),
      failed: Number(settings?.[0]?.failed_attempts_count || 0),
      resetAt: settings?.[0]?.usage_reset_at || null,
    });
  } catch (err) {
    console.error('portal stats error:', err);
    return Response.json({ error: 'Server error.' }, { status: 500 });
  }
}

export async function POST() {
  const admin = await readPortalAdmin(await cookies());
  if (!admin) return Response.json({ error: 'Not signed in.' }, { status: 401 });
  try {
    await sbDelete('portal_student_activity', `course_code=eq.${COURSE_CODE}`);
    await sbUpdate('portal_settings', `course_code=eq.${COURSE_CODE}`, { failed_attempts_count: 0, usage_reset_at: new Date().toISOString() });
    logAudit(admin.username, 'usage_reset', null, null);
    return Response.json({ ok: true });
  } catch (err) {
    console.error('portal stats reset error:', err);
    return Response.json({ error: 'Server error.' }, { status: 500 });
  }
}
