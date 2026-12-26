'use client';

import { useState, useEffect, useCallback } from 'react';
import Navbar from '../../../components/Navbar';
import CourseSidebar from '../CourseSidebar';
import CourseTopBar from '../CourseTopBar';

/* ═════════════════════════════════════════════════════════════════
   MATH-101 · CALCULUS I (Non-SSE) FA26 — MARKS PORTAL
   Route: /courses/calc1-fa26/portal

   Students sign in with LUMS ID + 6-digit PIN (first visit: masked-name +
   venue check, then they set the PIN). They see Mid-1, Mid-2, Final and
   Webwork (each only once staff switch it on), expandable to question-wise
   marks, and can raise ONE concern per category — editable until staff
   reply, then locked (staff can reopen). Everything is keyed to the
   signed-in session; no one can request another student's data.
   ═════════════════════════════════════════════════════════════════ */

// Addresses petitions should be emailed to (shown copyable in the red note).
const PETITION_EMAILS = ['imran.anwar@lums.edu.pk', 'adnan.khan@lums.edu.pk', 'shoaib.khan@lums.edu.pk'];

const CATS = [
  { key: 'petition', label: 'Petition' },
  { key: 'mid1', label: 'Mid-1 marks' },
  { key: 'mid2', label: 'Mid-2 marks' },
  { key: 'final', label: 'Final marks' },
  { key: 'webwork', label: 'Webwork marks' },
  { key: 'zambeel', label: 'Marks different on Zambeel' },
  { key: 'other', label: 'Others' },
];
const PLACEHOLDER = {
  petition: 'Describe your petition…',
  zambeel: 'Which course/exam/component differs? What does Zambeel show, and what does this portal show?',
  other: 'Describe your concern…',
};
const CAT_LABEL = Object.fromEntries(CATS.map((c) => [c.key, c.label]));

const STATUS = {
  pending: { label: 'Pending', color: 'var(--amber)' },
  under_review: { label: 'Under review', color: 'var(--violet)' },
  answered: { label: 'Answered', color: 'var(--teal)' },
  resolved: { label: 'Marks updated', color: 'var(--teal)' },
  rejected: { label: 'Reviewed – no change', color: 'var(--text2)' },
};

const post = (url, body) =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }).then(async (r) => ({ status: r.status, data: await r.json().catch(() => ({})) }));

function breakdown(cat, m) {
  if (cat === 'final') {
    return {
      rows: [['Q1 · MCQs', m.mcqs, 30], ['Q2', m.q2, 15], ['Q3', m.q3, 15], ['Q4', m.q4, 20]],
      total: m.total, max: 80,
    };
  }
  const rows = [['MCQs', m.mcqs], ['Q2', m.q2], ['Q3', m.q3], ['Q4', m.q4]];
  if (m.q5 != null) rows.push(['Q5', m.q5]);
  if (m.bonus != null && m.bonus !== '' && Number(m.bonus) !== 0) rows.push(['Bonus', m.bonus]);
  return { rows, total: m.bonusTotal ?? m.total, max: null };
}

