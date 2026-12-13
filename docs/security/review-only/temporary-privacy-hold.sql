-- Review and apply to the intended Clarify Supabase project after merge.
-- Restrictive policies intersect with existing permissive owner policies.
begin;
create policy "privacy_hold_no_note_insert" on public.visit_notes as restrictive for insert to anon, authenticated with check (false);
create policy "privacy_hold_no_note_update" on public.visit_notes as restrictive for update to anon, authenticated using (false) with check (false);
create policy "privacy_hold_no_wellness_insert" on public.wellness_plans as restrictive for insert to anon, authenticated with check (false);
create policy "privacy_hold_no_wellness_update" on public.wellness_plans as restrictive for update to anon, authenticated using (false) with check (false);
create policy "privacy_hold_no_recording_insert" on storage.objects as restrictive for insert to anon, authenticated with check (bucket_id <> 'recordings');
create policy "privacy_hold_no_recording_update" on storage.objects as restrictive for update to anon, authenticated using (bucket_id <> 'recordings') with check (bucket_id <> 'recordings');
commit;
-- No changes to SELECT or DELETE policies. Service role bypasses RLS.
-- Rollback requires explicit review and dropping only these six named policies.
