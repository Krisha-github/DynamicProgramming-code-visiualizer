-- One row per check made in Predict mode by a signed-in user.
create table public.attempts (
  id          bigint generated always as identity primary key,
  user_id     text not null default auth.uid(),
  problem_id  text not null check (char_length(problem_id) <= 40),
  rule        text not null check (char_length(rule) <= 40),
  step        text not null check (step in ('deps', 'value')),
  correct     boolean not null,
  created_at  timestamptz not null default now()
);
create index attempts_user_problem_idx on public.attempts (user_id, problem_id, created_at desc);
create index attempts_problem_idx on public.attempts (problem_id);

alter table public.attempts enable row level security;

create policy "attempts_select_own" on public.attempts for select
  to authenticated using ((select auth.uid()) = user_id);
create policy "attempts_insert_own" on public.attempts for insert
  to authenticated with check ((select auth.uid()) = user_id);

grant select, insert on public.attempts to authenticated;

-- Anonymous totals for everyone. It runs with elevated rights, so it returns no user
-- data and hides any group with fewer than 3 different people.
create function public.sticking_points(p_problem text)
returns table (rule text, step text, attempts bigint, miss_pct int)
language sql stable security definer set search_path = ''
as $$
  select a.rule, a.step, count(*),
         round(100.0 * count(*) filter (where not a.correct) / count(*))::int
  from public.attempts a
  where a.problem_id = p_problem
  group by a.rule, a.step
  having count(distinct a.user_id) >= 3
  order by 4 desc, 3 desc
$$;
grant execute on function public.sticking_points(text) to anon, authenticated;
