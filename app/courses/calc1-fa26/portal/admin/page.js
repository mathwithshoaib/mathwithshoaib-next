'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';

/* ═════════════════════════════════════════════════════════════════
   MARKS PORTAL — STAFF PAGE   Route: /courses/calc1-fa26/portal/admin

   Own username + password login (accounts live in the portal_admins
   table; see scripts/create-portal-admin.mjs). Deliberately separate from
   the crowded schedule admin panel. Two tabs:
     Concerns — filter by category (multi-select) / status / ID, open one,
                see the student's actual marks beside it, reply, reopen,
                or correct a mark (all logged).
     Settings — what students can see, open/close the concerns window,
                Webwork CSV import, recent activity log.
   ═════════════════════════════════════════════════════════════════ */

const CATS = [
  { key: 'petition', label: 'Petitions' },
  { key: 'mid1', label: 'Mid-1' },
  { key: 'mid2', label: 'Mid-2' },
  { key: 'final', label: 'Final' },
  { key: 'webwork', label: 'Webwork' },
  { key: 'zambeel', label: 'Zambeel' },
  { key: 'other', label: 'Others' },
];
const CAT_LABEL = { petition: 'Petition', mid1: 'Mid-1 marks', mid2: 'Mid-2 marks', final: 'Final marks', webwork: 'Webwork marks', zambeel: 'Marks different on Zambeel', other: 'Others' };
const STATUS = {
  pending: { label: 'Pending', color: 'var(--amber)' },
  under_review: { label: 'Under review', color: 'var(--violet)' },
  answered: { label: 'Answered', color: 'var(--teal)' },
  resolved: { label: 'Marks updated', color: 'var(--teal)' },
  rejected: { label: 'Reviewed – no change', color: 'var(--text2)' },
};
const FIELDS = {
  mid: [['mcqs', 'MCQs'], ['q2', 'Q2'], ['q3', 'Q3'], ['q4', 'Q4'], ['q5', 'Q5'], ['bonus', 'Bonus'], ['bonusTotal', 'Bonus total'], ['total', 'Total']],
  final: [['mcqs', 'Q1 MCQs /30'], ['q2', 'Q2 /15'], ['q3', 'Q3 /15'], ['q4', 'Q4 /20'], ['total', 'Total /80']],
  webwork: [['total', 'Total /10']],
};
const fieldsFor = (cat) => (cat === 'final' ? FIELDS.final : cat === 'webwork' ? FIELDS.webwork : FIELDS.mid);

async function api(url, opts = {}) {
  const res = await fetch(url, { ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) }, body: opts.body ? JSON.stringify(opts.body) : undefined, cache: 'no-store' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.error || `Error ${res.status}`); e.status = res.status; throw e; }
  return data;
}

const when = (t) => (t ? new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '');

