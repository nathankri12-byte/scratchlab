-- LernCampus shared playtime rewards
create table if not exists public.player_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  total_minutes integer not null default 0 check (total_minutes >= 0),
  last_award_at timestamptz
);

alter table public.player_progress enable row level security;

drop policy if exists "Players can read their own progress" on public.player_progress;
create policy "Players can read their own progress"
on public.player_progress for select
to authenticated
using (auth.uid() = user_id);

create or replace function public.award_play_minute()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  current_total integer;
  previous_award timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  insert into public.player_progress (user_id, total_minutes, last_award_at)
  values (auth.uid(), 1, now())
  on conflict (user_id) do nothing;

  select total_minutes, last_award_at
    into current_total, previous_award
    from public.player_progress
    where user_id = auth.uid()
    for update;

  if previous_award is null or now() - previous_award >= interval '55 seconds' then
    update public.player_progress
       set total_minutes = total_minutes + 1,
           last_award_at = now()
     where user_id = auth.uid()
     returning total_minutes into current_total;
  end if;

  return current_total;
end;
$$;

revoke all on function public.award_play_minute() from public;
grant execute on function public.award_play_minute() to authenticated;
grant select on public.player_progress to authenticated;
