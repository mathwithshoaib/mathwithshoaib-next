// GET -> live course statistics (see lib/portalStats.js for the rules).
import { cookies } from 'next/headers';
import { readPortalAdmin } from '../../../../../lib/portalAuth';
import { computeCourseStats } from '../../../../../lib/portalStats';

export async function GET() {
  const admin = await readPortalAdmin(await cookies());
  if (!admin) return Response.json({ error: 'Not signed in.' }, { status: 401 });
  try {
    return Response.json(await computeCourseStats());
  } catch (err) {
    console.error('portal course-stats error:', err);
    return Response.json({ error: 'Server error.' }, { status: 500 });
  }
}
