// POST { studentId, pin } -> checks the PIN (rolling lockout after repeated
// failures, same as the old results box) and starts a student session.
import { cookies } from 'next/headers';
import { sbSelect, sbUpdate, sbRpc } from '../../../../../lib/supabaseAdmin';
import { COURSE_CODE } from '../../../../../lib/scheduleConfig';
import { verifyPasscode } from '../../../../../lib/scheduleAuth';
import { normalizeId, MAX_PIN_ATTEMPTS, PIN_LOCKOUT_MINUTES } from '../../../../../lib/examResultsAuth';
import { signStudentSession, studentCookieOptions, STUDENT_COOKIE, trackSignIn, trackFailure } from '../../../../../lib/portalAuth';

export async function POST(req) {
  try {
    const { studentId, pin } = await req.json();
    const id = normalizeId(studentId);
    if (!id || !pin) return Response.json({ ok: false, error: 'Enter your LUMS ID and PIN.' }, { status: 400 });

    const pinRows = await sbSelect('student_pins', `course_code=eq.${COURSE_CODE}&roll_number=eq.${encodeURIComponent(id)}&select=pin_hash,pin_salt,pin_locked_until`);
    const pinRow = pinRows?.[0];
    if (!pinRow?.pin_hash) return Response.json({ ok: false, error: 'No PIN set for this ID yet — verify your identity first.' }, { status: 400 });

    if (pinRow.pin_locked_until && new Date(pinRow.pin_locked_until).getTime() > Date.now()) {
      const mins = Math.ceil((new Date(pinRow.pin_locked_until).getTime() - Date.now()) / 60000);
      return Response.json({ ok: false, error: `Too many wrong PINs — try again in ${mins} minute${mins === 1 ? '' : 's'}.` }, { status: 429 });
    }

    if (!verifyPasscode(pin, pinRow.pin_hash, pinRow.pin_salt)) {
      trackFailure();
      try {
        const r = await sbRpc('register_pin_failure', { p_course_code: COURSE_CODE, p_roll_number: id, p_max_attempts: MAX_PIN_ATTEMPTS, p_lockout_minutes: PIN_LOCKOUT_MINUTES });
        const until = r?.[0]?.pin_locked_until;
        if (until && new Date(until).getTime() > Date.now()) {
          const mins = Math.ceil((new Date(until).getTime() - Date.now()) / 60000);
          return Response.json({ ok: false, error: `Too many wrong PINs — try again in ${mins} minute${mins === 1 ? '' : 's'}.` }, { status: 429 });
        }
      } catch (err) { console.error('register_pin_failure error:', err); }
      return Response.json({ ok: false, error: 'Incorrect PIN.' }, { status: 400 });
    }

    sbUpdate('student_pins', `course_code=eq.${COURSE_CODE}&roll_number=eq.${encodeURIComponent(id)}`, { pin_fail_attempts: 0 }).catch(() => {});
    trackSignIn(id);
    const cookieStore = await cookies();
    cookieStore.set(STUDENT_COOKIE, signStudentSession(id), studentCookieOptions());
    return Response.json({ ok: true });
  } catch (err) {
    console.error('portal login error:', err);
    return Response.json({ ok: false, error: 'Server error.' }, { status: 500 });
  }
}