export default function PortalPage() {
  const [phase, setPhase] = useState('loading'); // loading | signin | portal
  const [me, setMe] = useState(null);

  const load = useCallback(async () => {
    const r = await fetch('/api/portal/student/me', { cache: 'no-store' });
    if (r.status === 401) { setMe(null); setPhase('signin'); return; }
    if (!r.ok) { setPhase('signin'); return; }
    setMe(await r.json());
    setPhase('portal');
  }, []);

  useEffect(() => { load(); }, [load]);

  const signOut = async () => { await post('/api/portal/student/logout'); setMe(null); setPhase('signin'); };

  return (
    <>
      <style>{`
        .pt-shell { }
        @media (min-width: 1151px) { .pt-shell { margin-left: 210px; } }
        .pt-wrap { max-width: 780px; margin: 0 auto; padding: calc(var(--nav-h) + 3px + 40px) 24px 80px; }
        .pt-card { border: 1px solid var(--border2); border-radius: var(--radius); background: var(--bg2); padding: 22px 24px; margin-bottom: 18px; }
        .pt-h { font-size: 1.05rem; margin: 0 0 4px; color: var(--text); }
        .pt-sub { font-size: .82rem; color: var(--text3); margin: 0 0 14px; }
        .pt-row { display: flex; gap: 10px; flex-wrap: wrap; }
        .pt-input, .pt-select, .pt-text {
          flex: 1; min-width: 180px; padding: 13px 15px; border-radius: 8px; border: 1px solid var(--border2);
          background: var(--bg); color: var(--text); font-family: var(--fm); font-size: 16px;
        }
        .pt-text { width: 100%; min-height: 96px; resize: vertical; font-family: var(--fb); font-size: .92rem; line-height: 1.5; box-sizing: border-box; }
        .pt-label { display: block; font-family: var(--fm); font-size: .68rem; letter-spacing: .05em; text-transform: uppercase; color: var(--text3); margin: 14px 0 6px; }
        .pt-err { margin-top: 12px; padding: 11px 14px; border-radius: 8px; background: var(--rose-lt); border: 1px solid var(--rose); color: var(--rose); font-size: .84rem; }
        .pt-ok { margin-top: 12px; padding: 11px 14px; border-radius: 8px; background: var(--teal-lt); border: 1px solid var(--teal); color: var(--teal); font-size: .84rem; }
        .pt-link { background: none; border: none; color: var(--text3); font-family: var(--fm); font-size: .74rem; text-decoration: underline; cursor: pointer; padding: 4px 0; }
        .pt-mark { border: 1px solid var(--border2); border-radius: 10px; background: var(--bg); margin-bottom: 10px; overflow: hidden; }
        .pt-mark-head { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 15px 18px; background: none; border: none; cursor: pointer; color: var(--text); text-align: left; }
        .pt-mark-title { font-weight: 700; font-size: .98rem; }
        .pt-mark-meta { font-family: var(--fm); font-size: .7rem; color: var(--text3); margin-top: 2px; }
        .pt-mark-total { font-family: var(--fm); font-size: 1.35rem; font-weight: 700; color: var(--teal); white-space: nowrap; }
        .pt-mark-total small { font-size: .72rem; color: var(--text3); font-weight: 400; }
        .pt-chev { color: var(--text3); font-size: .8rem; margin-left: 8px; }
        .pt-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 10px; padding: 0 18px 18px; }
        .pt-tile { background: var(--bg2); border: 1px solid var(--border); border-radius: 8px; padding: 10px 12px; text-align: center; }
        .pt-tile-l { font-family: var(--fm); font-size: .6rem; letter-spacing: .06em; text-transform: uppercase; color: var(--text3); margin-bottom: 3px; }
        .pt-tile-v { font-family: var(--fm); font-size: 1.1rem; font-weight: 700; color: var(--teal); }
        .pt-tile-v small { font-size: .68rem; color: var(--text3); font-weight: 400; }
        .pt-check { display: flex; align-items: center; gap: 10px; padding: 11px 14px; border: 1px solid var(--border2); border-radius: 8px; margin-bottom: 8px; cursor: pointer; font-size: .9rem; color: var(--text); background: var(--bg); }
        .pt-check.on { border-color: var(--amber); background: var(--amber-lt); }
        .pt-chip { display: inline-block; padding: 2px 10px; border-radius: 99px; font-family: var(--fm); font-size: .66rem; letter-spacing: .04em; text-transform: uppercase; border: 1px solid currentColor; }
        .pt-req { border: 1px solid var(--border2); border-radius: 10px; padding: 16px 18px; margin-bottom: 12px; background: var(--bg); }
        .pt-req-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; flex-wrap: wrap; }
        .pt-reply { margin-top: 12px; padding: 12px 14px; border-radius: 8px; background: var(--teal-lt); border-left: 3px solid var(--teal); font-size: .88rem; color: var(--text); white-space: pre-wrap; line-height: 1.55; }
        .pt-reply-by { font-family: var(--fm); font-size: .66rem; color: var(--text3); margin-top: 6px; }
        .pt-readonly { font-size: .9rem; color: var(--text2); white-space: pre-wrap; line-height: 1.55; }
        .pt-redbox { margin: 10px 0 6px; padding: 14px 16px; border-radius: 8px; background: rgba(224,60,60,.14); border: 2px solid #e03c3c; color: #ff8a8a; font-size: .88rem; font-weight: 700; line-height: 1.5; }
        @media (max-width: 560px) {
          .pt-wrap { padding-left: 14px; padding-right: 14px; }
          .pt-card { padding: 18px 16px; }
          .pt-input, .pt-select { min-width: 0; width: 100%; }
          .pt-row > .btn { width: 100%; }
          .pt-mark-head { padding: 13px 14px; }
          .pt-grid { padding: 0 14px 14px; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); }
          .pt-req { padding: 14px; }
        }
        [data-theme="light"] .pt-redbox { color: #b01818; background: rgba(224,60,60,.09); }
      `}</style>

      <Navbar activePage="courses" />
      <CourseTopBar />
      <CourseSidebar active="portal" />

      <div className="pt-shell">
        <div className="pt-wrap">
          <span className="eyebrow">MATH 101 · Non-SSE Section · Fall 2026</span>
          <h1 style={{ fontSize: 'clamp(1.8rem,4vw,2.6rem)', margin: '6px 0 24px' }}>Marks Portal</h1>

          {phase === 'loading' && <div className="pt-card"><p className="pt-sub" style={{ margin: 0 }}>Loading…</p></div>}
          {phase === 'signin' && <SignIn onDone={load} />}
          {phase === 'portal' && me && <Portal me={me} reload={load} signOut={signOut} />}
        </div>
      </div>
    </>
  );
}

