// lib/portalAuth.js
//
// Server-side only. Sessions and shared helpers for the Marks Portal.
//
//   STUDENTS  sign in with LUMS ID + 6-digit PIN (the same PIN as the old
//             "Check Your Results" box — table student_pins). After a correct
//             PIN they get a signed httpOnly cookie, so the portal can make
//             several calls (view marks, file/edit concerns) without
//             re-sending the PIN each time.
//   STAFF     sign in with username + password (table portal_admins, scrypt
//             hash, lockout after repeated failures). Their cookie is
//             re-checked against the table on every request, so switching an
//             account to inactive cuts access immediately.

import { signSession, verifySession } from './scheduleAuth';
import { sbSelect, sbInsert, sbRpc } from './supabaseAdmin';
import { COURSE_CODE } from './scheduleConfig';

export const STUDENT_COOKIE = 'sk_portal_student';
export const ADMIN_COOKIE = 'sk_portal_admin';
const STUDENT_MAX_AGE = 60 * 60 * 3; // 3 hours
const ADMIN_MAX_AGE = 60 * 60 * 8; // 8 hours
const SECURE = process.env.NODE_ENV === 'production';

const cookieOpts = (maxAge) => ({ httpOnly: true, secure: SECURE, sameSite: 'lax', path: '/', maxAge });
export const studentCookieOptions = () => cookieOpts(STUDENT_MAX_AGE);
export const adminCookieOptions = () => cookieOpts(ADMIN_MAX_AGE);
export const signStudentSession = (roll) => signSession({ portalRoll: roll, courseCode: COURSE_CODE }, STUDENT_MAX_AGE);
export const signPortalAdminSession = (username) => signSession({ portalAdmin: username }, ADMIN_MAX_AGE);

// → the student's normalized ID, or null.
export function readPortalStudent(cookieStore) {
  const p = verifySession(cookieStore.get(STUDENT_COOKIE)?.value);
  if (!p?.portalRoll || p.courseCode !== COURSE_CODE) return null;
  return p.portalRoll;
}

// → { username, displayName } or null. Checks the account is still active.
export async function readPortalAdmin(cookieStore) {
  const p = verifySession(cookieStore.get(ADMIN_COOKIE)?.value);
  if (!p?.portalAdmin) return null;
  const rows = await sbSelect('portal_admins', `username=eq.${encodeURIComponent(p.portalAdmin)}&select=username,display_name,active`);
  const a = rows?.[0];
  if (!a || !a.active) return null;
  return { username: a.username, displayName: a.display_name };
}

export async function logAudit(username, action, target, details) {
  try {
    await sbInsert('portal_audit_log', { admin_username: username, action, target: target || null, details: details || null });
  } catch (err) {
    console.error('audit log write failed:', err);
  }
}

// ─── categories ─────────────────────────────────────────────────────────

export const CATEGORIES = ['petition', 'mid1', 'mid2', 'final', 'webwork', 'zambeel', 'other'];
export const SHOW_FLAG = { mid1: 'show_mid1', mid2: 'show_mid2', final: 'show_final', webwork: 'show_webwork' };

// exam_results.exam is free text ("Mid -1", "Mid-2", "Final Exam"…) — map it
// onto a category leniently so a re-typed name doesn't break the portal.
export function classifyExam(name) {
  const s = (name || '').toLowerCase().replace(/[\s_-]+/g, '');
  if (/^mid(term)?(1|i)$/.test(s)) return 'mid1';
  if (/^mid(term)?(2|ii)$/.test(s)) return 'mid2';
  if (s.startsWith('final')) return 'final';
  return null;
}

export async function getSettings() {
  const rows = await sbSelect('portal_settings', `course_code=eq.${COURSE_CODE}&select=*`);
  return rows?.[0] || { requests_open: true, show_mid1: true, show_mid2: true, show_final: false, show_webwork: false };
}

// All marks for one student, keyed by category (no visibility filtering —
// callers decide what to reveal).
export async function getStudentMarks(roll) {
  const enc = encodeURIComponent(roll);
  const [examRows, wwRows] = await Promise.all([
    sbSelect('exam_results', `course_code=eq.${COURSE_CODE}&roll_number=eq.${enc}&select=*`),
    sbSelect('webwork_scores', `course_code=eq.${COURSE_CODE}&roll_number=eq.${enc}&select=*`),
  ]);
  const marks = {};
  let name = '';
  let section = '';
  for (const r of examRows || []) {
    const cat = classifyExam(r.exam);
    if (!cat) continue;
    name = name || r.student_name;
    section = section || r.section;
    marks[cat] = {
      exam: r.exam, section: r.section, venue: r.venue,
      mcqs: r.mcqs_marks, q2: r.q2, q3: r.q3, q4: r.q4, q5: r.q5,
      bonus: r.bonus, bonusTotal: r.bonus_total, total: r.total,
    };
  }
  const ww = wwRows?.[0];
  if (ww) {
    name = name || ww.student_name;
    marks.webwork = { total: ww.total_out_of_10 };
  }
  return { name, section, marks };
}

// Best-effort usage counters — never let a hiccup here break a sign-in.
export function trackSignIn(roll) {
  sbRpc('record_portal_signin', { p_course_code: COURSE_CODE, p_roll_number: roll }).catch((e) => console.error('track sign-in failed:', e));
}
export function trackFailure() {
  sbRpc('increment_portal_failed', { p_course_code: COURSE_CODE }).catch((e) => console.error('track failure failed:', e));
}

export function cleanMessage(s) {
  return typeof s === 'string' ? s.trim() : '';
}
