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
  const [statsOpen, setStatsOpen] = useState(false); // drawer state on narrower screens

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
        .pa-set { display: flex; gap: 48px; padding: 28px 30px; align-items: flex-start; }
        .pa-set-left { flex: 0 0 400px; max-width: 100%; min-width: 0; }
        .pa-set-mid { flex: 1; min-width: 0; display: flex; justify-content: center; }
        .pa-set-mid > .pa-sec { width: 100%; max-width: 760px; }
        .pa-sw { display: flex; align-items: center; justify-content: space-between; padding: 11px 0; border-bottom: 1px solid var(--border); font-size: .88rem; }
        .pa-log td { padding: 6px 10px 6px 0; font-size: .78rem; border-bottom: 1px solid var(--border); vertical-align: top; color: var(--text2); }
        .pa-detail { position: relative; }
        .pa-shell { display: flex; align-items: flex-start; }
        .pa-main { flex: 1; min-width: 0; }
        .pa-stats-wrap { position: sticky; top: 0; align-self: flex-start; width: 350px; flex-shrink: 0; height: 100vh; border-left: 1px solid var(--border); background: var(--bg); }
        .pa-stats-inner { height: 100%; overflow-y: auto; padding: 20px 18px 40px; }
        .pa-handle { position: absolute; left: -3px; top: 50%; width: 5px; height: 56px; margin-top: -28px; border-radius: 4px; background: var(--border2); z-index: 2; }
        .pa-stats-close, .pa-stats-fab, .pa-scrim { display: none; }
        .pa-stats-wrap .st-tiles { grid-template-columns: repeat(2, 1fr); margin-bottom: 22px; }
        .pa-stats-wrap .st-mod { grid-template-columns: 62px 1fr; gap: 6px 10px; }
        .pa-stats-wrap .st-mod .st-num { grid-column: 1 / -1; text-align: left; }
        .pa-stats-wrap .st-hist { height: 120px; gap: 5px; }
        .pa-stats-wrap .st-lbl { gap: 5px; }
        .pa-stats-wrap .st-sec { grid-template-columns: 96px 1fr 44px; }
        @media (max-width: 1399px) {
          .pa-stats-wrap { position: fixed; right: 0; top: 0; height: 100%; width: min(390px, 92vw); z-index: 60; transform: translateX(105%); transition: transform .25s ease; box-shadow: -10px 0 40px rgba(0,0,0,.28); }
          .pa-stats-wrap.open { transform: none; }
          .pa-handle { display: none; }
          .pa-scrim { display: block; position: fixed; inset: 0; z-index: 59; background: rgba(0,0,0,.4); }
          .pa-stats-fab { display: flex; align-items: center; position: fixed; right: 0; top: 45%; z-index: 55; padding: 12px 10px 12px 12px; border: 1px solid var(--border2); border-right: none; border-radius: 10px 0 0 10px; background: var(--bg2); color: var(--text); font-size: .78rem; font-family: var(--fm); cursor: pointer; box-shadow: -3px 3px 14px rgba(0,0,0,.2); writing-mode: vertical-rl; letter-spacing: .08em; }
          .pa-stats-close { display: block; background: none; border: none; color: var(--amber); font-size: .84rem; cursor: pointer; padding: 0 0 12px; font-family: var(--fb); }
        }
        .pa-back { display: none; background: none; border: none; color: var(--amber); font-size: .84rem; cursor: pointer; padding: 0 0 14px; font-family: var(--fb); }
        /* course stats */
        .st-tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 10px; margin-bottom: 26px; }
        .st-tile { background: var(--bg2); border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; }
        .st-tile b { display: block; font-family: var(--fm); font-size: 1.35rem; color: var(--teal); font-weight: 700; }
        .st-tile span { font-size: .68rem; color: var(--text3); font-family: var(--fm); letter-spacing: .04em; text-transform: uppercase; }
        .st-hist { display: flex; align-items: flex-end; gap: 8px; height: 150px; padding: 0 2px; }
        .st-col { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; min-width: 0; }
        .st-bar { width: 100%; border-radius: 5px 5px 0 0; background: linear-gradient(180deg, var(--teal), rgba(56,201,176,.35)); min-height: 2px; }
        .st-col .c { font-family: var(--fm); font-size: .7rem; color: var(--text); margin-bottom: 3px; }
        .st-lbl { display: flex; gap: 8px; margin-top: 6px; }
        .st-lbl div { flex: 1; text-align: center; font-size: .62rem; color: var(--text3); font-family: var(--fm); min-width: 0; }
        .st-mod { display: grid; grid-template-columns: 78px 1fr 118px; gap: 12px; align-items: center; padding: 9px 0; border-bottom: 1px solid var(--border); font-size: .8rem; }
        .st-track { position: relative; height: 18px; background: var(--bg2); border-radius: 9px; }
        .st-rng { position: absolute; top: 7px; height: 4px; background: var(--border2); border-radius: 2px; }
        .st-iqr { position: absolute; top: 3px; height: 12px; background: rgba(56,201,176,.45); border-radius: 4px; }
        .st-mean { position: absolute; top: 0; width: 3px; height: 18px; background: var(--amber); border-radius: 2px; }
        .st-med { position: absolute; top: 3px; width: 2px; height: 12px; background: var(--text); border-radius: 2px; opacity: .8; }
        .st-num { font-family: var(--fm); font-size: .68rem; color: var(--text3); text-align: right; line-height: 1.4; }
        .st-legend { display: flex; gap: 16px; flex-wrap: wrap; font-size: .68rem; color: var(--text3); margin: 8px 0 0; }
        .st-legend i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 5px; vertical-align: -1px; }
        .st-two { display: grid; grid-template-columns: 1fr 1fr; gap: 26px; }
        .st-sec { display: grid; grid-template-columns: 120px 1fr 48px; gap: 10px; align-items: center; padding: 7px 0; font-size: .8rem; }
        .st-prog { height: 10px; background: var(--bg2); border-radius: 5px; overflow: hidden; }
        .st-prog > div { height: 100%; border-radius: 5px; background: var(--teal); }
        .st-table { width: 100%; border-collapse: collapse; font-size: .78rem; }
        .st-table th { text-align: right; font-family: var(--fm); font-size: .6rem; letter-spacing: .05em; text-transform: uppercase; color: var(--text3); padding: 6px 8px; border-bottom: 1px solid var(--border); font-weight: 400; }
        .st-table th:first-child, .st-table td:first-child { text-align: left; }
        .st-table td { text-align: right; padding: 7px 8px; border-bottom: 1px solid var(--border); font-family: var(--fm); color: var(--text2); }
        .st-scroll { overflow-x: auto; }
        @media (max-width: 1000px) {
          .pa-set { flex-direction: column; gap: 8px; }
          .pa-set-left { flex-basis: auto; width: 100%; }
          .pa-body { grid-template-columns: 1fr; }
          .pa-rail, .pa-list { border-right: none; border-bottom: 1px solid var(--border); max-height: none; }
          .pa-detail { padding: 20px 18px; max-width: none; }
          .pa-body.has-sel .pa-rail, .pa-body.has-sel .pa-list { display: none; }
          .pa-body.has-sel .pa-back { display: block; }
          .pa-body:not(.has-sel) .pa-detail { border-top: 6px solid var(--bg2); }
          .pa-rail { display: grid; grid-template-columns: 1fr 1fr; column-gap: 16px; padding: 16px; }
          .pa-rail .pa-h { grid-column: 1 / -1; }
          .pa-rail > *:not(.pa-cat):not(.pa-h) { grid-column: 1 / -1; }
          .pa-list { max-height: 60vh; }
          .st-two { grid-template-columns: 1fr; }
        }
        @media (max-width: 640px) {
          .pa-top { padding: 10px 14px; gap: 8px; }
          .pa-tab { padding: 6px 9px; font-size: .78rem; }
          .pa-wide { padding: 18px 14px; }
          .pa-set { padding: 18px 14px; }
          .pa-detail { padding: 16px 14px; }
          .st-mod { grid-template-columns: 62px 1fr; }
          .st-mod .st-num { grid-column: 1 / -1; text-align: left; }
          .st-sec { grid-template-columns: 96px 1fr 44px; }
          .st-hist { height: 120px; }
          .pa-grid { grid-template-columns: repeat(auto-fill, minmax(88px, 1fr)); }
          .pa-sw { gap: 10px; }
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
      {admin && (
        <div className="pa-shell">
          <div className="pa-main">
            {tab === 'concerns' && <Concerns onAuthLost={() => setAdmin(null)} />}
            {tab === 'settings' && settings && <SettingsTab settings={settings} reload={loadMe} onAuthLost={() => setAdmin(null)} />}
          </div>

          {/* Stats column: fixed on the right on wide screens; a slide-out drawer (tab on the right edge) on tablets and phones. */}
          {!statsOpen && <button type="button" className="pa-stats-fab" onClick={() => setStatsOpen(true)} aria-label="Open course stats">◂ Stats</button>}
          {statsOpen && <div className="pa-scrim" onClick={() => setStatsOpen(false)} />}
          <aside className={`pa-stats-wrap${statsOpen ? ' open' : ''}`}>
            <div className="pa-handle" />
            <div className="pa-stats-inner">
              <button type="button" className="pa-stats-close" onClick={() => setStatsOpen(false)}>Close ▸</button>
              <CourseStats compact onAuthLost={() => setAdmin(null)} />
            </div>
          </aside>
        </div>
      )}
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
    <div className={`pa-body${sel ? ' has-sel' : ''}`}>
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
        {!sel ? <div className="pa-empty">Select a concern to view it.</div> : (
          <>
            <button type="button" className="pa-back" onClick={() => setSelId(null)}>← All concerns</button>
            <Detail key={sel.id} req={sel} refresh={load} onAuthLost={onAuthLost} />
          </>
        )}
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

  const showDetails = (d) => (d ? Object.entries(d).map(([k, v]) => `${k}: ${v === null ? '—' : v}`).join(' · ') : '');

  return (
    <div className="pa-set">
      <div className="pa-set-left">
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
        <div className="pa-h">Concern categories students can file</div>
        <p style={{ fontSize: '.76rem', color: 'var(--text3)', margin: '0 0 6px' }}>Untick a category to close it: it disappears from the student form and existing entries in it can no longer be edited (they stay visible with any reply).</p>
        {CATS.map((c) => {
          const closed = (settings.closedCategories || []).includes(c.key);
          return (
            <div className="pa-sw" key={c.key}>
              <span>{CAT_LABEL[c.key]}{closed && <span style={{ color: 'var(--rose)', fontSize: '.72rem', marginLeft: 8 }}>closed</span>}</span>
              <input type="checkbox" checked={!closed} disabled={busy}
                onChange={(e) => toggle('closedCategories', e.target.checked ? (settings.closedCategories || []).filter((x) => x !== c.key) : [...(settings.closedCategories || []), c.key])} />
            </div>
          );
        })}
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
      </div>

      <div className="pa-set-mid">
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
                  <td>{l.target}{l.details ? <span style={{ color: 'var(--text3)' }}> · {showDetails(l.details)}</span> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      </div>
    </div>
  );
}

/* ─── course stats (live; right-hand pane when no concern is open) ── */
const fmt = (x, d = 1) => (x === null || x === undefined ? '—' : Number(x).toFixed(d).replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1'));

function CourseStats({ compact, onAuthLost }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    setErr('');
    try { setD(await api('/api/portal/admin/course-stats')); }
    catch (ex) { if (ex.status === 401) onAuthLost(); else setErr(ex.message); }
  }, [onAuthLost]);
  useEffect(() => { load(); }, [load]);

  if (err) return <div className="pa-msg err">{err}</div>;
  if (!d) return <div className="pa-empty">Loading course stats…</div>;

  const o = d.overall;
  const maxBand = Math.max(1, ...d.bands.map((b) => b.count));
  const pct = (v, max) => `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
  const bandsOrdered = [...d.bands].reverse(); // low → high, left → right
  const adoption = d.enrolled ? Math.round((d.usage.uniqueStudents / d.enrolled) * 100) : 0;
  const filedPct = d.enrolled ? Math.round((d.concerns.students / d.enrolled) * 100) : 0;
  const catLabels = { petition: 'Petitions', mid1: 'Mid-1', mid2: 'Mid-2', final: 'Final', webwork: 'Webwork', zambeel: 'Zambeel', other: 'Others' };
  const maxCat = Math.max(1, ...Object.values(d.concerns.byCategory));

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, marginBottom: 14 }}>
        <div>
          <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Course statistics</h2>
          <div style={{ fontSize: '.74rem', color: 'var(--text3)', marginTop: 3 }}>Live from the marks tables · {d.enrolled} enrolled · absent students left out of each exam</div>
        </div>
        <button className="pa-link" onClick={load}>Refresh</button>
      </div>

      <div className="st-tiles">
        <div className="st-tile"><b>{fmt(o.mean)}%</b><span>Course mean</span></div>
        <div className="st-tile"><b>{fmt(o.median)}%</b><span>Median</span></div>
        <div className="st-tile"><b>{fmt(o.sd)}%</b><span>Std deviation</span></div>
        <div className="st-tile"><b>{fmt(o.max)}%</b><span>Highest</span></div>
        <div className="st-tile"><b>{fmt(o.min)}%</b><span>Lowest</span></div>
        <div className="st-tile"><b>{o.n}</b><span>Sat all 3 exams</span></div>
      </div>

      <div className="pa-sec">
        <div className="pa-h">How the class is spread — overall %</div>
        <div className="st-hist">
          {bandsOrdered.map((b) => (
            <div className="st-col" key={b.label} title={`${b.label}: ${b.count} students (${b.share}%)`}>
              <div className="c">{b.count}</div>
              <div className="st-bar" style={{ height: `${(b.count / maxBand) * 100}%` }} />
            </div>
          ))}
        </div>
        <div className="st-lbl">{bandsOrdered.map((b) => <div key={b.label}>{b.label.replace('Below 40', '<40').replace(' and above', '+')}</div>)}</div>
        <div style={{ fontSize: '.7rem', color: 'var(--text3)', marginTop: 8 }}>Overall = (Mid-1 + Mid-2 + Final + Webwork) ÷ {o.outOf}, students who sat all three exams. Middle half of the class: {fmt(o.q1)}–{fmt(o.q3)}%.</div>
      </div>

      <div className="pa-sec">
        <div className="pa-h">By module</div>
        {d.modules.map((m) => (
          <div className="st-mod" key={m.key}>
            <div><b style={{ color: 'var(--text)' }}>{m.label}</b><div style={{ fontSize: '.64rem', color: 'var(--text3)' }}>/ {m.outOf} · n={m.n}</div></div>
            <div className="st-track" title={`Range ${fmt(m.min)}–${fmt(m.max)} · middle half ${fmt(m.q1)}–${fmt(m.q3)} · mean ${fmt(m.mean, 2)} · median ${fmt(m.median, 2)}`}>
              <div className="st-rng" style={{ left: pct(m.min, m.outOf), width: `calc(${pct(m.max, m.outOf)} - ${pct(m.min, m.outOf)})` }} />
              <div className="st-iqr" style={{ left: pct(m.q1, m.outOf), width: `calc(${pct(m.q3, m.outOf)} - ${pct(m.q1, m.outOf)})` }} />
              <div className="st-med" style={{ left: pct(m.median, m.outOf) }} />
              <div className="st-mean" style={{ left: pct(m.mean, m.outOf) }} />
            </div>
            <div className="st-num">mean {fmt(m.mean, 2)} · med {fmt(m.median, 2)}<br />sd {fmt(m.sd, 2)} · {fmt(m.min)}–{fmt(m.max)}</div>
          </div>
        ))}
        <div className="st-legend">
          <span><i style={{ background: 'var(--border2)' }} />lowest–highest</span>
          <span><i style={{ background: 'rgba(56,201,176,.45)' }} />middle half</span>
          <span><i style={{ background: 'var(--amber)' }} />mean</span>
          <span><i style={{ background: 'var(--text)', opacity: .8 }} />median</span>
        </div>
      </div>

      <div className={compact ? '' : 'st-two'}>
        <div className="pa-sec">
          <div className="pa-h">By section — overall %</div>
          {d.sections.map((s) => (
            <div className="st-sec" key={s.section}>
              <div><b style={{ color: 'var(--text)' }}>Section {s.section}</b><div style={{ fontSize: '.64rem', color: 'var(--text3)' }}>{s.name} · {s.enrolled}</div></div>
              <div className="st-prog"><div style={{ width: `${s.overall.mean || 0}%` }} /></div>
              <div style={{ fontFamily: 'var(--fm)', fontSize: '.74rem', textAlign: 'right' }}>{fmt(s.overall.mean)}</div>
            </div>
          ))}
          <div className="st-scroll" style={{ marginTop: 12 }}>
            <table className="st-table">
              <thead><tr><th>Sec</th><th>Mean</th><th>Median</th><th>SD</th><th>High</th><th>Low</th></tr></thead>
              <tbody>
                {d.sections.map((s) => (
                  <tr key={s.section}><td>{s.section}</td><td>{fmt(s.overall.mean)}</td><td>{fmt(s.overall.median)}</td><td>{fmt(s.overall.sd)}</td><td>{fmt(s.overall.max)}</td><td>{fmt(s.overall.min)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="st-scroll" style={{ marginTop: 14 }}>
            <table className="st-table">
              <thead><tr><th>Mean by</th><th>Mid-1/50</th><th>Mid-2/50</th><th>WW/10</th><th>Final/80</th></tr></thead>
              <tbody>
                {d.sections.map((s) => (
                  <tr key={s.section}><td>Sec {s.section}</td><td>{fmt(s.means.mid1, 2)}</td><td>{fmt(s.means.mid2, 2)}</td><td>{fmt(s.means.webwork, 2)}</td><td>{fmt(s.means.final, 2)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="pa-sec">
          <div className="pa-h">Portal activity</div>
          <div className="st-sec" style={{ gridTemplateColumns: '120px 1fr 56px' }}>
            <div>Signed in</div>
            <div className="st-prog"><div style={{ width: `${adoption}%`, background: 'var(--violet)' }} /></div>
            <div style={{ fontFamily: 'var(--fm)', fontSize: '.74rem', textAlign: 'right' }}>{d.usage.uniqueStudents}</div>
          </div>
          <div className="st-sec" style={{ gridTemplateColumns: '120px 1fr 56px' }}>
            <div>Filed a concern</div>
            <div className="st-prog"><div style={{ width: `${filedPct}%`, background: 'var(--amber)' }} /></div>
            <div style={{ fontFamily: 'var(--fm)', fontSize: '.74rem', textAlign: 'right' }}>{d.concerns.students}</div>
          </div>
          <div style={{ fontSize: '.7rem', color: 'var(--text3)', margin: '4px 0 14px' }}>{adoption}% of the class has signed in · {filedPct}% has filed a concern · {d.concerns.open} still open</div>
          <div className="pa-h" style={{ marginTop: 18 }}>Concerns by category ({d.concerns.total})</div>
          {Object.keys(catLabels).map((k) => {
            const n = d.concerns.byCategory[k] || 0;
            return (
              <div className="st-sec" key={k} style={{ gridTemplateColumns: '90px 1fr 36px', padding: '5px 0' }}>
                <div>{catLabels[k]}</div>
                <div className="st-prog"><div style={{ width: `${(n / maxCat) * 100}%`, background: 'var(--rose)', opacity: .75 }} /></div>
                <div style={{ fontFamily: 'var(--fm)', fontSize: '.74rem', textAlign: 'right' }}>{n}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
