-- Run this ONCE in the Supabase SQL editor (after 017).
--
-- Tables for the Marks Portal (student portal + staff admin page):
--
-- portal_settings   — one row per course. Per-category switches for what
--                     students can see (so Final / Webwork stay hidden until
--                     you flip them on) and a master switch for accepting
--                     new concerns.
-- webwork_scores    — one row per student: the final Webwork total out of 10
--                     (taken as-is from the sheet's "Out of 10" column) plus
--                     the per-assignment scores kept for reference. Students
--                     only ever see the total.
-- marks_requests    — the concerns / petitions. ONE row per student per
--                     category (enforced by the unique key). A student may
--                     edit a row only while `locked` is false; replying as
--                     staff sets locked = true, "Reopen" sets it back.
-- portal_admins     — staff logins (username + scrypt-hashed password,
--                     never plaintext) with a lockout after repeated wrong
--                     passwords.
-- portal_audit_log  — who did what: replies, status changes, reopenings,
--                     mark corrections (old + new values), imports, logins.
--
-- Final-exam marks need NO new table: they go into the existing
-- exam_results table (exam = 'Final', mcqs_marks = Q1 /30, q2 /15, q3 /15,
-- q4 /20, total /80).
--
-- Like every other table here: RLS on, no policies, anon/authenticated
-- locked out — only the server's service-role key can touch them.

create table if not exists portal_settings (
  course_code    text primary key,
  requests_open  boolean not null default true,   -- accepting new/edited concerns
  show_mid1      boolean not null default true,
  show_mid2      boolean not null default true,
  show_final     boolean not null default false,
  show_webwork   boolean not null default false,
  updated_at     timestamptz not null default now()
);
insert into portal_settings (course_code) values ('calc1-fa26') on conflict do nothing;

create table if not exists webwork_scores (
  id            bigint generated always as identity primary key,
  course_code   text not null,
  roll_number   text not null,
  student_name  text not null,
  section       text,
  total_out_of_10 numeric(6,3) not null check (total_out_of_10 >= 0 and total_out_of_10 <= 10),
  assignments   jsonb,                             -- { "Extrema": 9, ... } for staff reference
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (course_code, roll_number)
);

create table if not exists marks_requests (
  id            bigint generated always as identity primary key,
  course_code   text not null,
  roll_number   text not null,
  student_name  text,
  category      text not null check (category in ('petition', 'mid1', 'mid2', 'final', 'webwork')),
  message       text not null check (char_length(message) between 1 and 2000),
  status        text not null default 'pending' check (status in ('pending', 'under_review', 'resolved', 'rejected')),
  admin_reply   text,
  replied_by    text,
  replied_at    timestamptz,
  locked        boolean not null default false,    -- true once staff have replied; student can't edit
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (course_code, roll_number, category)
);
create index if not exists marks_requests_cat_idx on marks_requests(course_code, category, status);

create table if not exists portal_admins (
  id              bigint generated always as identity primary key,
  username        text not null unique check (username = lower(username)),
  display_name    text not null,
  pass_hash       text not null,
  pass_salt       text not null,
  active          boolean not null default true,
  failed_attempts integer not null default 0,
  locked_until    timestamptz,
  last_login_at   timestamptz,
  created_at      timestamptz not null default now()
);

create table if not exists portal_audit_log (
  id          bigint generated always as identity primary key,
  admin_username text not null,
  action      text not null,       -- e.g. login, reply, reopen, status, mark_correction, import
  target      text,                -- e.g. "30110131 / mid2"
  details     jsonb,               -- e.g. { "field": "q3", "old": "4", "new": "5" }
  created_at  timestamptz not null default now()
);
create index if not exists portal_audit_log_time_idx on portal_audit_log(created_at desc);

alter table portal_settings enable row level security;
alter table webwork_scores enable row level security;
alter table marks_requests enable row level security;
alter table portal_admins enable row level security;
alter table portal_audit_log enable row level security;
revoke all on portal_settings, webwork_scores, marks_requests, portal_admins, portal_audit_log from anon, authenticated;

-- Atomic wrong-password counter (same idea as register_pin_failure):
-- increments in one statement so concurrent guesses can't slip past the
-- cap; at p_max_attempts it locks the account for p_lockout_minutes and
-- resets the counter. Returns the new state so the caller can tell the
-- user whether they've just been locked out.
create or replace function register_admin_login_failure(p_username text, p_max_attempts integer, p_lockout_minutes integer)
returns table (failed_attempts integer, locked_until timestamptz)
language plpgsql
as $$
declare
  v_attempts integer;
begin
  update portal_admins
  set failed_attempts = portal_admins.failed_attempts + 1
  where username = p_username
  returning portal_admins.failed_attempts into v_attempts;

  if v_attempts >= p_max_attempts then
    update portal_admins
    set failed_attempts = 0, locked_until = now() + make_interval(mins => p_lockout_minutes)
    where username = p_username;
  end if;

  return query
    select portal_admins.failed_attempts, portal_admins.locked_until
    from portal_admins
    where username = p_username;
end;
$$;