export default function PortalAdminPage() {
  const [admin, setAdmin] = useState(undefined); // undefined loading | null signed out | {…}
  const [settings, setSettings] = useState(null);
  const [tab, setTab] = useState('concerns');

  const loadMe = useCallback(async () => {
    try { const d = await api('/api/portal/admin/me'); setAdmin(d.admin); setSettings(d.settings); }
    catch { setAdmin(null); }
  }, []);
  useEffect(() => { loadMe(); }, [loadMe]);

  const signOut = async () => { await api('/api/portal/admin/logout', { method: 'POST' }); setAdmin(null); };

  return (
    <div className="pa">
      <style>{`
        .pa { min-height: 100vh; background: var(--bg); color: var(--text); font-family: var(--fb); }
        .pa * { box-sizing: border-box; }
        .pa-top { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 14px 24px; border-bottom: 1px solid var(--border); flex-wrap: wrap; }
        .pa-brand { font-weight: 700; font-size: 1rem; }
        .pa-brand span { color: var(--text3); font-weight: 400; margin-left: 8px; font-size: .82rem; }
        .pa-tabs { display: flex; gap: 4px; }
        .pa-tab { background: none; border: none; color: var(--text3); padding: 7px 14px; border-radius: 7px; cursor: pointer; font-size: .84rem; font-family: var(--fb); }
        .pa-tab.on { background: var(--bg2); color: var(--text); font-weight: 600; }
        .pa-who { font-size: .8rem; color: var(--text3); display: flex; gap: 14px; align-items: center; }
        .pa-link { background: none; border: none; color: var(--text3); text-decoration: underline; cursor: pointer; font-size: .78rem; font-family: var(--fb); padding: 0; }
        .pa-body { display: grid; grid-template-columns: 210px 340px 1fr; min-height: calc(100vh - 62px); }
        .pa-rail { border-right: 1px solid var(--border); padding: 20px 16px; }
        .pa-list { border-right: 1px solid var(--border); overflow-y: auto; max-height: calc(100vh - 62px); }
        .pa-detail { padding: 26px 30px; max-width: 820px; }
        .pa-h { font-size: .66rem; font-family: var(--fm); letter-spacing: .09em; text-transform: uppercase; color: var(--text3); margin: 0 0 10px; }
        .pa-cat { display: flex; align-items: center; gap: 9px; padding: 8px 8px; border-radius: 7px; cursor: pointer; font-size: .86rem; }
        .pa-cat:hover { background: var(--bg2); }
        .pa-cat .n { margin-left: auto; font-family: var(--fm); font-size: .7rem; color: var(--text3); }
        .pa-cat .n b { color: var(--amber); font-weight: 600; }
        .pa-in, .pa-sel, .pa-ta { width: 100%; padding: 9px 11px; border-radius: 7px; border: 1px solid var(--border2); background: var(--bg2); color: var(--text); font-size: .85rem; font-family: var(--fb); }
        .pa-ta { min-height: 110px; resize: vertical; line-height: 1.5; }
        .pa-item { padding: 13px 16px; border-bottom: 1px solid var(--border); cursor: pointer; }
        .pa-item:hover { background: var(--bg2); }
        .pa-item.on { background: var(--bg2); box-shadow: inset 3px 0 0 var(--amber); }
        .pa-item .t { display: flex; justify-content: space-between; gap: 8px; font-size: .86rem; font-weight: 600; }
        .pa-item .s { font-size: .74rem; color: var(--text3); margin-top: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .pa-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; margin-right: 7px; }
        .pa-chip { display: inline-block; padding: 2px 10px; border-radius: 99px; font-family: var(--fm); font-size: .64rem; letter-spacing: .04em; text-transform: uppercase; border: 1px solid currentColor; }
        .pa-sec { margin-bottom: 28px; }
        .pa-box { background: var(--bg2); border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; font-size: .9rem; line-height: 1.55; white-space: pre-wrap; }
        .pa-btn { padding: 8px 16px; border-radius: 7px; border: 1px solid var(--amber); background: var(--amber); color: #1a1a1a; font-weight: 600; font-size: .8rem; cursor: pointer; font-family: var(--fb); }
        .pa-btn.ghost { background: none; color: var(--text2); border-color: var(--border2); }
        .pa-btn:disabled { opacity: .5; cursor: default; }
        .pa-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 10px; }
        .pa-grid label { font-family: var(--fm); font-size: .6rem; letter-spacing: .05em; text-transform: uppercase; color: var(--text3); display: block; margin-bottom: 4px; }
        .pa-msg { padding: 9px 13px; border-radius: 7px; font-size: .82rem; margin: 10px 0; }
        .pa-msg.err { background: var(--rose-lt); color: var(--rose); border: 1px solid var(--rose); }
        .pa-msg.ok { background: var(--teal-lt); color: var(--teal); border: 1px solid var(--teal); }
        .pa-empty { padding: 60px 24px; color: var(--text3); font-size: .88rem; text-align: center; }
        .pa-wide { padding: 28px 30px; max-width: 760px; }
        .pa-sw { display: flex; align-items: center; justify-content: space-between; padding: 11px 0; border-bottom: 1px solid var(--border); font-size: .88rem; }
        .pa-log td { padding: 6px 10px 6px 0; font-size: .78rem; border-bottom: 1px solid var(--border); vertical-align: top; color: var(--text2); }
        @media (max-width: 1000px) {
          .pa-body { grid-template-columns: 1fr; }
          .pa-rail, .pa-list { border-right: none; border-bottom: 1px solid var(--border); max-height: none; }
          .pa-detail { padding: 20px 18px; }
        }
      `}</style>

      <div className="pa-top">
        <div className="pa-brand">Marks Portal<span>Staff · MATH 101 FA26</span></div>
        {admin && (
          <>
            <div className="pa-tabs">
              <button className={`pa-tab${tab === 'concerns' ? ' on' : ''}`} onClick={() => setTab('concerns')}>Concerns</button>
              <button className={`pa-tab${tab === 'settings' ? ' on' : ''}`} onClick={() => setTab('settings')}>Settings &amp; data</button>
            </div>
            <div className="pa-who">{admin.displayName}<button className="pa-link" onClick={signOut}>Sign out</button></div>
          </>
        )}
        {!admin && <Link href="/courses/calc1-fa26" className="pa-link">← Course site</Link>}
      </div>

      {admin === undefined && <div className="pa-empty">Loading…</div>}
      {admin === null && <Login onDone={loadMe} />}
      {admin && tab === 'concerns' && <Concerns onAuthLost={() => setAdmin(null)} />}
      {admin && tab === 'settings' && settings && <SettingsTab settings={settings} reload={loadMe} onAuthLost={() => setAdmin(null)} />}
    </div>
  );
}

