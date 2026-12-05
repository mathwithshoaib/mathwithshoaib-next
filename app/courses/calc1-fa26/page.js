'use client';

import { useState, useEffect, Fragment } from 'react';
import Link from 'next/link';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';
import AnnouncementsWidget from './AnnouncementsWidget';
import CourseSidebar from './CourseSidebar';
import CourseTopBar from './CourseTopBar';

/* ═════════════════════════════════════════════════════════════════
   MATH-101 · CALCULUS I (Non-SSE) — FALL 2026 — COURSE HOME
   Route: /courses/calc1-fa26

   Content below (description, grading breakdown, exam format, weekly
   outline, CLOs) is transcribed from the official LUMS syllabus (Sections
   III-V, Fall 2026-2027). Two things were deliberately left out/reworded:
   - The syllabus's midterm dates (03-10-2025 / 07-11-2025) predate this
     Fall-2026 offering by a year — clearly carried over from an older
     template — so they're shown as "TBA" here rather than repeating a
     wrong date.
   - The AI-policy section is condensed to the 2 levels that actually apply
     to this course (No AI for exams, Full AI for Webwork) instead of the
     full 5-level LUMS rubric, which would mostly be noise here.

   Teaching Team is NOT hardcoded — it's fetched live from the same roster
   the schedule admin panel manages, so it can never drift out of sync with
   the schedule. Lecture-note / recitation links in the Resources section
   ARE hardcoded (LECTURE_NOTES / RECITATIONS below) since they're files
   instructors send over time, not something that needs a database — add a
   URL as each one arrives and it goes live immediately.
   ═════════════════════════════════════════════════════════════════ */

async function api(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error('Failed to load');
  return res.json();
}

const WEEK_COUNT = 15;
const WEEKS = Array.from({ length: WEEK_COUNT }, (_, i) => i + 1);

// Scanned copy of the course textbook — linked from the Textbook quick-fact
// below and from the Mid-2 syllabus panel on the Exams page.
const TEXTBOOK_PDF_URL = 'https://drive.google.com/file/d/1PmtGq0ybYqNtEFf68rVasmQv3e6d_xYN/view?usp=sharing';

// Weekly problem sets — lives as its own column in the Lecture Notes table
// (see ProblemSetCell below), one row per week, 15 total to match how long
// the term actually ran. Add { href, solutionHref } as each set (and later
// its solution) goes up; an empty entry just stays greyed out.
const PROBLEM_SET_COUNT = 15;
const PROBLEM_SET_WEEKS = Array.from({ length: PROBLEM_SET_COUNT }, (_, i) => i + 1);
const PROBLEM_SETS = Array(PROBLEM_SET_COUNT).fill(null).map((v, i) => {
  if (i === 0) return { href: 'https://drive.google.com/file/d/1E3VlkDSu2A8isMdux8XA5ixZvlR3KRLD/view?usp=sharing', solutionHref: 'https://drive.google.com/file/d/1hWpGkcPXREaYb5Jxpu19QAyshye9i-v3/view?usp=sharing' };
  if (i === 1) return { href: 'https://drive.google.com/file/d/1qgu2XqNboGUSsrQ6keDTPfhlHNlJIu6q/view?usp=sharing', solutionHref: 'https://drive.google.com/file/d/1Z0bBDoN3PF5cGTGP5fYilOJsAhrLJpMa/view?usp=sharing' };
  if (i === 2) return { href: 'https://drive.google.com/file/d/1QrV-U0M0-6sVOPULRXVGPICD1ZVN7CUY/view?usp=sharing', solutionHref: 'https://drive.google.com/file/d/1il_dVYCDojD3B-b3AZdhbeumej9R_vEQ/view?usp=sharing' };
  if (i === 3) return { href: 'https://drive.google.com/file/d/1HFqmGQfbLQKql7iI-Dob5lK12ETgmU_i/view?usp=sharing', solutionHref: 'https://drive.google.com/file/d/1nB486TBbVm2GNPT5pir8NMOImzz1s_IN/view?usp=sharing' };
  if (i === 4) return { href: null, solutionHref: null, missed: true };
  if (i === 5) return { href: null, solutionHref: null, missed: true };
  if (i === 6) return { href: 'https://drive.google.com/file/d/1C0YNv5jaMBqZWH1eHAzbEGCGfRkiYpAX/view?usp=sharing', solutionHref: 'https://drive.google.com/file/d/12pw6JM2NO00wxYd-_Cqtj3qPQcxd9R_o/view?usp=sharing' };
  if (i === 7) return { href: 'https://drive.google.com/file/d/1Jp5J3tUviQ_qDso6e2UxKQPXPfb4pCoO/view?usp=sharing', solutionHref: null };
  // Week 10 itself is a merged "Missed" row below, so no per-cell entry needed.
  return { href: null, solutionHref: null };
});

// One lecture-notes link per instructor per week. Keyed by the exact name
// as entered in the schedule admin's Teaching Team roster, so this table's
// columns always line up with whoever's actually listed there — no name
// here yet means that column just won't render until the roster has a
// matching instructor. Fill in a URL as each instructor sends their notes;
// `null` shows as "Coming soon" instead of a dead link.
const LECTURE_NOTES = {
  'Dr. Imran Anwar': Array(WEEK_COUNT).fill(null).map((v, i) => {
    if (i === 0) return 'https://drive.google.com/file/d/1B0hNzAlGgBK-ZvUKfxNzqTX1_X_Aaelm/view?usp=sharing';
    if (i === 1) return 'https://drive.google.com/file/d/1nbI9EJ6UcZNzIIHUTBASVL1Cc_jxHNa-/view?usp=sharing';
    if (i === 2) return 'https://drive.google.com/file/d/1FY6m-dG6gKanCeCJ3RGOT0ns0oYOORpv/view?usp=sharing';
    if (i === 3) return 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Week-IV.pdf';
    if (i === 4) return 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Week-V.pdf';
    if (i === 5) return 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Week-VI.pdf';
    if (i === 6) return 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Week-VII.pdf';
    // Week VIII's 2nd PDF was actually Week IX's note, filed under the wrong week.
    if (i === 7) return 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Week-VIII.pdf';
    if (i === 8) return 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Week-VIII-2.pdf';
    // Week 10 itself is a merged "Missed" row below, so no per-cell entry needed.
    if (i === 10) return 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Week-IX.pdf';
    if (i === 11) return 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Week-X.pdf';
    // Weeks XIII and XIV were covered in one combined file.
    if (i === 12) return 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Week-XI.pdf';
    if (i === 13) return 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Week-XI.pdf';
    if (i === 14) return { label: 'Revision' };
    return v;
  }),
  'Dr. Omer Khawar Malik': Array(WEEK_COUNT).fill(null),
};

