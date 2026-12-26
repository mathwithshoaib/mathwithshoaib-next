// PATCH { action: 'save', status, reply } | { action: 'reopen' }
//  save   -> sets status + reply. A written reply, or a closing status
//            (answered / resolved = "Marks updated" / rejected = "Reviewed – no change"), LOCKS the entry against further student
//            edits; "pending" / "under review" with no reply leave it open.
//  reopen -> unlocks it and puts it back to pending so the student can edit.
import { cookies } from 'next/headers';
import { sbSelect, sbUpdate } from '../../../../../../lib/supabaseAdmin';
import { readPortalAdmin, logAudit } from '../../../../../../lib/portalAuth';

const STATUSES = ['pending', 'under_review', 'answered', 'resolved', 'rejected'];

export async function PATCH(req, { params }) {
  const admin = await readPortalAdmin(await cookies());
  if (!admin) return Response.json({ error: 'Not signed in.' }, { status: 401 });
  try {
    const { id } = await params;
    if (!/^\d+$/.test(id)) return Response.json({ error: 'Bad id.' }, { status: 400 });
    const body = await req.json();
    const rows = await sbSelect('marks_requests', `id=eq.${id}&select=*`);
    const row = rows?.[0];
    if (!row) return Response.json({ error: 'Not found.' }, { status: 404 });
    const target = `${row.roll_number} / ${row.category}`;
    const now = new Date().toISOString();

    if (body.action === 'reopen') {
      const [u] = await sbUpdate('marks_requests', `id=eq.${id}`, { locked: false, status: 'pending', updated_at: now });
      logAudit(admin.username, 'reopen', target, null);
      return Response.json({ ok: true, request: u });
    }

    if (body.action === 'save') {
      const status = body.status;
      const reply = typeof body.reply === 'string' ? body.reply.trim().slice(0, 2000) : '';
      if (!STATUSES.includes(status)) return Response.json({ error: 'Pick a status.' }, { status: 400 });
      const locked = reply !== '' || ['answered', 'resolved', 'rejected'].includes(status);
      const patch = { status, locked, updated_at: now, admin_reply: reply || null };
      if (reply || locked) { patch.replied_by = admin.displayName; patch.replied_at = now; }
      const [u] = await sbUpdate('marks_requests', `id=eq.${id}`, patch);
      logAudit(admin.username, 'reply', target, { status, locked, replyChars: reply.length });
      return Response.json({ ok: true, request: u });
    }
    return Response.json({ error: 'Unknown action.' }, { status: 400 });
  } catch (err) {
    console.error('portal admin request patch error:', err);
    return Response.json({ error: 'Server error.' }, { status: 500 });
  }
}
