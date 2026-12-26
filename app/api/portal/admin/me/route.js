// GET -> who's signed in (and the portal's visibility settings), or 401.
// PATCH { requestsOpen, showMid1, ... } -> change portal settings.
import { cookies } from 'next/headers';
import { sbUpdate } from '../../../../../lib/supabaseAdmin';
import { COURSE_CODE } from '../../../../../lib/scheduleConfig';
import { readPortalAdmin, getSettings, logAudit, CATEGORIES } from '../../../../../lib/portalAuth';

export async function GET() {
  const admin = await readPortalAdmin(await cookies());
  if (!admin) return Response.json({ error: 'Not signed in.' }, { status: 401 });
  const s = await getSettings();
  return Response.json({
    admin,
    settings: { requestsOpen: s.requests_open, showMid1: s.show_mid1, showMid2: s.show_mid2, showFinal: s.show_final, showWebwork: s.show_webwork, closedCategories: s.closed_categories || [] },
  });
}

const MAP = { requestsOpen: 'requests_open', showMid1: 'show_mid1', showMid2: 'show_mid2', showFinal: 'show_final', showWebwork: 'show_webwork' };

export async function PATCH(req) {
  const admin = await readPortalAdmin(await cookies());
  if (!admin) return Response.json({ error: 'Not signed in.' }, { status: 401 });
  try {
    const body = await req.json();
    const patch = {};
    for (const [k, col] of Object.entries(MAP)) if (typeof body[k] === 'boolean') patch[col] = body[k];
    if (Array.isArray(body.closedCategories)) patch.closed_categories = [...new Set(body.closedCategories.filter((c) => CATEGORIES.includes(c)))];
    if (!Object.keys(patch).length) return Response.json({ error: 'Nothing to change.' }, { status: 400 });
    await sbUpdate('portal_settings', `course_code=eq.${COURSE_CODE}`, { ...patch, updated_at: new Date().toISOString() });
    logAudit(admin.username, 'settings', null, patch);
    return Response.json({ ok: true });
  } catch (err) {
    console.error('portal settings error:', err);
    return Response.json({ error: 'Server error.' }, { status: 500 });
  }
}
