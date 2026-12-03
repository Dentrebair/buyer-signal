-- 0031: the operator may delete an expired job post from a company's evidence (2026-11-20).
-- The operator role may not delete challenges (§11), so this one security-definer function does it,
-- for job posts only. It returns the company and how many signals it has left; the worker then
-- recomputes the score (the rules live in TypeScript). The post's natural id stays in seen_items,
-- and the 21-day freshness rule keeps it from coming back.
create function delete_job_post(p_id uuid)
returns table (company_id uuid, remaining int) language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_company uuid;
begin
  delete from challenges ch where ch.id = p_id and ch.source_type = 'job_post' returning ch.company_id into v_company;
  if v_company is null then return; end if;
  return query select v_company, (select count(*)::int from challenges ch where ch.company_id = v_company);
end;
$$;

-- Supabase grants execute on new functions to anon and authenticated directly (see 0030).
revoke all on function delete_job_post(uuid) from public, anon, authenticated;
grant execute on function delete_job_post(uuid) to authenticated;
