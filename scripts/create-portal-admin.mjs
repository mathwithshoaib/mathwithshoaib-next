// Creates (or resets the password of) a Marks Portal staff account.
//
//   node scripts/create-portal-admin.mjs
//
// Prompts for username, display name and password (typed hidden, entered
// twice), hashes the password with scrypt (same scheme as scheduleAuth.js)
// and writes ONLY the hash to the portal_admins table. The password is never
// printed, logged or stored anywhere. Reads SUPABASE_URL and
// SUPABASE_SERVICE_ROLE_KEY from .env.local.
//
// Run it once per person. Re-running for an existing username replaces their
// password (and clears any lockout), so it doubles as "reset password".

import crypto from 'node:crypto';
import fs from 'node:fs';
import readline from 'node:readline';

function loadEnv() {
  const env = {};
  for (const line of fs.readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return env;
}

function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = (s) => { if (s.includes(question)) rl.output.write(s); else rl.output.write(''); };
    }
    rl.question(question, (answer) => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(answer); });
  });
}

const env = loadEnv();
if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing from .env.local');
  process.exit(1);
}

const username = (await ask('Username (lowercase, e.g. shoaib): ')).trim().toLowerCase();
if (!/^[a-z0-9._-]{3,30}$/.test(username)) { console.error('Username: 3-30 chars, letters/digits/._- only.'); process.exit(1); }
const displayName = (await ask('Display name (shown on replies, e.g. Muhammad Shoaib Khan): ')).trim();
if (!displayName) { console.error('Display name is required.'); process.exit(1); }
const pw1 = await ask('Password (min 10 characters): ', { hidden: true });
const pw2 = await ask('Repeat password: ', { hidden: true });
if (pw1 !== pw2) { console.error('Passwords do not match.'); process.exit(1); }
if (pw1.length < 10) { console.error('Use at least 10 characters.'); process.exit(1); }

const salt = crypto.randomBytes(16).toString('hex');
const hash = crypto.scryptSync(pw1, salt, 64).toString('hex');

const res = await fetch(`${env.SUPABASE_URL}/rest/v1/portal_admins?on_conflict=username`, {
  method: 'POST',
  headers: {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates,return=minimal',
  },
  body: JSON.stringify({ username, display_name: displayName, pass_hash: hash, pass_salt: salt, active: true, failed_attempts: 0, locked_until: null }),
});
if (!res.ok) { console.error('Failed:', res.status, await res.text()); process.exit(1); }
console.log(`Saved account "${username}" (${displayName}).`);