/* ─── login ──────────────────────────────────────────────────────── */
function Login({ onDone }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await api('/api/portal/admin/login', { method: 'POST', body: { username, password } }); await onDone(); }
    catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} style={{ maxWidth: 340, margin: '90px auto', padding: '0 20px' }}>
      <h1 style={{ fontSize: '1.3rem', margin: '0 0 4px' }}>Staff sign in</h1>
      <p style={{ fontSize: '.82rem', color: 'var(--text3)', margin: '0 0 22px' }}>Instructors and TFs only.</p>
      <label className="pa-h">Username</label>
      <input className="pa-in" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus />
      <label className="pa-h" style={{ marginTop: 14 }}>Password</label>
      <input className="pa-in" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
      {err && <div className="pa-msg err">{err}</div>}
      <button className="pa-btn" style={{ marginTop: 18, width: '100%' }} disabled={busy || !username || !password}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  );
}

/* ─── concerns: rail | list | detail ─────────────────────────────── */
function Concerns({ onAuthLost }) {
  const [cats, setCats] = useState({});          // {mid1: true, …} — none ticked = all
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [data, setData] = useState({ requests: [], counts: {} });
  const [selId, setSelId] = useState(null);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const on = Object.keys(cats).filter((k) => cats[k]);
    const qs = new URLSearchParams({ cats: on.join(','), status, q });
    try { setData(await api(`/api/portal/admin/requests?${qs}`)); setErr(''); }
    catch (ex) { if (ex.status === 401) onAuthLost(); else setErr(ex.message); }
  }, [cats, status, q, onAuthLost]);

  useEffect(() => { const t = setTimeout(load, q ? 250 : 0); return () => clearTimeout(t); }, [load, q]);

  const sel = data.requests.find((r) => r.id === selId) || null;

  return (
    <div className="pa-body">
      <aside className="pa-rail">
        <div className="pa-h">Category</div>
        {CATS.map((c) => {
          const n = data.counts[c.key] || { total: 0, pending: 0 };
          return (
            <label key={c.key} className="pa-cat">
              <input type="checkbox" checked={!!cats[c.key]} onChange={(e) => setCats((s) => ({ ...s, [c.key]: e.target.checked }))} />
              {c.label}
              <span className="n">{n.pending > 0 && <b>{n.pending}</b>}{n.pending > 0 ? ' / ' : ''}{n.total}</span>
            </label>
          );
        })}
        <div style={{ fontSize: '.7rem', color: 'var(--text3)', margin: '6px 8px 20px' }}>Tick several to combine. None ticked shows all.</div>

        <div className="pa-h">Status</div>
        <select className="pa-sel" value={status} onChange={(e) => setStatus(e.target.value)} style={{ marginBottom: 20 }}>
          <option value="">All</option>
          {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>

        <div className="pa-h">Search</div>
        <input className="pa-in" placeholder="ID or name" value={q} onChange={(e) => setQ(e.target.value)} />
      </aside>

      <section className="pa-list">
        {err && <div className="pa-msg err" style={{ margin: 12 }}>{err}</div>}
        {data.requests.length === 0 && !err && <div className="pa-empty">No concerns match.</div>}
        {data.requests.map((r) => (
          <div key={r.id} className={`pa-item${r.id === selId ? ' on' : ''}`} onClick={() => setSelId(r.id)}>
            <div className="t">
              <span><span className="pa-dot" style={{ background: STATUS[r.status].color }} />{r.student_name || r.roll_number}</span>
              <span style={{ fontWeight: 400, fontSize: '.72rem', color: 'var(--text3)' }}>{CAT_LABEL[r.category].replace(' marks', '')}</span>
            </div>
            <div className="s">{r.roll_number} · {r.message}</div>
          </div>
        ))}
      </section>

      <section className="pa-detail">
        {!sel ? <div className="pa-empty">Select a concern to view it.</div> : <Detail key={sel.id} req={sel} refresh={load} onAuthLost={onAuthLost} />}
      </section>
    </div>
  );
}

