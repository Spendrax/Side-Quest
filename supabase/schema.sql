-- Side Quest database (Supabase / Postgres).
-- Run once in a fresh project (SQL editor). Everything a phone can read or write
-- is limited by row level security to the user's own crew.

-- ---------- Tables ----------

create type public.objective_type as enum ('money', 'chore', 'drive', 'outfit', 'food', 'love', 'gift', 'home');

create table public.crews (
  id bigint generated always as identity primary key,
  invite_code text not null unique,
  created_at timestamptz not null default now()
);

-- One row per account, created by the trigger below.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  crew_id bigint references public.crews (id) on delete set null
);
create index profiles_crew_idx on public.profiles (crew_id);

create table public.missions (
  id bigint generated always as identity primary key,
  crew_id bigint not null references public.crews (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  for_name text check (char_length(for_name) <= 60),
  status text not null default 'open' check (status in ('open', 'done')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index missions_crew_idx on public.missions (crew_id, created_at desc);
create index missions_created_by_idx on public.missions (created_by);

-- crew_id is copied here so realtime can filter objective changes by crew.
create table public.objectives (
  id bigint generated always as identity primary key,
  mission_id bigint not null references public.missions (id) on delete cascade,
  crew_id bigint not null references public.crews (id) on delete cascade,
  position int not null,
  title text not null check (char_length(title) between 1 and 120),
  details text check (char_length(details) <= 500),
  type public.objective_type not null default 'food',
  reward int not null default 1 check (reward between 1 and 3),
  place_label text check (char_length(place_label) <= 200),
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  done boolean not null default false
);
create index objectives_mission_idx on public.objectives (mission_id, position);
create index objectives_crew_idx on public.objectives (crew_id);

-- Live "blip" of a crew member who is sharing their location.
create table public.user_locations (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  crew_id bigint not null references public.crews (id) on delete cascade,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  updated_at timestamptz not null default now()
);
create index user_locations_crew_idx on public.user_locations (crew_id);

-- Web push subscriptions, one per device (keyed by its endpoint URL).
create table public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  subscription jsonb not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- ---------- Helpers ----------

-- The signed-in user's crew (security definer so policies can call it without recursion).
create function public.my_crew_id() returns bigint
language sql stable security definer set search_path = '' as $$
  select crew_id from public.profiles where id = auth.uid()
$$;

-- Make a profile for every new account, using the name typed at sign-up.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), 'Player'), 40));
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Row level security ----------

alter table public.crews enable row level security;
alter table public.profiles enable row level security;
alter table public.missions enable row level security;
alter table public.objectives enable row level security;
alter table public.user_locations enable row level security;
alter table public.push_subscriptions enable row level security;

create policy "see own crew" on public.crews for select to authenticated
  using (id = (select public.my_crew_id()));

create policy "see self and crewmates" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or crew_id = (select public.my_crew_id()));

create policy "see crew missions" on public.missions for select to authenticated
  using (crew_id = (select public.my_crew_id()));
create policy "delete crew missions" on public.missions for delete to authenticated
  using (crew_id = (select public.my_crew_id()));

create policy "see crew objectives" on public.objectives for select to authenticated
  using (crew_id = (select public.my_crew_id()));

create policy "see crew blips" on public.user_locations for select to authenticated
  using (crew_id = (select public.my_crew_id()));
create policy "share own blip" on public.user_locations for insert to authenticated
  with check (user_id = (select auth.uid()) and crew_id = (select public.my_crew_id()));
create policy "move own blip" on public.user_locations for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and crew_id = (select public.my_crew_id()));
create policy "hide own blip" on public.user_locations for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "own push subscriptions" on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------- Actions (called from the app with supabase.rpc) ----------

-- Start a crew and join it. Returns the invite code.
create function public.create_crew() returns text
language plpgsql security definer set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- no 0/O/1/I
  code text;
  new_id bigint;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    begin
      insert into public.crews (invite_code) values (code) returning id into new_id;
      exit;
    exception when unique_violation then
      -- extremely rare: try another code
    end;
  end loop;
  update public.profiles set crew_id = new_id where id = auth.uid();
  return code;
end;
$$;

-- Join a crew with its 6-letter code (max 4 people).
create function public.join_crew(code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  target bigint;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select id into target from public.crews where invite_code = upper(trim(code));
  if target is null then raise exception 'No crew has that code'; end if;
  if (select count(*) from public.profiles where crew_id = target and id <> auth.uid()) >= 4 then
    raise exception 'That crew is full';
  end if;
  update public.profiles set crew_id = target where id = auth.uid();
end;
$$;

-- Create a mission and its objectives in one go. objectives: [{title, details, type, reward, place_label, lat, lng}]
create function public.create_mission(p_name text, p_for_name text, p_objectives jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  crew bigint := public.my_crew_id();
  new_id bigint;
begin
  if crew is null then raise exception 'Join or create a crew first'; end if;
  if jsonb_typeof(p_objectives) <> 'array' or jsonb_array_length(p_objectives) not between 1 and 10 then
    raise exception 'A mission needs 1 to 10 objectives';
  end if;
  insert into public.missions (crew_id, created_by, name, for_name)
  values (crew, auth.uid(), trim(p_name), nullif(trim(p_for_name), ''))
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

-- Tick or untick one objective. The mission is passed when every objective is done.
-- Returns the mission's new status ('open' or 'done').
create function public.toggle_objective(p_objective_id bigint, p_done boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare
  m bigint;
  new_status text;
begin
  update public.objectives set done = p_done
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

-- Mark a whole mission passed (all objectives done) or reopen it.
create function public.set_mission_status(p_mission_id bigint, p_done boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.missions
  set status = case when p_done then 'done' else 'open' end,
      completed_at = case when p_done then now() end
  where id = p_mission_id and crew_id = public.my_crew_id();
  if not found then raise exception 'Mission not found'; end if;
  update public.objectives set done = p_done where mission_id = p_mission_id;
end;
$$;

-- Only signed-in users may call the actions.
revoke execute on function public.create_crew, public.join_crew, public.create_mission,
  public.toggle_objective, public.set_mission_status, public.my_crew_id from public, anon;
grant execute on function public.create_crew, public.join_crew, public.create_mission,
  public.toggle_objective, public.set_mission_status, public.my_crew_id to authenticated;
revoke execute on function public.handle_new_user from public, anon, authenticated;

-- ---------- Realtime ----------
-- Phones listen to these tables so missions and blips update live.
alter publication supabase_realtime add table public.missions, public.objectives, public.user_locations;

-- ---------- Push keys ----------
-- Web push (VAPID) key pair, made by the "push" edge function on first use.
-- RLS on with no policies: only the edge function (service role) can read it.
create table public.push_keys (
  id int primary key default 1 check (id = 1),
  public_key text not null,
  private_key text not null,
  created_at timestamptz not null default now()
);
alter table public.push_keys enable row level security;
