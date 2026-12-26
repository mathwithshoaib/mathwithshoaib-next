// POST { username, password } -> staff sign-in. Passwords are scrypt-hashed in
// portal_admins; 5 wrong tries locks that account for 15 minutes (atomic
// counter in Postgres). Unknown usernames take the same time and get the
// same error as wrong passwords, so usernames can't be probed.
import { cookies } from 'next/headers';
import { sbSelect, sbUpdate, sbRpc } from '../../../../../lib/supabaseAdmin';
import { hashPasscode, verifyPasscode } from '../../../../../lib/scheduleAuth';
import { signPortalAdminSession, adminCookieOptions, ADMIN_COOKIE, logAudit } from '../../../../../lib/portalAuth';

const MAX_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;
const BAD = 'Incorrect username or password.';

export async function POST(req) {
  try {
    const body = await req.json();
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!username || !password) return Response.json({ error: 'Enter your username and password.' }, { status: 400 });

    const rows = await sbSelect('portal_admins', `username=eq.${encodeURIComponent(username)}&select=username,display_name,pass_hash,pass_salt,active,locked_until`);
    const admin = rows?.[0];

    if (!admin || !admin.active) {
      const d = hashPasscode('dummy'); // burn comparable time
      verifyPasscode(password, d.hash, d.salt);
      return Response.json({ error: BAD }, { status: 401 });
    }

    if (admin.locked_until && new Date(admin.locked_until).getTime() > Date.now()) {
      const mins = Math.ceil((new Date(admin.locked_until).getTime() - Date.now()) / 60000);
      return Response.json({ error: `Too many wrong attempts — try again in ${mins} minute${mins === 1 ? '' : 's'}.` }, { status: 429 });
    }

    if (!verifyPasscode(password, admin.pass_hash, admin.pass_salt)) {
      try {
        const r = await sbRpc('register_admin_login_failure', { p_username: username, p_max_attempts: MAX_ATTEMPTS, p_lockout_minutes: LOCKOUT_MINUTES });
        const until = r?.[0]?.locked_until;
        if (until && new Date(until).getTime() > Date.now()) {
          logAudit(username, 'lockout', null, null);
          return Response.json({ error: `Too many wrong attempts — locked for ${LOCKOUT_MINUTES} minutes.` }, { status: 429 });
        }
      } catch (err) { console.error('register_admin_login_failure error:', err); }
      return Response.json({ error: BAD }, { status: 401 });
    }

    await sbUpdate('portal_admins', `username=eq.${encodeURIComponent(username)}`, { failed_attempts: 0, locked_until: null, last_login_at: new Date().toISOString() });
    logAudit(username, 'login', null, null);
    const cookieStore = await cookies();
    cookieStore.set(ADMIN_COOKIE, signPortalAdminSession(username), adminCookieOptions());
    return Response.json({ ok: true, displayName: admin.display_name });
  } catch (err) {
    console.error('portal admin login error:', err);
    return Response.json({ error: 'Server error.' }, { status: 500 });
  }
}