function Detail({ req, refresh, onAuthLost }) {
  const [stud, setStud] = useState(null);
  const [status, setStatus] = useState(req.status);
  const [reply, setReply] = useState(req.admin_reply || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [edits, setEdits] = useState({});
  const isMarkCat = ['mid1', 'mid2', 'final', 'webwork'].includes(req.category);
  // Petition / Zambeel / Others aren't tied to one exam, so staff pick which marks to correct.
  const [pick, setPick] = useState('final');
  const target = isMarkCat ? req.category : pick;

  const fail = (ex) => { if (ex.status === 401) onAuthLost(); else setMsg({ type: 'err', text: ex.message }); };

  const loadStudent = useCallback(async () => {
    try { setStud(await api(`/api/portal/admin/student?roll=${req.roll_number}`)); } catch (ex) { fail(ex); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [req.roll_number]);
  useEffect(() => { loadStudent(); }, [loadStudent]);

  const save = async () => {
    setBusy(true); setMsg({ type: '', text: '' });
    try { await api(`/api/portal/admin/requests/${req.id}`, { method: 'PATCH', body: { action: 'save', status, reply } }); setMsg({ type: 'ok', text: 'Saved.' }); await refresh(); }
    catch (ex) { fail(ex); } finally { setBusy(false); }
  };
  const reopen = async () => {
    setBusy(true); setMsg({ type: '', text: '' });
    try { await api(`/api/portal/admin/requests/${req.id}`, { method: 'PATCH', body: { action: 'reopen' } }); setStatus('pending'); setMsg({ type: 'ok', text: 'Reopened — the student can edit again.' }); await refresh(); }
    catch (ex) { fail(ex); } finally { setBusy(false); }
  };
  const saveMarks = async () => {
    if (!Object.keys(edits).length) return;
    setBusy(true); setMsg({ type: '', text: '' });
    try {
      await api('/api/portal/admin/marks', { method: 'PATCH', body: { roll: req.roll_number, category: target, changes: edits } });
      setEdits({}); setMsg({ type: 'ok', text: 'Marks corrected (logged).' }); await loadStudent();
    } catch (ex) { fail(ex); } finally { setBusy(false); }
  };

  const m = stud?.marks?.[target];

  // Replacement suggestion for a petition: Mid-1 ← Mid-2 marks, Mid-2 ← Mid-1
  // marks, Final ← average of the two midterm totals. Only FILLS the boxes
  // (amber = unsaved); nothing is written until "Correct marks" is clicked.
  const mt = (c) => { const x = stud?.marks?.[c]; return x ? Number(x.bonusTotal ?? x.total) : NaN; };
  const suggestion = (() => {
    if (!stud || !m) return null;
    if (target === 'mid1' && stud.marks.mid2) return { label: 'Suggest: use Mid-2 marks', fill: () => {
      const o = stud.marks.mid2; const n = {};
      for (const [k] of FIELDS.mid) { const v = o[k] ?? ''; if (String(v) !== String(m[k] ?? '')) n[k] = String(v); }
      return n; } };
    if (target === 'mid2' && stud.marks.mid1) return { label: 'Suggest: use Mid-1 marks', fill: () => {
      const o = stud.marks.mid1; const n = {};
      for (const [k] of FIELDS.mid) { const v = o[k] ?? ''; if (String(v) !== String(m[k] ?? '')) n[k] = String(v); }
      return n; } };
    if (target === 'final' && Number.isFinite(mt('mid1')) && Number.isFinite(mt('mid2'))) return { label: 'Suggest: average of Mid-1 & Mid-2', fill: () => {
      const avg = String(Math.round(((mt('mid1') + mt('mid2')) / 2) * 100) / 100);
      return String(m.total ?? '') === avg ? {} : { total: avg }; } };
    return null;
  })();

  return (
    <>
      <div className="pa-sec">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <h2 style={{ fontSize: '1.2rem', margin: 0 }}>{req.student_name || req.roll_number}</h2>
          <span className="pa-chip" style={{ color: STATUS[req.status].color }}>{STATUS[req.status].label}</span>
          {req.locked && <span className="pa-chip" style={{ color: 'var(--text3)' }}>Locked</span>}
        </div>
        <div style={{ fontSize: '.78rem', color: 'var(--text3)', marginTop: 5, fontFamily: 'var(--fm)' }}>
          {req.roll_number} · {CAT_LABEL[req.category]} · filed {when(req.created_at)}{req.updated_at !== req.created_at ? ` · edited ${when(req.updated_at)}` : ''}
        </div>
      </div>

      <div className="pa-sec">
        <div className="pa-h">Student's message</div>
        <div className="pa-box">{req.message}</div>
      </div>

      <div className="pa-sec">
        <div className="pa-h">{isMarkCat ? `Recorded marks — ${CAT_LABEL[req.category]}` : 'Recorded marks — pick which to view or correct'}</div>
        {!isMarkCat && (
          <div style={{ display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
            {['mid1', 'mid2', 'final', 'webwork'].map((c) => (
              <button key={c} type="button" className={`pa-btn${pick === c ? '' : ' ghost'}`} style={{ padding: '5px 13px', fontSize: '.76rem' }}
                onClick={() => { setPick(c); setEdits({}); setMsg({ type: '', text: '' }); }}>
                {CAT_LABEL[c].replace(' marks', '')}
                {stud?.marks?.[c] ? ` · ${c === 'webwork' ? stud.marks[c].total : (stud.marks[c].bonusTotal ?? stud.marks[c].total)}` : ''}
              </button>
            ))}
          </div>
        )}
        {!stud && <div style={{ fontSize: '.84rem', color: 'var(--text3)' }}>Loading…</div>}
        {stud && !m && <div style={{ fontSize: '.84rem', color: 'var(--rose)' }}>No marks on record for this student in {CAT_LABEL[target]}. (Add a missing row through the exam-results importer.)</div>}
        {m && (
          <>
            <div className="pa-grid">
              {fieldsFor(target).map(([k, label]) => {
                const cur = m[k] ?? '';
                return (
                  <div key={k}>
                    <label>{label}</label>
                    <input className="pa-in" value={edits[k] ?? cur} placeholder="—" onChange={(e) => {
                      const v = e.target.value;
                      setEdits((st) => { const n = { ...st }; if (String(v) === String(cur)) delete n[k]; else n[k] = v; return n; });
                    }} style={edits[k] !== undefined ? { borderColor: 'var(--amber)' } : undefined} />
                  </div>
                );
              })}
            </div>
            <div style={{ marginTop: 12, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              {suggestion && <button className="pa-btn ghost" type="button" disabled={busy} onClick={() => { setEdits(suggestion.fill()); setMsg({ type: 'ok', text: 'Suggested marks filled in — review them, then click Correct marks to save.' }); }}>{suggestion.label}</button>}
              <button className="pa-btn ghost" disabled={busy || !Object.keys(edits).length} onClick={saveMarks}>Correct marks</button>
              <span style={{ fontSize: '.72rem', color: 'var(--text3)' }}>Edits go straight to the database and are logged with old → new values. Totals are not recalculated — edit Total too.</span>
            </div>
          </>
        )}
      </div>

      <div className="pa-sec">
        <div className="pa-h">Your reply</div>
        <textarea className="pa-ta" value={reply} onChange={(e) => setReply(e.target.value)} maxLength={2000} placeholder="Visible to the student. Writing a reply (or choosing a closing status: Answered, Marks updated, Reviewed – no change) locks their entry." />
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 10, flexWrap: 'wrap' }}>
          <select className="pa-sel" style={{ width: 160 }} value={status} onChange={(e) => setStatus(e.target.value)}>
            {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <button className="pa-btn" disabled={busy} onClick={save}>Save reply</button>
          {req.locked && <button className="pa-btn ghost" disabled={busy} onClick={reopen}>Reopen for student</button>}
        </div>
        {req.replied_at && <div style={{ fontSize: '.72rem', color: 'var(--text3)', marginTop: 8 }}>Last reply by {req.replied_by} · {when(req.replied_at)}</div>}
        {msg.text && <div className={`pa-msg ${msg.type}`}>{msg.text}</div>}
      </div>
    </>
  );
}

/* ─── settings & data ────────────────────────────────────────────── */
function SettingsTab({ settings, reload, onAuthLost }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [file, setFile] = useState(null);
  const [log, setLog] = useState([]);
  const [stats, setStats] = useState(null);

  const toggle = async (key, value) => {
    setBusy(true); setMsg({ type: '', text: '' });
    try { await api('/api/portal/admin/me', { method: 'PATCH', body: { [key]: value } }); await reload(); }
    catch (ex) { if (ex.status === 401) onAuthLost(); else setMsg({ type: 'err', text: ex.message }); } finally { setBusy(false); }
  };

  const loadLog = useCallback(async () => {
    try { setLog((await api('/api/portal/admin/audit')).entries); } catch (ex) { if (ex.status === 401) onAuthLost(); }
  }, [onAuthLost]);
  useEffect(() => { loadLog(); }, [loadLog]);

  const loadStats = useCallback(async () => {
    try { setStats(await api('/api/portal/admin/stats')); } catch (ex) { if (ex.status === 401) onAuthLost(); }
  }, [onAuthLost]);
  useEffect(() => { loadStats(); }, [loadStats]);
  const resetStats = async () => {
    setBusy(true);
    try { await api('/api/portal/admin/stats', { method: 'POST' }); await loadStats(); loadLog(); }
    catch (ex) { if (ex.status === 401) onAuthLost(); else setMsg({ type: 'err', text: ex.message }); } finally { setBusy(false); }
  };

  const importWw = async (e) => {
    e.preventDefault(); if (!file) return;
    setBusy(true); setMsg({ type: '', text: '' });
    try {
      const d = await api('/api/portal/admin/webwork-import', { method: 'POST', body: { csv: await file.text() } });
      setMsg({ type: 'ok', text: `${d.imported} Webwork rows imported${d.skipped ? `, ${d.skipped} skipped` : ''}.` }); setFile(null); loadLog();
    } catch (ex) { if (ex.status === 401) onAuthLost(); else setMsg({ type: 'err', text: ex.message }); } finally { setBusy(false); }
  };

  const rows = [
    ['requestsOpen', 'Accepting concerns', 'When off, students can read but not file or edit anything.'],
    ['showMid1', 'Show Mid-1 marks'], ['showMid2', 'Show Mid-2 marks'],
    ['showFinal', 'Show Final marks'], ['showWebwork', 'Show Webwork marks'],
  ];

  return (
    <div className="pa-wide">
      <div className="pa-sec">
        <div className="pa-h">What students see</div>
        {rows.map(([k, label, hint]) => (
          <div className="pa-sw" key={k}>
            <span>{label}{hint && <span style={{ display: 'block', fontSize: '.72rem', color: 'var(--text3)' }}>{hint}</span>}</span>
            <input type="checkbox" checked={!!settings[k]} disabled={busy} onChange={(e) => toggle(k, e.target.checked)} />
          </div>
        ))}
      </div>

      <div className="pa-sec">
        <div className="pa-h">Usage</div>
        {!stats ? <div style={{ fontSize: '.82rem', color: 'var(--text3)' }}>Loading…</div> : (
          <>
            <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap' }}>
              {[['Unique students', stats.uniqueStudents], ['Total sign-ins', stats.signIns], ['Failed attempts', stats.failed]].map(([l, v]) => (
                <div key={l}>
                  <div style={{ fontFamily: 'var(--fm)', fontSize: '1.6rem', fontWeight: 700, color: 'var(--teal)' }}>{v}</div>
                  <div style={{ fontSize: '.72rem', color: 'var(--text3)' }}>{l}</div>
                </div>
              ))}
            </div>
            <div style={{ fontSize: '.72rem', color: 'var(--text3)', margin: '10px 0' }}>
              Failed = wrong PINs and failed first-visit identity checks.{stats.resetAt ? ` Counting since ${when(stats.resetAt)}.` : ''}
            </div>
            <button type="button" className="pa-btn ghost" disabled={busy} onClick={resetStats}>Reset counters</button>
          </>
        )}
      </div>

      <div className="pa-sec">
        <div className="pa-h">Import Webwork</div>
        <p style={{ fontSize: '.8rem', color: 'var(--text3)', margin: '0 0 10px' }}>CSV with an ID column and an "Out of 10" column (Name / Section optional; other numeric columns are kept as per-assignment scores). Re-uploading overwrites matching IDs.</p>
        <form onSubmit={importWw} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <input type="file" accept=".csv,text/csv" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          <button className="pa-btn" disabled={busy || !file}>Import</button>
        </form>
        <p style={{ fontSize: '.74rem', color: 'var(--text3)', margin: '14px 0 0' }}>
          Mid-1 / Mid-2 / Final marks are imported from the existing <Link href="/courses/calc1-fa26/schedule/admin" className="pa-link">schedule admin panel → Exam Results</Link>.
        </p>
        {msg.text && <div className={`pa-msg ${msg.type}`}>{msg.text}</div>}
      </div>

      <div className="pa-sec">
        <div className="pa-h">Recent activity</div>
        {log.length === 0 ? <div style={{ fontSize: '.82rem', color: 'var(--text3)' }}>Nothing yet.</div> : (
          <table className="pa-log" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <tbody>
              {log.map((l) => (
                <tr key={l.id}>
                  <td style={{ whiteSpace: 'nowrap', color: 'var(--text3)' }}>{when(l.created_at)}</td>
                  <td><b style={{ color: 'var(--text)' }}>{l.admin_username}</b></td>
                  <td>{l.action}</td>
                  <td>{l.target}{l.details ? ` · ${JSON.stringify(l.details)}` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
