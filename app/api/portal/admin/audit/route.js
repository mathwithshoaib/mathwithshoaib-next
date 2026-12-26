// GET -> the 100 most recent audit-log entries.
import { cookies } from 'next/headers';
import { sbSelect } from '../../../../../lib/supabaseAdmin';
import { readPortalAdmin } from '../../../../../lib/portalAuth';

export async function GET() {
  const admin = await readPortalAdmin(await cookies());
  if (!admin) return Response.json({ error: 'Not signed in.' }, { status: 401 });
  try {
    const rows = await sbSelect('portal_audit_log', 'select=*&order=created_at.desc&limit=100');
    return Response.json({ entries: rows || [] });
  } catch (err) {
    console.error('portal audit error:', err);
    return Response.json({ error: 'Server error.' }, { status: 500 });
  }
}
