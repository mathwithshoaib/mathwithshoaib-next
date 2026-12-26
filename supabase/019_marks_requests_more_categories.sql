-- Run this ONCE in the Supabase SQL editor (after 018).
-- Adds two more concern categories to the Marks Portal:
--   zambeel — "my marks on Zambeel differ from what's on the portal"
--   other   — anything else
alter table marks_requests drop constraint if exists marks_requests_category_check;
alter table marks_requests add constraint marks_requests_category_check
  check (category in ('petition', 'mid1', 'mid2', 'final', 'webwork', 'zambeel', 'other'));