/* ─── sign-in: ID → (verify + set PIN) | PIN ─────────────────────── */
function SignIn({ onDone }) {
  const [stage, setStage] = useState('id'); // id | verify | pin
  const [studentId, setStudentId] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState(null);
  const [nameGuess, setNameGuess] = useState('');
  const [venueGuess, setVenueGuess] = useState('');
  const [pin, setPin] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');

  const digits = (setter) => (e) => setter(e.target.value.replace(/\D/g, '').slice(0, 6));

  const start = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const { data } = await post('/api/portal/student/lookup-start', { studentId });
      if (!data.found) setErr(data.error || 'Not found.');
      else if (data.stage === 'pin') setStage('pin');
      else { setInfo(data); setStage('verify'); }
    } catch { setErr('Something went wrong — try again.'); } finally { setBusy(false); }
  };

  const verify = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const { data } = await post('/api/portal/student/verify-and-set-pin', { studentId, nameGuess, venueGuess, pin, pinConfirm });
      if (data.ok) { onDone(); return; }
      setErr(data.error || 'Could not verify.');
      const again = await post('/api/portal/student/lookup-start', { studentId });
      if (!again.data.found) { setErr(again.data.error || data.error); setStage('id'); }
      else if (again.data.stage === 'verify') setInfo(again.data);
    } catch { setErr('Something went wrong — try again.'); } finally { setBusy(false); }
  };

  const login = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const { data } = await post('/api/portal/student/login', { studentId, pin });
      if (data.ok) { onDone(); return; }
      setErr(data.error || 'Incorrect PIN.');
    } catch { setErr('Something went wrong — try again.'); } finally { setBusy(false); }
  };

  const restart = () => { setStage('id'); setErr(''); setPin(''); setPinConfirm(''); setNameGuess(''); setVenueGuess(''); setInfo(null); };

  return (
    <div className="pt-card">
      <h2 className="pt-h">Sign in</h2>
      <p className="pt-sub">See your marks and raise a concern. Use your LUMS ID and your 6-digit PIN.</p>

      {stage === 'id' && (
        <form onSubmit={start} className="pt-row">
          <input className="pt-input" value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="Your LUMS ID — 8 digits or 20XX-XX-XXXX" inputMode="numeric" />
          <button className="btn" type="submit" disabled={busy || !studentId.trim()} style={{ padding: '12px 24px', fontSize: '.82rem' }}>{busy ? 'Checking…' : 'Continue'}</button>
        </form>
      )}

      {stage === 'pin' && (
        <form onSubmit={login} className="pt-row">
          <input className="pt-input" value={pin} onChange={digits(setPin)} placeholder="Your 6-digit PIN" inputMode="numeric" type="password" autoComplete="current-password" autoFocus />
          <button className="btn" type="submit" disabled={busy || pin.length !== 6} style={{ padding: '12px 24px', fontSize: '.82rem' }}>{busy ? 'Signing in…' : 'Sign in'}</button>
          <div style={{ width: '100%', fontSize: '.74rem', color: 'var(--text3)' }}>Forgot your PIN? Ask your TF to reset it.</div>
        </form>
      )}

      {stage === 'verify' && info && (
        <form onSubmit={verify}>
          <div style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--text)', letterSpacing: '.02em' }}>{info.maskedName}</div>
          <p className="pt-sub" style={{ marginTop: '6px' }}>
            First visit: complete your name above (just the missing part) and pick your venue to prove it's you.
            {typeof info.attemptsLeft === 'number' && ` ${info.attemptsLeft} attempt${info.attemptsLeft === 1 ? '' : 's'} left.`}
          </p>
          <label className="pt-label">Missing part of your name</label>
          <input className="pt-input" style={{ width: '100%', boxSizing: 'border-box' }} value={nameGuess} onChange={(e) => setNameGuess(e.target.value)} required />
          <label className="pt-label">Your venue (from your most recent exam)</label>
          <select className="pt-select" style={{ width: '100%' }} value={venueGuess} onChange={(e) => setVenueGuess(e.target.value)} required>
            <option value="" disabled>Select your venue…</option>
            {info.venues.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
          <label className="pt-label">Choose a 6-digit PIN (you'll use it every time)</label>
          <div className="pt-row">
            <input className="pt-input" value={pin} onChange={digits(setPin)} placeholder="New PIN" inputMode="numeric" type="password" autoComplete="new-password" required />
            <input className="pt-input" value={pinConfirm} onChange={digits(setPinConfirm)} placeholder="Confirm PIN" inputMode="numeric" type="password" autoComplete="new-password" required />
          </div>
          <button className="btn" type="submit" disabled={busy} style={{ marginTop: '16px', padding: '12px 24px', fontSize: '.82rem' }}>{busy ? 'Verifying…' : 'Verify & set PIN'}</button>
        </form>
      )}

      {err && <div className="pt-err">{err}</div>}
      {stage !== 'id' && <div><button type="button" className="pt-link" onClick={restart}>Start over</button></div>}
    </div>
  );
}