// Strips a leading title (Dr./Prof./Mr./...) and lowercases, so a roster
// name that's edited slightly later (title added/removed, capitalization)
// still matches — an exact-string mismatch is what broke this once already.
function normName(s) {
  return (s || '').replace(/^(dr|prof|mr|mrs|ms)\.?\s+/i, '').trim().toLowerCase();
}

// Looks a roster name up in LECTURE_NOTES tolerantly (see normName above).
function lectureNotesFor(name) {
  if (LECTURE_NOTES[name]) return LECTURE_NOTES[name];
  const key = Object.keys(LECTURE_NOTES).find((k) => normName(k) === normName(name));
  return key ? LECTURE_NOTES[key] : Array(WEEK_COUNT).fill(null);
}

// Dr. Adnan Khan posts 2 separate lecture-note links per week (Lec-1 &
// Lec-2 for week 1, Lec-3 & Lec-4 for week 2, ...) instead of one combined
// file per week like the other instructors — flat, 1 entry per lecture:
// index 2*(week-1) is that week's first lecture, +1 is the second.
const ADNAN_KHAN_NAME = 'Dr. Adnan Khan';
const ADNAN_LECTURE_LINKS = Array(WEEK_COUNT * 2).fill(null);
ADNAN_LECTURE_LINKS[0] = 'https://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lecture1.pdf';
ADNAN_LECTURE_LINKS[1] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec2WkBk.pdf';
ADNAN_LECTURE_LINKS[2] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec3WkBk.pdf';
ADNAN_LECTURE_LINKS[3] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec4WkBk.pdf';
ADNAN_LECTURE_LINKS[4] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec5WkBk.pdf';
ADNAN_LECTURE_LINKS[5] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec7WkBk.pdf';
ADNAN_LECTURE_LINKS[6] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec9WkBk.pdf';
ADNAN_LECTURE_LINKS[7] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec10WkBk.pdf';
ADNAN_LECTURE_LINKS[8] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec11WkBkNonSSE.pdf';
ADNAN_LECTURE_LINKS[9] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec11WkBkNonSSE.pdf';
// This slot is the Mid-1 exam PDF, not a lecture — hence the {href,label} form instead of a plain URL.
ADNAN_LECTURE_LINKS[10] = { href: 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/2026Exam1.pdf', label: 'Mid-1' };
ADNAN_LECTURE_LINKS[11] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec13WkBk.pdf';
ADNAN_LECTURE_LINKS[12] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec13WkBk-New.pdf';
ADNAN_LECTURE_LINKS[13] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec14WkBk.pdf';
ADNAN_LECTURE_LINKS[14] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec15WkBk-New.pdf';
ADNAN_LECTURE_LINKS[15] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec16WkBk.pdf';
ADNAN_LECTURE_LINKS[16] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec17WkBkNonSSE.pdf';
ADNAN_LECTURE_LINKS[17] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec18WkBk.pdf';
// Week 10 is now a merged "Missed" row (see MISSED_LECTURE_WEEKS below), so
// Lecture 19 onward each moved one week later than originally posted.
ADNAN_LECTURE_LINKS[20] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec19WkBkNonSSE.pdf';
// No Lecture 20 — class was cancelled in lieu of Midterm II.
ADNAN_LECTURE_LINKS[21] = { href: null, label: 'No class (Exam II)' };
ADNAN_LECTURE_LINKS[22] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec21WkBkNonSSE.pdf';
ADNAN_LECTURE_LINKS[23] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec22WkBkNonSSE.pdf';
ADNAN_LECTURE_LINKS[24] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec23WkBkNonSSE.pdf';
ADNAN_LECTURE_LINKS[25] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec24WkBkNonSSE.pdf';
ADNAN_LECTURE_LINKS[26] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec25WkBkNonSSE.pdf';
ADNAN_LECTURE_LINKS[27] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec26WkBkNonSSE.pdf';
ADNAN_LECTURE_LINKS[28] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec27WkBkNonSSE.pdf';
ADNAN_LECTURE_LINKS[29] = 'http://web.lums.edu.pk/~adnan.khan/classes/classes/Cal1/Lec28WkBkNonSSE.pdf';

// One lecture-notes table cell. Adnan Khan's column shows 2 small labeled
// links (Lec-N / Lec-N+1) instead of the single "View" link everyone else
// gets, since he posts per-lecture rather than per-week.
function LectureNoteCell({ person, week }) {
  const linkStyle = { color: 'var(--teal)', textDecoration: 'none', fontFamily: 'var(--fm)', fontSize: '.72rem' };
  if (normName(person.name) === normName(ADNAN_KHAN_NAME)) {
    return (
      <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
        {[0, 1].map((j) => {
          const idx = (week - 1) * 2 + j;
          const entry = ADNAN_LECTURE_LINKS[idx];
          const href = typeof entry === 'string' ? entry : entry?.href;
          const label = (entry && typeof entry === 'object' && entry.label) ? entry.label : `Lec-${idx + 1}`;
          return href
            ? <Link key={j} href={href} target="_blank" rel="noopener noreferrer" style={linkStyle}>{label}</Link>
            : <span key={j} className="c26-soon">{label}</span>;
        })}
      </div>
    );
  }
  const entry = lectureNotesFor(person.name)[week - 1];
  // Most weeks are a single combined PDF ("View"); a week split across
  // multiple files (e.g. Week VIII) is an array of { href, label } instead,
  // rendered the same multi-link way as Adnan Khan's column above.
  if (Array.isArray(entry)) {
    return (
      <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
        {entry.map((part, j) => (part.href
          ? <Link key={j} href={part.href} target="_blank" rel="noopener noreferrer" style={linkStyle}>{part.label}</Link>
          : <span key={j} className="c26-soon">{part.label}</span>))}
      </div>
    );
  }
  // A plain { label } entry is a placeholder row with no file — "Revision",
  // or anything similar that isn't a real link.
  if (entry && typeof entry === 'object' && entry.label) {
    return <span className="c26-soon">{entry.label}</span>;
  }
  return entry
    ? <Link href={entry} target="_blank" rel="noopener noreferrer" style={linkStyle}>View</Link>
    : <span className="c26-soon">Coming soon</span>;
}

// Week(s) with no class at all for the Lecture Notes/Problem Sets table —
// rendered as one merged "Missed" row spanning every column, same highlighted
// treatment as an off week in the Recitation resources table below.
const MISSED_LECTURE_WEEKS = [10];

// Instructors listed here are hidden from the Lecture Notes table (matched
// tolerantly via normName) — Dr. Omer Khawar Malik isn't sharing notes, so
// his column is replaced by the Weekly Problem Sets column below instead
// of sitting empty.
const HIDDEN_LECTURE_NOTE_INSTRUCTORS = ['Dr. Omer Khawar Malik'];

// The "Weekly Problem Sets" column in that same table — same 2-small-links
// layout as Adnan Khan's column, but PS-N (the set) and Sol (its solution)
// for that single week, instead of 2 different lectures.
function ProblemSetCell({ week }) {
  const linkStyle = { color: 'var(--violet)', textDecoration: 'none', fontFamily: 'var(--fm)', fontSize: '.72rem' };
  const ps = PROBLEM_SETS[week - 1] || {};
  if (ps.missed) return <span className="c26-soon">Missed</span>;
  return (
    <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
      {ps.href
        ? <Link href={ps.href} target="_blank" rel="noopener noreferrer" style={linkStyle}>{`PS-${week}`}</Link>
        : <span className="c26-soon">{`PS-${week}`}</span>}
      {ps.solutionHref
        ? <Link href={ps.solutionHref} target="_blank" rel="noopener noreferrer" style={linkStyle}>Sol</Link>
        : <span className="c26-soon">Sol</span>}
    </div>
  );
}

// All 3 recitation sections use the same slides/notes each week (not
// per-TF), so this is one row per week rather than one per section.
const RECITATIONS = Array.from({ length: WEEK_COUNT }, () => ({ slides: null, notes: null }));
RECITATIONS[0] = { slides: 'https://canva.link/fa26-w1-cal-1-racitation-shoaib', notes: 'https://drive.google.com/file/d/1I53YOLf9ivn13hK4_u4XhNTMXJEtuPYn/view?usp=sharing' };
RECITATIONS[1] = { slides: 'https://canva.link/fa26-w2-cal-1-recitation', notes: null };
RECITATIONS[2] = { slides: 'https://canva.link/fa26-w3-cal-1-recitation', notes: null };
// University was off the usual recitation day that week, so this one was recorded on video instead of PDF notes.
RECITATIONS[3] = { slides: 'https://canva.link/fa26-w4-cal-1-recitation', notes: '/courses/calc1-fa26/video-resources', notesLabel: 'Videos →' };
RECITATIONS[4] = { slides: 'https://canva.link/1m9oe4zocopurvm', notes: null };
RECITATIONS[5] = { slides: 'https://canva.link/6ydl8jztadynubm', notes: null };
// Week 7's recitation never happened (no slides), so that week is dropped
// entirely rather than shown as a gap — every week from here on shifts up
// by one against the old numbering (old Week 8 is now Week 7, etc.).
RECITATIONS[6] = { slides: 'https://canva.link/mrumyrcyp7fh5u2', notes: null };
RECITATIONS[7] = { slides: 'https://canva.link/qw2w19w6fo2vojz', notes: null };
RECITATIONS[8] = { slides: 'https://canva.link/0bjef8835s0i1cl', notes: null };
RECITATIONS[9] = { slides: null, notes: null, offWeek: true };
RECITATIONS[10] = { slides: '/recitations/calc1-fa26-week12.html', notes: null };
RECITATIONS[11] = { slides: '/recitations/calc1-fa26-week13.html', notes: null };
RECITATIONS[12] = { slides: '/recitations/calc1-fa26-week14.html', notes: null };
RECITATIONS[13] = { slides: '/recitations/calc1-fa26-week15.html', notes: null };
RECITATIONS[14] = { slides: '/recitations/calc1-fa26-week16.html', notes: null };

// Supplementary topic notes that don't belong to any specific week or
// instructor's column — an extra topic covered outside the normal weekly
// pace (e.g. Newton's Method). Add a new { title, href } entry here as
// each one comes up; shows as its own small card in Resources.
const EXTRA_NOTES = [
  { title: "Newton's Method", href: 'https://drive.google.com/file/d/1Qc4sHc1mneDkNHhmtWHJLLrtT1qPMrPi/view?usp=sharing' },
  { title: 'Quick Revision: Sections 2.5, 2.6, 3.1, 3.2', href: 'https://canva.link/i8axqfyup749qcm' },
];

// 14-week outline, straight from the syllabus's Course Overview table.
// `mid` marks the banner shown right after that week.
const COURSE_OUTLINE = [
  { topics: ['A preview of calculus', 'Review of functions & models (Econ/Business/Social Science lens)'], sections: 'HBSP 1.1–1.4' },
  { topics: ['Limits (with graphical applets)', 'Continuity (with graphical applets)'], sections: 'HBSP 1.5, 1.6' },
  { topics: ['The Derivative (with graphical applets)', 'Techniques of Differentiation'], sections: 'HBSP 2.1, 2.2' },
  { topics: ['Product & Quotient Rules; Higher-Order Derivatives', 'The Chain Rule'], sections: 'HBSP 2.3, 2.4' },
  { topics: ['Marginal Analysis & Approximations', 'Linear Approximation using Increments'], sections: 'HBSP 2.5', mid: 'Midterm I' },
  { topics: ['Implicit Differentiation & Related Rates', 'Increasing & Decreasing Functions'], sections: 'HBSP 2.6, 3.1' },
  { topics: ['Relative Extrema (with graphical applets)', 'Concavity & Points of Inflection'], sections: 'HBSP 3.1, 3.2' },
  { topics: ['Optimization; Elasticity of Demand', 'Applied Optimization'], sections: 'HBSP 3.3, 3.4' },
  { topics: ['Exponential & Logarithmic Functions', 'Their Differentiation & Applications'], sections: 'HBSP 4.1–4.4' },
  { topics: ['Indefinite Integration & Differential Equations', 'Integration by Substitution'], sections: 'HBSP 5.1, 5.2', mid: 'Midterm II' },
  { topics: ['The Definite Integral & Fundamental Theorem of Calculus', 'Distribution of Wealth & Average Value'], sections: 'HBSP 5.3, 5.4' },
  { topics: ['Additional Applications of Integration', '(Business, Economics & Social Sciences)'], sections: 'HBSP 5.5, 5.6' },
  { topics: ['Integration by Parts; Integral Tables', "Evaluating Limits with L'Hôpital's Rule"], sections: 'HBSP 6.1, A.3' },
  { topics: ['Numerical Integration — Trapezoidal & Simpson’s Rule', 'Improper Integrals — Intro to Continuous Probability'], sections: 'HBSP 6.2, 6.3, 6.4' },
].map((row, i) => ({ week: i + 1, ...row }));

const GRADING = [
  { label: 'Midterm I', pct: 25, color: 'var(--amber)' },
  { label: 'Midterm II', pct: 25, color: 'var(--rose)' },
  { label: 'Webwork', pct: 10, color: 'var(--violet)' },
  { label: 'Final Exam', pct: 40, color: 'var(--teal)' },
];

// Only 3 exams ever exist for this course (Mid-1, Mid-2, Final), so — same
// convention as LECTURE_NOTES / RECITATIONS / PROBLEM_SETS above — this is
// just a plain array to hand-edit rather than another admin-panel table.
// `time` is separate from `date` so both can render bold/colored together
// once the actual start time is known; add a `{ label, href }` to a given
// exam's `resources` array (syllabus, seating plan, whatever comes up) and
// it shows as a small link — omitted/`href: null` shows "Coming soon".
const EXAMS = [
  {
    label: 'Midterm I', duration: null, date: 'Oct 4, 2026', time: '6:30 PM', tentative: false,
    spec: 'No notes · No books · No AI',
  },
  {
    label: 'Midterm II', duration: '120 minutes', date: 'Oct 31, 2026', time: null, tentative: false,
    spec: 'No notes · No books · No AI',
  },
  {
    label: 'Final Exam', duration: '3 hours', date: 'Dec 22, 2026', time: '11:30 AM – 2:30 PM', tentative: false,
    spec: 'No notes · No books · No AI', prominent: true,
  },
];

const CLOS = [
  { color: 'var(--amber)', text: 'Develop a solid grasp of the foundational concepts of calculus — limits, continuity, differentiation, and integration — and their theoretical and practical significance.' },
  { color: 'var(--teal)', text: 'Apply differentiation and integration techniques to real-world problems in economics, biology, and social sciences: rates of change, optimization, and area/accumulation problems.' },
  { color: 'var(--violet)', text: 'Understand Riemann integrals as anti-derivatives, and evaluate integrals using advanced techniques of integration to solve mathematical problems.' },
];

export default function Calc1Fa26() {
  const [roster, setRoster] = useState(null);

  useEffect(() => {
    api('/api/schedule/state').then(setRoster).catch(() => {});
  }, []);

  const instructors = roster?.instructors || [];
  const tfs = roster?.tfs || [];
  const tas = roster?.tas || [];
  const lectureNoteInstructors = instructors.filter((p) => !HIDDEN_LECTURE_NOTE_INSTRUCTORS.some((n) => normName(n) === normName(p.name)));

  return (
    <>
      <style>{`
        .c26-shell { transition: none; }
        @media (min-width: 1151px) { .c26-shell { margin-left: 210px; } }
        .c26-wrap { max-width: 1080px; margin: 0 auto; padding: 40px 24px 80px; }
        .c26-section { margin-bottom: 48px; }
        .c26-team-cols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 14px; align-items: start; }
        .c26-ta-split { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0 24px; }
        .c26-ta-split > div:first-child { border-right: 1px solid var(--border); }
        @media (max-width: 560px) {
          .c26-ta-split { grid-template-columns: minmax(0, 1fr); }
          .c26-ta-split > div:first-child { border-right: none; border-bottom: 1px solid var(--border); padding-bottom: 6px; margin-bottom: 6px; }
        }
        .c26-team-row { display: flex; gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--border); }
        .c26-team-row:last-child { border-bottom: none; }
        .c26-clo-cols { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
        .c26-cta { display: flex; align-items: center; justify-content: space-between; gap: 20px; flex-wrap: wrap;
                   border: 1px solid rgba(232,160,32,.4); border-radius: var(--radius); padding: 24px 28px;
                   background: linear-gradient(135deg, var(--amber-lt) 0%, transparent 100%); }
        .c26-resources-cols { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr); gap: 20px; align-items: start; }
        .c26-table-scroll { overflow-x: auto; scrollbar-width: none; }
        .c26-table-scroll::-webkit-scrollbar { display: none; }
        .c26-table { width: 100%; border-collapse: collapse; font-size: .82rem; min-width: 360px; }
        .c26-table th { text-align: left; font-family: var(--fm); font-size: .6rem; letter-spacing: .07em; text-transform: uppercase;
                        color: var(--text3); padding: 6px 10px; border-bottom: 1px solid var(--border); white-space: nowrap; }
        .c26-table td { padding: 7px 10px; border-bottom: 1px solid var(--border); color: var(--text); vertical-align: top; }
        .c26-table tbody tr:last-child td { border-bottom: none; }
        .c26-table-center th, .c26-table-center td { text-align: center; }
        .c26-soon { font-family: var(--fm); font-size: .67rem; color: var(--text3); opacity: .5; }
        .c26-mid-row td { background: linear-gradient(90deg, rgba(232,160,32,.16), rgba(224,107,107,.16));
                          font-family: var(--fh); font-size: .92rem; font-weight: 600; text-align: center; color: var(--text); }
        .c26-off-row td { background: var(--teal-lt); font-family: var(--fm); font-size: .72rem;
                           letter-spacing: .04em; text-transform: uppercase; color: var(--teal); text-align: center; }
        .c26-quickfacts { display: flex; gap: 28px; margin-top: 22px; flex-wrap: wrap; }
        .c26-bar { display: flex; height: 14px; border-radius: 8px; overflow: hidden; border: 1px solid var(--border); }
        @media (max-width: 900px) { .c26-resources-cols { grid-template-columns: minmax(0, 1fr); } }
        @media (max-width: 720px) { .c26-team-cols, .c26-clo-cols { grid-template-columns: minmax(0, 1fr); } }
        @media (max-width: 640px) { .c26-cta { flex-direction: column; align-items: flex-start; } }
      `}</style>

      <AnnouncementsWidget showButton />
      <Navbar activePage="courses" />
      <CourseTopBar />
      <CourseSidebar active="home" />
      <div className="c26-shell">
      {/* HERO */}
      <div style={{ padding: 'calc(var(--nav-h) + 3px + 37px) 24px 40px', borderBottom: '1px solid var(--border)',
                    background: 'linear-gradient(135deg, var(--bg) 0%, var(--bg2) 100%)' }}>
        <div style={{ maxWidth: '1080px', margin: '0 auto' }}>
          <span className="eyebrow">MATH 101 · Sections III–V · Non-SSE · Fall 2026</span>
          <h1 style={{ fontSize: 'clamp(2rem,4vw,3rem)', margin: '6px 0 14px' }}>
            Calculus I <em style={{ color: 'var(--amber)', fontStyle: 'italic' }}>— Non-SSE</em>
          </h1>
          <p style={{ maxWidth: '660px', fontSize: '1.02rem', color: 'var(--text2)' }}>
            An accessible, rigorous introduction to differentiation and integration of functions of one variable —
            built for students headed into business, economics, and the social and life sciences rather than pure
            math. Emphasis throughout is on using calculus as a problem-solving tool: rates of change, optimization,
            accumulation, and what they mean in a real model, not just how to compute them.
          </p>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', margin: '16px 0' }}>
            {['Limits', 'Differentiation', 'Optimization', 'Integration', 'Applications'].map((t) => (
              <span key={t} className="tag tag-amber">{t}</span>
            ))}
          </div>

          <div className="c26-quickfacts">
            {[
              ['Credits', '3'],
              ['Format', '2 lectures/week · 75 min · + weekly tutorial'],
              ['Prereq', 'MATH 100, or Math in A-Levels/FSc, or equivalent'],
              ['Textbook', 'Hoffman, Bradley, Sobecki & Price — 11th ed.'],
            ].map(([k, v]) => (
              <div key={k}>
                <div style={{ fontFamily: 'var(--fm)', fontSize: '.64rem', color: 'var(--text3)', letterSpacing: '.1em', textTransform: 'uppercase' }}>{k}</div>
                <div style={{ fontSize: '.88rem', color: 'var(--text)', marginTop: '3px', maxWidth: '220px' }}>
                  {k === 'Textbook'
                    ? <Link href={TEXTBOOK_PDF_URL} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--teal)', textDecoration: 'none' }}>{v} (PDF →)</Link>
                    : v}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="c26-wrap">

        {/* GRADING & EXAMS */}
        <div className="c26-section">
          <h3 style={{ fontSize: '1.3rem', marginBottom: '16px' }}>Grading &amp; exams</h3>
          <div className="card" style={{ padding: '22px 24px', marginBottom: '14px' }}>
            <div className="c26-bar">
              {GRADING.map((g) => <div key={g.label} title={`${g.label} — ${g.pct}%`} style={{ width: `${g.pct}%`, background: g.color }} />)}
            </div>
            <div style={{ display: 'flex', gap: '18px', flexWrap: 'wrap', marginTop: '12px' }}>
              {GRADING.map((g) => (
                <span key={g.label} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '.8rem', color: 'var(--text2)' }}>
                  <span style={{ width: '10px', height: '10px', borderRadius: '3px', background: g.color, flexShrink: 0 }} />
                  {g.label} · {g.pct}%
                </span>
              ))}
            </div>
          </div>

          <div className="card" style={{ padding: '20px 22px', marginBottom: '14px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '18px', marginBottom: '18px' }}>
              {EXAMS.map((e) => (
                <div key={e.label}>
                  <div style={{ fontFamily: 'var(--fm)', fontSize: '.64rem', color: 'var(--text3)', letterSpacing: '.08em', textTransform: 'uppercase', marginBottom: '6px' }}>{e.label}</div>
                  <div style={{
                    fontSize: e.prominent ? '1.1rem' : '.92rem',
                    fontWeight: e.prominent ? 800 : 600,
                    color: e.prominent ? 'var(--amber)' : 'var(--text)',
                    lineHeight: 1.3,
                  }}>
                    {e.date}{e.time ? ` · ${e.time}` : ''}
                  </div>
                  {e.tentative && <div style={{ fontSize: '.66rem', color: 'var(--text3)', marginTop: '2px' }}>(tentative)</div>}
                  {e.duration && <div style={{ fontSize: '.8rem', color: 'var(--text2)', marginTop: '6px' }}>{e.duration}</div>}
                  <div style={{ fontSize: '.7rem', color: 'var(--text3)', marginTop: '4px' }}>{e.spec}</div>
                </div>
              ))}
            </div>
            <Link href="/courses/calc1-fa26/exams" className="btn" style={{ display: 'inline-block' }}>
              View exam details &amp; seating →
            </Link>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px', marginBottom: '14px' }}>
            <div className="card" style={{ padding: '16px 18px', borderLeft: '3px solid var(--rose)' }}>
              <div style={{ fontFamily: 'var(--fm)', fontSize: '.66rem', color: 'var(--rose)', letterSpacing: '.08em', textTransform: 'uppercase', marginBottom: '4px' }}>🚫 No AI — Midterms &amp; Final</div>
              <p style={{ fontSize: '.82rem', color: 'var(--text2)', margin: 0 }}>Completed entirely without AI assistance. AI must not be used at any point during these assessments.</p>
            </div>
            <div className="card" style={{ padding: '16px 18px', borderLeft: '3px solid var(--teal)' }}>
              <div style={{ fontFamily: 'var(--fm)', fontSize: '.66rem', color: 'var(--teal)', letterSpacing: '.08em', textTransform: 'uppercase', marginBottom: '4px' }}>✦ Full AI — Webwork</div>
              <p style={{ fontSize: '.82rem', color: 'var(--text2)', margin: 0 }}>AI may be used as a co-pilot throughout Webwork to support your own work — no need to flag which content is AI-assisted.</p>
            </div>
          </div>

          <ul style={{ fontSize: '.82rem', color: 'var(--text3)', margin: 0, paddingLeft: '18px', lineHeight: 1.7 }}>
            <li>Grading is relative.</li>
            <li>No grade-change requests are entertained once grades are finalized.</li>
          </ul>
        </div>

        {/* SCHEDULE CTA */}
        <div className="c26-section">
          <div className="c26-cta">
            <div>
              <div style={{ fontFamily: 'var(--fm)', fontSize: '.68rem', color: 'var(--amber)', letterSpacing: '.1em', textTransform: 'uppercase', marginBottom: '6px' }}>Live</div>
              <h3 style={{ margin: '0 0 6px' }}>Weekly schedule</h3>
              <p style={{ margin: 0, color: 'var(--text2)', fontSize: '.92rem', maxWidth: '480px' }}>
                Lectures, office hours, recitations, and tutorial venues — updated live. TAs pick their own tutorial seat and office hours here too.
              </p>
            </div>
            <Link href="/courses/calc1-fa26/schedule" className="btn" style={{ flexShrink: 0 }}>Open schedule →</Link>
          </div>
        </div>

        {/* TEACHING TEAM — fetched live from the schedule roster */}
        <div className="c26-section">
          <h3 style={{ fontSize: '1.3rem', marginBottom: '16px' }}>Teaching team</h3>
          {!roster ? (
            <p style={{ color: 'var(--text3)', fontSize: '.9rem' }}>Loading…</p>
          ) : instructors.length === 0 && tfs.length === 0 && tas.length === 0 ? (
            <p style={{ color: 'var(--text3)', fontSize: '.9rem' }}>Team roster not added yet — add instructors/TFs/TAs via the schedule admin panel.</p>
          ) : (
            <div className="c26-team-cols">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <TeamColumn title="Instructors" accent="var(--amber)" people={instructors} details />
                <TeamColumn title="TFs" accent="var(--rose)" people={tfs} details />
              </div>
              <TeamSplitCard title="TAs" accent="var(--teal)" people={tas} details />
            </div>
          )}
        </div>

        {/* RESOURCES — lecture notes + problem sets (per instructor / by week) + recitation slides/notes (shared across sections) */}
        <div className="c26-section">
          <h3 style={{ fontSize: '1.3rem', marginBottom: '4px' }}>Resources</h3>
          <p style={{ fontSize: '.82rem', color: 'var(--text3)', marginBottom: '16px' }}>
            Lecture notes are posted per instructor, week by week, alongside the weekly problem set and its solution. Recitation slides &amp; notes are shared across all 3 sections that week.
          </p>
          <div className="c26-resources-cols">
            <div className="card" style={{ padding: '20px 22px' }}>
              <h4 style={{ fontSize: '1rem', marginBottom: '2px' }}>Lecture notes &amp; problem sets</h4>
              <p style={{ fontSize: '.74rem', color: 'var(--text3)', marginBottom: '12px' }}>Notes provided by each instructor; problem sets go up week by week.</p>
              {!roster ? (
                <p style={{ color: 'var(--text3)', fontSize: '.85rem' }}>Loading…</p>
              ) : instructors.length === 0 ? (
                <p style={{ color: 'var(--text3)', fontSize: '.85rem' }}>No instructors on the roster yet.</p>
              ) : (
                <div className="c26-table-scroll">
                  <table className="c26-table c26-table-center">
                    <thead>
                      <tr>
                        <th>Week</th>
                        {lectureNoteInstructors.map((p) => <th key={p.id}>{p.name}</th>)}
                        <th>Weekly Problem Sets</th>
                      </tr>
                    </thead>
                    <tbody>
                      {PROBLEM_SET_WEEKS.map((w) => {
                        if (MISSED_LECTURE_WEEKS.includes(w)) {
                          return (
                            <tr key={w} className="c26-off-row">
                              <td style={{ whiteSpace: 'nowrap' }}>Week {w}</td>
                              <td colSpan={lectureNoteInstructors.length + 1}>Missed</td>
                            </tr>
                          );
                        }
                        return (
                          <tr key={w}>
                            <td style={{ whiteSpace: 'nowrap', color: 'var(--text2)' }}>Week {w}</td>
                            {lectureNoteInstructors.map((p) => (
                              <td key={p.id}><LectureNoteCell person={p} week={w} /></td>
                            ))}
                            <td><ProblemSetCell week={w} /></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card" style={{ padding: '20px 22px', borderTop: '3px solid var(--rose)' }}>
              <h4 style={{ fontSize: '1rem', marginBottom: '2px' }}>Recitation resources</h4>
              <p style={{ fontSize: '.74rem', color: 'var(--text3)', marginBottom: '12px' }}>Same slides/notes for all 3 sections.</p>
              <div className="c26-table-scroll">
                <table className="c26-table c26-table-center">
                  <thead><tr><th>Week</th><th>Slides</th><th>Notes</th></tr></thead>
                  <tbody>
                    {WEEKS.map((w) => {
                      const r = RECITATIONS[w - 1] || {};
                      if (r.offWeek) {
                        return (
                          <tr key={w} className="c26-off-row">
                            <td style={{ whiteSpace: 'nowrap' }}>Week {w}</td>
                            <td colSpan={2}>Off Week</td>
                          </tr>
                        );
                      }
                      return (
                        <tr key={w}>
                          <td style={{ whiteSpace: 'nowrap', color: 'var(--text2)' }}>Week {w}</td>
                          <td>
                            {r.slides
                              ? <Link href={r.slides} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--rose)', textDecoration: 'none', fontFamily: 'var(--fm)', fontSize: '.72rem' }}>Slides →</Link>
                              : <span className="c26-soon">{r.slidesMissed ? 'Missed' : 'Coming soon'}</span>}
                          </td>
                          <td>
                            {r.notes
                              ? (
                                <Link
                                  href={r.notes}
                                  target={r.notes.startsWith('/') ? undefined : '_blank'}
                                  rel={r.notes.startsWith('/') ? undefined : 'noopener noreferrer'}
                                  style={{ color: 'var(--rose)', textDecoration: 'none', fontFamily: 'var(--fm)', fontSize: '.72rem' }}
                                >
                                  {r.notesLabel || 'PDF →'}
                                </Link>
                              )
                              : <span className="c26-soon">Coming soon</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {EXTRA_NOTES.length > 0 && (
            <div className="card" style={{ padding: '20px 22px', marginTop: '20px', borderTop: '3px solid var(--violet)' }}>
              <h4 style={{ fontSize: '1rem', marginBottom: '2px' }}>Extra topic notes</h4>
              <p style={{ fontSize: '.74rem', color: 'var(--text3)', marginBottom: '12px' }}>Supplementary notes for topics outside the regular weekly schedule.</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                {EXTRA_NOTES.map((n) => (
                  <Link
                    key={n.title}
                    href={n.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      color: 'var(--violet)', textDecoration: 'none', fontFamily: 'var(--fm)', fontSize: '.78rem',
                      border: '1px solid var(--border2)', borderRadius: '8px', padding: '8px 14px',
                    }}
                  >
                    {n.title} →
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 14-WEEK COURSE OUTLINE */}
        <div className="c26-section">
          <h3 style={{ fontSize: '1.3rem', marginBottom: '16px' }}>14-week course outline</h3>
          <div className="card" style={{ padding: '10px 4px 4px' }}>
            <div className="c26-table-scroll">
              <table className="c26-table" style={{ minWidth: '480px' }}>
                <thead><tr><th style={{ paddingLeft: '18px' }}>Week</th><th>Topics</th><th style={{ paddingRight: '18px' }}>Sections</th></tr></thead>
                <tbody>
                  {COURSE_OUTLINE.map((row) => (
                    <Fragment key={row.week}>
                      <tr>
                        <td style={{ paddingLeft: '18px', whiteSpace: 'nowrap', color: 'var(--text2)', fontFamily: 'var(--fm)', fontSize: '.76rem' }}>Wk {row.week}</td>
                        <td>{row.topics.map((t, i) => <div key={i} style={{ marginBottom: i < row.topics.length - 1 ? '3px' : 0 }}>{t}</div>)}</td>
                        <td style={{ paddingRight: '18px', whiteSpace: 'nowrap', fontFamily: 'var(--fm)', fontSize: '.72rem', color: 'var(--text3)' }}>{row.sections}</td>
                      </tr>
                      {row.mid && (
                        <tr className="c26-mid-row"><td colSpan={3}>{row.mid}</td></tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* COURSE LEARNING OUTCOMES */}
        <div className="c26-section">
          <h3 style={{ fontSize: '1.3rem', marginBottom: '16px' }}>Course learning outcomes</h3>
          <div className="c26-clo-cols">
            {CLOS.map((c, i) => (
              <div key={i} className="card" style={{ padding: '18px 20px', borderTop: `3px solid ${c.color}` }}>
                <div style={{ fontFamily: 'var(--fm)', fontSize: '.66rem', color: c.color, letterSpacing: '.1em', textTransform: 'uppercase', marginBottom: '6px' }}>CLO {i + 1}</div>
                <p style={{ fontSize: '.86rem', color: 'var(--text2)', margin: 0, lineHeight: 1.55 }}>{c.text}</p>
              </div>
            ))}
          </div>
        </div>

        {/* PRACTICE MATERIAL — points to the Fall 2025 offering */}
        <div className="c26-section">
          <div className="card" style={{ padding: '22px 24px', display: 'flex', gap: '20px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
            <div style={{ maxWidth: '580px' }}>
              <div style={{ fontFamily: 'var(--fm)', fontSize: '.66rem', color: 'var(--teal)', letterSpacing: '.1em', textTransform: 'uppercase', marginBottom: '4px' }}>Practice material</div>
              <h4 style={{ margin: '0 0 6px' }}>Looking for extra practice?</h4>
              <p style={{ margin: 0, fontSize: '.88rem', color: 'var(--text2)' }}>
                The Fall 2025 offering of Calculus I covers the same material — its lecture notes and practice quizzes are still live.
                Use it alongside this section for extra worked examples while this term's own notes go up.
              </p>
            </div>
            <Link href="/courses/calc1" className="btn btn-outline" style={{ flexShrink: 0 }}>Browse Fall 2025 notes →</Link>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '24px', borderTop: '1px solid var(--border)', flexWrap: 'wrap', gap: '12px' }}>
          <Link href="/courses/calc1" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontFamily: 'var(--fm)', fontSize: '.74rem', letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--text3)', padding: '8px 18px', border: '1px solid var(--border)', borderRadius: '8px', textDecoration: 'none' }}>
            ← Calculus I (Fall 2025)
          </Link>
          <Link href="/courses" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontFamily: 'var(--fm)', fontSize: '.74rem', letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--amber)', padding: '8px 18px', border: '1px solid rgba(232,160,32,.4)', borderRadius: '8px', background: 'rgba(232,160,32,.07)', textDecoration: 'none' }}>
            All Courses →
          </Link>
        </div>
      </div>
      </div>

      <Footer />
    </>
  );
}

// One numbered row: index, name (+ dutyTag in parens if set, e.g. "Sameer
// Altaf (Volunteer TA)"), and — when `details` is set — an office/email
// line underneath. Shared by TeamColumn (single-column card) and
// TeamSplitCard (one card, two internal columns) so both stay in sync.
function TeamRow({ person: p, index, details }) {
  return (
    <div className="c26-team-row">
      <span style={{ fontFamily: 'var(--fm)', fontSize: '.72rem', color: 'var(--text3)', flexShrink: 0, width: '20px' }}>{index + 1}.</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: '.86rem', color: 'var(--text)' }}>
          {p.name}
          {p.dutyTag && <span style={{ fontSize: '.74rem', color: 'var(--text3)', fontWeight: 400 }}> ({p.dutyTag})</span>}
        </div>
        {details && (p.office || p.email) && (
          <div style={{ fontSize: '.68rem', color: 'var(--text3)', marginTop: '2px' }}>
            {[p.office, p.email].filter(Boolean).join(' · ')}
          </div>
        )}
      </div>
    </div>
  );
}

// One compact numbered column of the Teaching Team section — used for
// Instructors and TFs, which are short enough to need only one list.
function TeamColumn({ title, accent, people, details }) {
  return (
    <div style={{ border: '1px solid var(--border)', borderRadius: '12px', padding: '14px 16px', background: 'var(--surface)', borderTop: `3px solid ${accent}` }}>
      <h4 style={{ fontFamily: 'var(--fm)', fontSize: '.68rem', letterSpacing: '.1em', textTransform: 'uppercase', color: accent, margin: '0 0 8px' }}>
        {title} {people.length > 0 && <span style={{ color: 'var(--text3)' }}>· {people.length}</span>}
      </h4>
      {people.length === 0 ? (
        <div style={{ fontSize: '.8rem', color: 'var(--text3)', padding: '6px 0' }}>None yet.</div>
      ) : (
        people.map((p, i) => <TeamRow key={p.id} person={p} index={i} details={details} />)
      )}
    </div>
  );
}

// One card, one heading, names split into 2 internal columns divided by a
// vertical rule — used for the TA list, which is long enough that a single
// column would run much taller than the Instructors/TFs column next to it.
// Numbering continues left-to-right (1..half in the left column, half+1..N
// in the right), not interleaved.
function TeamSplitCard({ title, accent, people, details }) {
  const half = Math.ceil(people.length / 2);
  const colA = people.slice(0, half);
  const colB = people.slice(half);
  return (
    <div style={{ border: '1px solid var(--border)', borderRadius: '12px', padding: '14px 16px', background: 'var(--surface)', borderTop: `3px solid ${accent}` }}>
      <h4 style={{ fontFamily: 'var(--fm)', fontSize: '.68rem', letterSpacing: '.1em', textTransform: 'uppercase', color: accent, margin: '0 0 8px' }}>
        {title} {people.length > 0 && <span style={{ color: 'var(--text3)' }}>· {people.length}</span>}
      </h4>
      {people.length === 0 ? (
        <div style={{ fontSize: '.8rem', color: 'var(--text3)', padding: '6px 0' }}>None yet.</div>
      ) : (
        <div className="c26-ta-split">
          <div style={{ paddingRight: '4px' }}>
            {colA.map((p, i) => <TeamRow key={p.id} person={p} index={i} details={details} />)}
          </div>
          <div style={{ paddingLeft: '4px' }}>
            {colB.map((p, i) => <TeamRow key={p.id} person={p} index={half + i} details={details} />)}
          </div>
        </div>
      )}
    </div>
  );
}
