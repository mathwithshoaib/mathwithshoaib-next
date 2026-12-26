import { cookies } from 'next/headers';
import { STUDENT_COOKIE } from '../../../../../lib/portalAuth';

export async function POST() {
  const cookieStore = await cookies();
  cookieStore.delete(STUDENT_COOKIE);
  return Response.json({ ok: true });
}
