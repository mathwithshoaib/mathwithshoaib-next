// POST { studentId } -> which sign-in stage to show: "pin" (already has a
// PIN) or "verify" (first visit: masked name + venue list to prove identity).
// Same identity design as the old results box; never reveals a full name,
// the student's own venue, or any marks.
import { sbSelect, sbUpsert } from '../../../../../lib/supabaseAdmin';
import { COURSE_CODE } from '../../../../../lib/scheduleConfig';
import { normalizeId, maskName, MAX_VERIFY_ATTEMPTS } from '../../../../../lib/examResultsAuth';
import { classifyExam } from '../../../../../lib/portalAuth';

const RANK = { final: 3, mid2: 2, mid1: 1 };

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export async function POST(req) {
  try {
    const { studentId } = await req.json();
    const id = normalizeId(studentId);
    if (!id) return Response.json({ found: false, error: 'Enter your LUMS ID.' }, { status: 400 });

    const rows = await sbSelect('exam_results', `course_code=eq.${COURSE_CODE}&roll_number=eq.${encodeURIComponent(id)}&select=exam,student_name,venue`);
    const usable = (rows || []).filter((r) => classifyExam(r.exam)).sort((a, b) => RANK[classifyExam(b.exam)] - RANK[classifyExam(a.exam)]);
    const result = usable[0];
    if (!result) return Response.json({ found: false, error: 'No record found for that ID — double-check it, or contact your TF.' });

    const pinRows = await sbSelect('student_pins', `course_code=eq.${COURSE_CODE}&roll_number=eq.${encodeURIComponent(id)}&select=pin_hash,verify_attempts`);
    const pinRow = pinRows?.[0];
    if (pinRow?.pin_hash) return Response.json({ found: true, stage: 'pin' });

    const attempts = pinRow?.verify_attempts || 0;
    if (attempts >= MAX_VERIFY_ATTEMPTS) {
      return Response.json({ found: false, error: 'Too many failed attempts — ask your TF to reset verification for your ID.' }, { status: 429 });
    }
    if (!pinRow) await sbUpsert('student_pins', { course_code: COURSE_CODE, roll_number: id }, 'course_code,roll_number');

    const venueRows = await sbSelect('exam_results', `course_code=eq.${COURSE_CODE}&exam=eq.${encodeURIComponent(result.exam)}&select=venue`);
    const venues = shuffle([...new Set((venueRows || []).map((r) => r.venue).filter(Boolean))]);
    return Response.json({ found: true, stage: 'verify', maskedName: maskName(result.student_name).display, venues, attemptsLeft: MAX_VERIFY_ATTEMPTS - attempts });
  } catch (err) {
    console.error('portal lookup-start error:', err);
    return Response.json({ found: false, error: 'Server error.' }, { status: 500 });
  }
}
