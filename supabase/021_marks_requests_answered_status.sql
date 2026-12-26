-- Run this ONCE in the Supabase SQL editor (after 020).
-- Adds a fifth concern status, 'answered' (shown as "Answered"): a neutral
-- close for replies where no marks changed or were involved (petitions,
-- Zambeel, Others, explanations). The existing values keep their internal
-- names but are now labelled: resolved = "Marks updated",
-- rejected = "Reviewed – no change".
alter table marks_requests drop constraint if exists marks_requests_status_check;
alter table marks_requests add constraint marks_requests_status_check
  check (status in ('pending', 'under_review', 'resolved', 'rejected', 'answered'));
