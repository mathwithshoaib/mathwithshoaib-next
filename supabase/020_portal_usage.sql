-- Run this ONCE in the Supabase SQL editor (after 019).
-- Usage counters for the Marks Portal:
--   portal_student_activity — one row per student who has signed in: first/last
--       visit and how many times. (Unique students = row count; total
--       sign-ins = sum of sign_in_count.)
--   portal_settings.failed_attempts_count — wrong PINs + failed identity checks.
-- Both are incremented atomically by the functions below and can be reset
-- from the staff page (Settings & data → Usage).

create table if not exists portal_student_activity (
  course_code   text not null,
  roll_number   text not null,
  first_seen    timestamptz not null default now(),
  last_seen     timestamptz not null default now(),
  sign_in_count integer not null default 1,
  primary key (course_code, roll_number)
);
alter table portal_student_activity enable row level security;
revoke all on portal_student_activity from anon, authenticated;

alter table portal_settings add column if not exists failed_attempts_count bigint not null default 0;
alter table portal_settings add column if not exists usage_reset_at timestamptz;

create or replace function record_portal_signin(p_course_code text, p_roll_number text)
returns void
language sql
as $$
  insert into portal_student_activity (course_code, roll_number)
  values (p_course_code, p_roll_number)
  on conflict (course_code, roll_number)
  do update set sign_in_count = portal_student_activity.sign_in_count + 1, last_seen = now();
$$;

create or replace function increment_portal_failed(p_course_code text)
returns void
language sql
as $$
  update portal_settings set failed_attempts_count = failed_attempts_count + 1 where course_code = p_course_code;
$$;
