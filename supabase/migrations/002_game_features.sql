-- Side Quest v2: travel missions, deadlines, accepting a mission,
-- hearts earned (who finished what) and a rewards shop to spend them.

alter type public.objective_type add value if not exists 'travel';

alter table public.missions
  add column due_at timestamptz,
  add column accepted_by uuid references public.profiles (id) on delete set null,
  add column accepted_at timestamptz;

-- Who finished the objective: they earn its hearts.
alter table public.objectives add column done_by uuid references public.profiles (id) on delete set null;
create index objectives_done_by_idx on public.objectives (done_by);

create table public.rewards (
  id bigint generated always as identity primary key,
  crew_id bigint not null references public.crews (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  cost int not null check (cost between 1 and 999),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index rewards_crew_idx on public.rewards (crew_id);

-- A redemption keeps the reward's name and cost, so history survives if the reward is deleted.
create table public.redemptions (
  id bigint generated always as identity primary key,
  crew_id bigint not null references public.crews (id) on delete cascade,
  reward_id bigint references public.rewards (id) on delete set null,
  reward_name text not null,
  cost int not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index redemptions_crew_idx on public.redemptions (crew_id, created_at desc);
create index redemptions_user_idx on public.redemptions (user_id);
create index redemptions_reward_idx on public.redemptions (reward_id);

alter table public.rewards enable row level security;
alter table public.redemptions enable row level security;

create policy "see crew rewards" on public.rewards for select to authenticated
  using (crew_id = (select public.my_crew_id()));
create policy "add crew rewards" on public.rewards for insert to authenticated
  with check (crew_id = (select public.my_crew_id()) and created_by = (select auth.uid()));
create policy "delete crew rewards" on public.rewards for delete to authenticated
  using (crew_id = (select public.my_crew_id()));
create policy "see crew redemptions" on public.redemptions for select to authenticated
  using (crew_id = (select public.my_crew_id()));

-- create_mission now takes an optional deadline.
drop function public.create_mission(text, text, jsonb);
create function public.create_mission(p_name text, p_for_name text, p_objectives jsonb, p_due_at timestamptz default null)
returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  crew bigint := public.my_crew_id();
  new_id bigint;
begin
  if crew is null then raise exception 'Join or create a crew first'; end if;
  if jsonb_typeof(p_objectives) <> 'array' or jsonb_array_length(p_objectives) not between 1 and 10 then
    raise exception 'A mission needs 1 to 10 objectives';
  end if;
  insert into public.missions (crew_id, created_by, name, for_name, due_at)
  values (crew, auth.uid(), trim(p_name), nullif(trim(p_for_name), ''), p_due_at)
  returning id into new_id;
  insert into public.objectives (mission_id, crew_id, position, title, details, type, reward, place_label, lat, lng)
  select new_id, crew, (o.ord - 1)::int,
         trim(o.value ->> 'title'),
         nullif(trim(o.value ->> 'details'), ''),
         (o.value ->> 'type')::public.objective_type,
         (o.value ->> 'reward')::int,
         nullif(trim(o.value ->> 'place_label'), ''),
         (o.value ->> 'lat')::double precision,
         (o.value ->> 'lng')::double precision
  from jsonb_array_elements(p_objectives) with ordinality as o(value, ord);
  return new_id;
end;
$$;

-- Ticking an objective now records who did it.
create or replace function public.toggle_objective(p_objective_id bigint, p_done boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare
  m bigint;
  new_status text;
begin
  update public.objectives
  set done = p_done, done_by = case when p_done then auth.uid() end
  where id = p_objective_id and crew_id = public.my_crew_id()
  returning mission_id into m;
  if m is null then raise exception 'Objective not found'; end if;
  new_status := case when exists (select 1 from public.objectives where mission_id = m and not done) then 'open' else 'done' end;
  update public.missions
  set status = new_status, completed_at = case when new_status = 'done' then now() end
  where id = m;
  return new_status;
end;
$$;

create or replace function public.set_mission_status(p_mission_id bigint, p_done boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.missions
  set status = case when p_done then 'done' else 'open' end,
      completed_at = case when p_done then now() end
  where id = p_mission_id and crew_id = public.my_crew_id();
  if not found then raise exception 'Mission not found'; end if;
  -- Objectives someone already finished keep their finisher.
  update public.objectives
  set done = p_done, done_by = case when p_done then coalesce(done_by, auth.uid()) end
  where mission_id = p_mission_id;
end;
$$;

-- "On my way": accept (or drop) a mission.
create function public.accept_mission(p_mission_id bigint, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.missions
  set accepted_by = case when p_accept then auth.uid() end,
      accepted_at = case when p_accept then now() end
  where id = p_mission_id and crew_id = public.my_crew_id();
  if not found then raise exception 'Mission not found'; end if;
end;
$$;

-- Hearts per crew member: earned from finished objectives, spent in the shop.
-- security invoker: row level security keeps it to the caller's crew.
create function public.crew_scores() returns table (user_id uuid, earned bigint, spent bigint)
language sql stable security invoker set search_path = '' as $$
  select p.id,
         coalesce((select sum(o.reward) from public.objectives o where o.done_by = p.id and o.crew_id = p.crew_id), 0),
         coalesce((select sum(r.cost) from public.redemptions r where r.user_id = p.id and r.crew_id = p.crew_id), 0)
  from public.profiles p
  where p.crew_id = public.my_crew_id()
$$;

-- Spend hearts on a reward, if there are enough. Returns hearts left.
create function public.redeem_reward(p_reward_id bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  crew bigint := public.my_crew_id();
  r record;
  balance bigint;
begin
  select id, name, cost into r from public.rewards where id = p_reward_id and crew_id = crew;
  if r.id is null then raise exception 'Reward not found'; end if;
  -- Lock my profile row so two taps at once can't spend the same hearts twice.
  perform 1 from public.profiles where id = auth.uid() for update;
  select coalesce((select sum(reward) from public.objectives where done_by = auth.uid() and crew_id = crew), 0)
       - coalesce((select sum(cost) from public.redemptions where user_id = auth.uid() and crew_id = crew), 0)
  into balance;
  if balance < r.cost then raise exception 'Not enough hearts (you have %, it costs %)', balance, r.cost; end if;
  insert into public.redemptions (crew_id, reward_id, reward_name, cost, user_id) values (crew, r.id, r.name, r.cost, auth.uid());
  return balance - r.cost;
end;
$$;

revoke execute on function public.create_mission(text, text, jsonb, timestamptz), public.accept_mission(bigint, boolean),
  public.crew_scores(), public.redeem_reward(bigint) from public, anon;
grant execute on function public.create_mission(text, text, jsonb, timestamptz), public.accept_mission(bigint, boolean),
  public.crew_scores(), public.redeem_reward(bigint) to authenticated;

alter publication supabase_realtime add table public.rewards, public.redemptions;
