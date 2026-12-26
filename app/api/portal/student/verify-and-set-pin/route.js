// POST { studentId, nameGuess, venueGuess, pin, pinConfirm } -> first-visit
// identity check (verified server-side) + PIN creation, then signs the
// student in. Same rules and attempt caps as the old results box.
import { cookies } from 'next/headers';
import { sbSelect, sbUpdate, sbRpc } from '../../../../../lib/supabaseAdmin';
import { COURSE_CODE } from '../../../../../lib/scheduleConfig';
import { hashPasscode } from '../../../../../lib/scheduleAuth';
import { normalizeId, maskName, namesMatch, venuesMatch, isValidPin, MAX_VERIFY_ATTEMPTS } from '../../../../../lib/examResultsAuth';
import { classifyExam, signStudentSession, studentCookieOptions, STUDENT_COOKIE, trackSignIn, trackFailure } from '../../../../../lib/portalAuth';

const RANK = { final: 3, mid2: 2, mid1: 1 };

export async function POST(req) {
  try {
    const { studentId, nameGuess, venueGuess, pin, pinConfirm } = await req.json();
    const id = normalizeId(studentId);
    if (!id) return Response.json({ ok: false, error: 'Enter your LUMS ID.' }, { status: 400 });
    if (!isValidPin(pin) || pin !== pinConfirm) {
      return Response.json({ ok: false, error: 'PIN must be exactly 6 digits, and both entries must match.' }, { status: 400 });
    }

    const rows = await sbSelect('exam_results', `course_code=eq.${COURSE_CODE}&roll_number=eq.${encodeURIComponent(id)}&select=exam,student_name,venue`);
    const result = (rows || []).filter((r) => classifyExam(r.exam)).sort((a, b) => RANK[classifyExam(b.exam)] - RANK[classifyExam(a.exam)])[0];
    if (!result) return Response.json({ ok: false, error: 'No record found for that ID.' }, { status: 400 });

    const pinRows = await sbSelect('student_pins', `course_code=eq.${COURSE_CODE}&roll_number=eq.${encodeURIComponent(id)}&select=pin_hash,verify_attempts`);
    const pinRow = pinRows?.[0];
    if (pinRow?.pin_hash) return Response.json({ ok: false, error: 'A PIN is already set for this ID — use the PIN sign-in instead.' }, { status: 400 });
    if ((pinRow?.verify_attempts || 0) >= MAX_VERIFY_ATTEMPTS) {
      return Response.json({ ok: false, error: 'Too many failed attempts — ask your TF to reset verification for your ID.' }, { status: 429 });
    }

    const nameOk = namesMatch(nameGuess, maskName(result.student_name).answer);
    const venueOk = venuesMatch(venueGuess, result.venue);
    if (!nameOk || !venueOk) {
      trackFailure();
      const n = await sbRpc('increment_verify_attempts', { p_course_code: COURSE_CODE, p_roll_number: id });
      const left = Math.max(0, MAX_VERIFY_ATTEMPTS - (Array.isArray(n) ? n[0] : n));
      if (left <= 0) return Response.json({ ok: false, error: 'Too many failed attempts — ask your TF to reset verification for your ID.' }, { status: 429 });
      return Response.json({ ok: false, error: `That doesn't match. ${left} attempt${left === 1 ? '' : 's'} left.` }, { status: 400 });
    }

    const { hash, salt } = hashPasscode(pin);
    await sbUpdate('student_pins', `course_code=eq.${COURSE_CODE}&roll_number=eq.${encodeURIComponent(id)}`, { pin_hash: hash, pin_salt: salt, pin_set_at: new Date().toISOString() });

    trackSignIn(id);
    const cookieStore = await cookies();
    cookieStore.set(STUDENT_COOKIE, signStudentSession(id), studentCookieOptions());
    return Response.json({ ok: true });
  } catch (err) {
    console.error('portal verify-and-set-pin error:', err);
    return Response.json({ ok: false, error: 'Server error.' }, { status: 500 });
  }
}