/* ─── signed in ──────────────────────────────────────────────────── */
function Portal({ me, reload, signOut }) {
  const markCats = ['mid1', 'mid2', 'final', 'webwork'].filter((c) => me.visible[c]);
  return (
    <>
      <div className="pt-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text)' }}>{me.name || 'Student'}</div>
          <div style={{ fontFamily: 'var(--fm)', fontSize: '.74rem', color: 'var(--text3)', marginTop: '2px' }}>
            ID {me.roll}{me.section ? ` · Section ${me.section}` : ''}
          </div>
        </div>
        <button type="button" className="pt-link" onClick={signOut}>Sign out</button>
      </div>

      <div className="pt-card">
        <h2 className="pt-h">Your marks</h2>
        <p className="pt-sub">Tap a card to see question-wise marks.</p>
        {markCats.length === 0 && <p className="pt-sub" style={{ margin: 0 }}>No marks have been released yet — check back soon.</p>}
        {markCats.map((c) => <MarkCard key={c} cat={c} data={me.marks[c]} />)}
      </div>

      <Concerns me={me} reload={reload} />
    </>
  );
}

function MarkCard({ cat, data }) {
  const [open, setOpen] = useState(false);
  const title = CAT_LABEL[cat].replace(' marks', '');

  if (!data) {
    return (
      <div className="pt-mark"><div className="pt-mark-head" style={{ cursor: 'default' }}>
        <div><div className="pt-mark-title">{title}</div><div className="pt-mark-meta">No marks on record for your ID</div></div>
      </div></div>
    );
  }
  if (cat === 'webwork') {
    return (
      <div className="pt-mark"><div className="pt-mark-head" style={{ cursor: 'default' }}>
        <div><div className="pt-mark-title">Webwork</div><div className="pt-mark-meta">Overall score</div></div>
        <div className="pt-mark-total">{Number(data.total).toFixed(2).replace(/\.?0+$/, '')} <small>/ 10</small></div>
      </div></div>
    );
  }
  const b = breakdown(cat, data);
  return (
    <div className="pt-mark">
      <button type="button" className="pt-mark-head" onClick={() => setOpen((o) => !o)}>
        <div>
          <div className="pt-mark-title">{title}</div>
          <div className="pt-mark-meta">Section {data.section} · {data.venue}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <div className="pt-mark-total">{b.total ?? '—'}{b.max ? <small> / {b.max}</small> : null}</div>
          <span className="pt-chev">{open ? '▾' : '▸'}</span>
        </div>
      </button>
      {open && (
        <div className="pt-grid">
          {b.rows.map(([label, val, max]) => (
            <div className="pt-tile" key={label}>
              <div className="pt-tile-l">{label}</div>
              <div className="pt-tile-v">{val ?? '—'}{max ? <small> / {max}</small> : null}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── concerns: new form + existing entries ──────────────────────── */
function Concerns({ me, reload }) {
  const existing = Object.fromEntries(me.requests.map((r) => [r.category, r]));
  const closed = me.closedCategories || [];
  const available = CATS.filter((c) => !existing[c.key] && !closed.includes(c.key) && (c.key in me.visible ? me.visible[c.key] : true));

  const [ticked, setTicked] = useState({});
  const [texts, setTexts] = useState({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const send = async (entries) => {
    setBusy(true); setMsg({ type: '', text: '' });
    try {
      const { status, data } = await post('/api/portal/student/requests', { entries });
      if (status === 401) { setMsg({ type: 'err', text: 'Your session expired — please sign in again.' }); return false; }
      if (data.error) { setMsg({ type: 'err', text: data.error }); return false; }
      const failed = (data.results || []).filter((r) => !r.ok);
      if (failed.length) setMsg({ type: 'err', text: failed.map((f) => `${CAT_LABEL[f.category] || f.category}: ${f.error}`).join(' · ') });
      else setMsg({ type: 'ok', text: 'Saved.' });
      await reload();
      return !failed.length;
    } catch { setMsg({ type: 'err', text: 'Something went wrong — try again.' }); return false; } finally { setBusy(false); }
  };

  const submitNew = async (e) => {
    e.preventDefault();
    const entries = available.filter((c) => ticked[c.key]).map((c) => ({ category: c.key, message: texts[c.key] || '' }));
    if (!entries.length) { setMsg({ type: 'err', text: 'Tick at least one category.' }); return; }
    if (entries.some((x) => !x.message.trim())) { setMsg({ type: 'err', text: 'Write something for every ticked category.' }); return; }
    if (await send(entries)) { setTicked({}); setTexts({}); }
  };

  const filed = CATS.filter((c) => existing[c.key]);

  return (
    <>
      <div className="pt-card">
        <h2 className="pt-h">Raise a concern</h2>
        <p className="pt-sub">
          Think a mark is wrong, or have a petition? Tick every category that applies and describe it.
          You can file <strong>one entry per category</strong>, and edit it until staff reply.
        </p>

        {!me.requestsOpen && <div className="pt-err" style={{ marginTop: 0 }}>The concerns window is closed — no new entries or edits right now.</div>}

        {me.requestsOpen && available.length === 0 && (
          <p className="pt-sub" style={{ margin: 0 }}>There's nothing more you can file right now. Any entries you've already made are listed below.</p>
        )}

        {me.requestsOpen && available.length > 0 && (
          <form onSubmit={submitNew}>
            {available.map((c) => (
              <div key={c.key}>
                <label className={`pt-check${ticked[c.key] ? ' on' : ''}`}>
                  <input type="checkbox" checked={!!ticked[c.key]} onChange={(e) => setTicked((t) => ({ ...t, [c.key]: e.target.checked }))} />
                  {c.label}
                </label>
                {ticked[c.key] && (
                  <div style={{ margin: '-2px 0 14px' }}>
                    {c.key === 'petition' && <PetitionNote />}
                    <textarea
                      className="pt-text" maxLength={2000} value={texts[c.key] || ''}
                      onChange={(e) => setTexts((t) => ({ ...t, [c.key]: e.target.value }))}
                      placeholder={PLACEHOLDER[c.key] || `What looks wrong with your ${c.label.toLowerCase()}? Mention the question number and what you expected.`}
                    />
                  </div>
                )}
              </div>
            ))}
            <button className="btn" type="submit" disabled={busy} style={{ marginTop: '6px', padding: '12px 26px', fontSize: '.82rem' }}>{busy ? 'Submitting…' : 'Submit'}</button>
          </form>
        )}
        {msg.text && <div className={msg.type === 'ok' ? 'pt-ok' : 'pt-err'}>{msg.text}</div>}
      </div>

      {filed.length > 0 && (
        <div className="pt-card">
          <h2 className="pt-h">Your entries</h2>
          <p className="pt-sub">Each category is tracked separately. Replies from staff appear here.</p>
          {filed.map((c) => <EntryCard key={c.key} cat={c} req={existing[c.key]} open={me.requestsOpen && !closed.includes(c.key)} send={send} busy={busy} />)}
        </div>
      )}
    </>
  );
}

function PetitionNote() {
  const [copied, setCopied] = useState('');
  const copy = async (text, key) => {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); } catch {} document.body.removeChild(t);
    }
    setCopied(key); setTimeout(() => setCopied((c) => (c === key ? '' : c)), 1500);
  };
  return (
    <div className="pt-redbox">
      ⚠ IMPORTANT: Also email your petition (with any supporting documents) to the instructors below so we can verify it.
      A petition filed here without the email cannot be processed.
      <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px', fontWeight: 400 }}>
        {PETITION_EMAILS.map((em) => (
          <div key={em} style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <a href={`mailto:${em}`} style={{ color: 'inherit', textDecoration: 'underline', fontFamily: 'var(--fm)', fontSize: '.84rem', userSelect: 'all' }}>{em}</a>
            <button type="button" onClick={() => copy(em, em)} style={{ background: 'none', border: '1px solid currentColor', color: 'inherit', borderRadius: '6px', padding: '2px 10px', fontSize: '.7rem', cursor: 'pointer', fontFamily: 'var(--fm)' }}>
              {copied === em ? 'Copied ✓' : 'Copy'}
            </button>
          </div>
        ))}
        <div>
          <button type="button" onClick={() => copy(PETITION_EMAILS.join(', '), 'all')} style={{ background: 'none', border: '1px solid currentColor', color: 'inherit', borderRadius: '6px', padding: '3px 12px', fontSize: '.72rem', cursor: 'pointer', fontFamily: 'var(--fm)' }}>
            {copied === 'all' ? 'Copied ✓' : 'Copy all three'}
          </button>
        </div>
      </div>
    </div>
  );
}

function EntryCard({ cat, req, open, send, busy }) {
  const [text, setText] = useState(req.message);
  useEffect(() => { setText(req.message); }, [req.message]);
  const st = STATUS[req.status] || STATUS.pending;
  const editable = open && !req.locked;
  const dirty = text.trim() !== req.message.trim();

  return (
    <div className="pt-req">
      <div className="pt-req-head">
        <strong style={{ color: 'var(--text)' }}>{cat.label}</strong>
        <span className="pt-chip" style={{ color: st.color }}>{st.label}</span>
      </div>
      {cat.key === 'petition' && <PetitionNote />}
      {editable ? (
        <>
          <textarea className="pt-text" maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '8px' }}>
            <button className="btn" type="button" disabled={busy || !dirty || !text.trim()} onClick={() => send([{ category: cat.key, message: text }])} style={{ padding: '9px 18px', fontSize: '.76rem' }}>
              Save changes
            </button>
            <span style={{ fontSize: '.72rem', color: 'var(--text3)' }}>You can edit this until staff reply.</span>
          </div>
        </>
      ) : (
        <>
          <div className="pt-readonly">{req.message}</div>
          <div style={{ fontSize: '.72rem', color: 'var(--text3)', marginTop: '8px' }}>
            {req.locked ? 'Staff have replied — this entry is locked.' : 'Concerns for this category are now closed.'}
          </div>
        </>
      )}
      {req.admin_reply && (
        <div className="pt-reply">
          {req.admin_reply}
          <div className="pt-reply-by">— {req.replied_by || 'Staff'}{req.replied_at ? ` · ${new Date(req.replied_at).toLocaleString()}` : ''}</div>
        </div>
      )}
    </div>
  );
}
