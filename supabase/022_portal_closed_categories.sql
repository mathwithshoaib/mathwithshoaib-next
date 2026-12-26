-- Run this ONCE in the Supabase SQL editor (after 021).
-- Lets staff close individual concern categories (Settings & data → "Concern
-- categories"). A closed category disappears from the student's form and its
-- existing entries can no longer be edited (they stay visible, with any reply).
-- Starts with Final and Others closed.
alter table portal_settings add column if not exists closed_categories text[] not null default '{}';
update portal_settings set closed_categories = array['final', 'other'] where course_code = 'calc1-fa26';
