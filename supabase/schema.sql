-- ============================================================================
-- QBIK CÁTEDRA INTERACTIVA - ESQUEMA POSTGRESQL PARA SUPABASE (AUTH + RLS)
-- ============================================================================
-- Instrucciones:
-- 1. Abre tu proyecto en Supabase -> SQL Editor -> New Query.
-- 2. Pega y ejecuta este archivo completo.
-- 3. Copia URL y Anon Key en js/supabase-config.js.
-- ============================================================================

-- 1. TABLA DE CURSOS / COMISIONES
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text unique not null,
  description text not null default '',
  default_subjects text[] not null default '{}',
  weekly_goal_steps int not null default 10,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. TABLA DE PERFILES DE USUARIO (enlazada a auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  role text not null default 'student' check (role in ('student', 'admin')),
  course_id uuid references public.courses(id) on delete set null,
  enabled_subjects text[] not null default '{}',
  approved boolean not null default false,
  xp_total int not null default 0,
  voltios int not null default 50,
  streak_current int not null default 0,
  streak_best int not null default 0,
  streak_last_completed_week text,
  streak_freezes int not null default 1,
  streak_broken_from int not null default 0,
  rescue_deadline timestamptz,
  rescue_progress int not null default 0,
  double_xp_active boolean not null default false,
  badges text[] not null default '{}',
  stats jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. ACTIVIDAD SEMANAL (RACHAS, METAS Y DESAFÍOS)
create table if not exists public.weekly_activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  week_key text not null,
  steps_completed int not null default 0,
  exercises_completed int not null default 0,
  xp_earned int not null default 0,
  perfect_steps int not null default 0,
  goal_met boolean not null default false,
  freeze_used boolean not null default false,
  challenge_completed boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (user_id, week_key)
);

-- 4. PROGRESO DE EJERCICIOS POR MATERIA
create table if not exists public.user_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id text not null,
  progress_data jsonb not null default '{}'::jsonb,
  hints_data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, subject_id)
);

-- 5. HISTORIAL DE EVENTOS DE GAMIFICACIÓN
create table if not exists public.gamification_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  event_type text not null,
  xp_delta int not null default 0,
  voltios_delta int not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 6. CONFIGURACIÓN GLOBAL DE LA PLATAFORMA
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

insert into public.app_settings (key, value)
values (
  'gamification',
  '{
    "weeklyGoalSteps": 10,
    "freezeCost": 80,
    "rescueExtendCost": 60,
    "doubleXpCost": 50,
    "rescueStepsRequired": 3,
    "rescueWindowHours": 48,
    "activeChallengeId": "precision-5"
  }'::jsonb
)
on conflict (key) do nothing;

-- Índices útiles
create index if not exists idx_profiles_course_id on public.profiles(course_id);
create index if not exists idx_weekly_activity_week_key on public.weekly_activity(week_key);
create index if not exists idx_gamification_events_user_date on public.gamification_events(user_id, created_at desc);

-- ============================================================================
-- FUNCIONES AUXILIARES Y TRIGGERS
-- ============================================================================

-- Actualización automática de updated_at
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_weekly_activity_updated_at on public.weekly_activity;
create trigger trg_weekly_activity_updated_at
  before update on public.weekly_activity
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_user_progress_updated_at on public.user_progress;
create trigger trg_user_progress_updated_at
  before update on public.user_progress
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_app_settings_updated_at on public.app_settings;
create trigger trg_app_settings_updated_at
  before update on public.app_settings
  for each row execute function public.touch_updated_at();

-- Helper SECURITY DEFINER para consultar si el usuario actual es admin sin recursión RLS
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- Trigger: crear perfil automáticamente al registrarse en auth.users
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_full_name text;
  v_invite_code text;
  v_course_id uuid := null;
  v_default_subjects text[] := '{}';
begin
  v_full_name := nullif(trim(coalesce(new.raw_user_meta_data->>'full_name', '')), '');
  if v_full_name is null then
    v_full_name := coalesce(split_part(new.email, '@', 1), 'Estudiante');
  end if;

  v_invite_code := nullif(upper(trim(coalesce(new.raw_user_meta_data->>'invite_code', ''))), '');

  if v_invite_code is not null then
    select id, coalesce(default_subjects, '{}')
      into v_course_id, v_default_subjects
      from public.courses
     where active = true
       and upper(trim(code)) = v_invite_code
     limit 1;
  end if;

  insert into public.profiles (
    id,
    email,
    full_name,
    role,
    course_id,
    enabled_subjects,
    approved
  )
  values (
    new.id,
    coalesce(new.email, ''),
    v_full_name,
    'student',
    v_course_id,
    coalesce(v_default_subjects, '{}'),
    (v_course_id is not null)
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Trigger: impedir escalación de privilegios por el alumno en public.profiles
create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Permitir cambios desde SQL Editor (auth.uid() is null), service_role, admins o RPC controlada de canje de código
  if auth.uid() is null
     or coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role'
     or coalesce(current_setting('app.allow_invite_update', true), '') = 'on'
     or public.is_admin() then
    return new;
  end if;

  if new.role is distinct from old.role
     or new.enabled_subjects is distinct from old.enabled_subjects
     or new.course_id is distinct from old.course_id
     or new.approved is distinct from old.approved then
    raise exception 'No tienes permisos para modificar tu rol, curso o materias asignadas.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_prevent_profile_privilege_escalation on public.profiles;
create trigger trg_prevent_profile_privilege_escalation
  before update on public.profiles
  for each row execute function public.prevent_profile_privilege_escalation();

-- RPC: Canjear código de invitación de curso estando autenticado
create or replace function public.redeem_course_invite_code(invite_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_code text;
  v_course public.courses%rowtype;
  v_profile public.profiles%rowtype;
  v_merged_subjects text[];
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Debes iniciar sesión para canjear un código de curso.';
  end if;

  v_code := upper(trim(coalesce(invite_code, '')));
  if v_code = '' then
    raise exception 'Ingresa un código de curso válido.';
  end if;

  select *
    into v_course
    from public.courses
   where active = true
     and upper(trim(code)) = v_code
   limit 1;

  if not found then
    raise exception 'Código de curso inválido o inactivo.';
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if not found then
    raise exception 'Perfil de usuario no encontrado.';
  end if;

  select array(
    select distinct unnest(
      coalesce(v_profile.enabled_subjects, '{}') || coalesce(v_course.default_subjects, '{}')
    )
  ) into v_merged_subjects;

  perform set_config('app.allow_invite_update', 'on', true);

  update public.profiles
     set course_id = v_course.id,
         enabled_subjects = coalesce(v_merged_subjects, '{}'),
         approved = true
   where id = v_uid
   returning * into v_profile;

  return jsonb_build_object(
    'profile', to_jsonb(v_profile),
    'course', to_jsonb(v_course)
  );
end;
$$;

-- RPC: Scoreboard / Copa entre Cursos (por promedio semanal de XP)
create or replace function public.get_course_scoreboard(target_week text)
returns table (
  course_id uuid,
  course_name text,
  course_code text,
  weekly_goal_steps int,
  member_count bigint,
  active_members bigint,
  total_weekly_xp bigint,
  avg_weekly_xp numeric,
  total_all_time_xp bigint,
  avg_streak numeric,
  top_student_name text
)
language sql
stable
security definer
set search_path = public
as $$
  with member_stats as (
    select
      p.id as user_id,
      p.full_name,
      p.course_id,
      p.xp_total,
      p.streak_current,
      coalesce(wa.xp_earned, 0) as weekly_xp,
      coalesce(wa.steps_completed, 0) as weekly_steps
    from public.profiles p
    left join public.weekly_activity wa
      on wa.user_id = p.id
     and wa.week_key = target_week
    where p.course_id is not null
  )
  select
    c.id as course_id,
    c.name as course_name,
    c.code as course_code,
    c.weekly_goal_steps,
    count(ms.user_id) as member_count,
    count(ms.user_id) filter (where ms.weekly_steps > 0 or ms.weekly_xp > 0) as active_members,
    coalesce(sum(ms.weekly_xp), 0)::bigint as total_weekly_xp,
    round(
      coalesce(sum(ms.weekly_xp), 0)::numeric / greatest(count(ms.user_id), 1),
      1
    ) as avg_weekly_xp,
    coalesce(sum(ms.xp_total), 0)::bigint as total_all_time_xp,
    round(
      coalesce(avg(ms.streak_current), 0)::numeric,
      1
    ) as avg_streak,
    (
      select ms2.full_name
      from member_stats ms2
      where ms2.course_id = c.id
      order by ms2.weekly_xp desc, ms2.xp_total desc
      limit 1
    ) as top_student_name
  from public.courses c
  left join member_stats ms on ms.course_id = c.id
  where c.active = true
  group by c.id, c.name, c.code, c.weekly_goal_steps
  order by avg_weekly_xp desc, total_weekly_xp desc, member_count desc;
$$;

-- RPC: Ranking Individual (Global o filtrado por curso)
create or replace function public.get_individual_scoreboard(
  target_week text,
  filter_course_id uuid default null
)
returns table (
  user_id uuid,
  full_name text,
  course_id uuid,
  course_name text,
  weekly_xp int,
  xp_total int,
  streak_current int,
  streak_best int,
  badges_count int
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id as user_id,
    p.full_name,
    p.course_id,
    coalesce(c.name, 'Sin curso') as course_name,
    coalesce(wa.xp_earned, 0) as weekly_xp,
    p.xp_total,
    p.streak_current,
    p.streak_best,
    coalesce(array_length(p.badges, 1), 0) as badges_count
  from public.profiles p
  left join public.courses c on c.id = p.course_id
  left join public.weekly_activity wa
    on wa.user_id = p.id
   and wa.week_key = target_week
  where (filter_course_id is null or p.course_id = filter_course_id)
  order by weekly_xp desc, p.xp_total desc, p.streak_current desc;
$$;

-- Permisos de ejecución para RPCs
grant execute on function public.redeem_course_invite_code(text) to authenticated;
grant execute on function public.get_course_scoreboard(text) to authenticated;
grant execute on function public.get_individual_scoreboard(text, uuid) to authenticated;

-- ============================================================================
-- POLÍTICAS DE SEGURIDAD POR FILA (RLS)
-- ============================================================================

alter table public.courses enable row level security;
alter table public.profiles enable row level security;
alter table public.weekly_activity enable row level security;
alter table public.user_progress enable row level security;
alter table public.gamification_events enable row level security;
alter table public.app_settings enable row level security;

-- courses
drop policy if exists "courses_select_authenticated" on public.courses;
create policy "courses_select_authenticated"
  on public.courses for select
  to authenticated
  using (active = true or public.is_admin());

drop policy if exists "courses_admin_all" on public.courses;
create policy "courses_admin_all"
  on public.courses for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- profiles
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

-- weekly_activity
drop policy if exists "weekly_activity_select_own_or_admin" on public.weekly_activity;
create policy "weekly_activity_select_own_or_admin"
  on public.weekly_activity for select
  to authenticated
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "weekly_activity_insert_own" on public.weekly_activity;
create policy "weekly_activity_insert_own"
  on public.weekly_activity for insert
  to authenticated
  with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "weekly_activity_update_own" on public.weekly_activity;
create policy "weekly_activity_update_own"
  on public.weekly_activity for update
  to authenticated
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id or public.is_admin());

-- user_progress
drop policy if exists "user_progress_own_or_admin" on public.user_progress;
create policy "user_progress_own_or_admin"
  on public.user_progress for all
  to authenticated
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id or public.is_admin());

-- gamification_events
drop policy if exists "gamification_events_select_own_or_admin" on public.gamification_events;
create policy "gamification_events_select_own_or_admin"
  on public.gamification_events for select
  to authenticated
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "gamification_events_insert_own_or_admin" on public.gamification_events;
create policy "gamification_events_insert_own_or_admin"
  on public.gamification_events for insert
  to authenticated
  with check (auth.uid() = user_id or public.is_admin());

-- app_settings
drop policy if exists "app_settings_select_authenticated" on public.app_settings;
create policy "app_settings_select_authenticated"
  on public.app_settings for select
  to authenticated
  using (true);

drop policy if exists "app_settings_admin_all" on public.app_settings;
create policy "app_settings_admin_all"
  on public.app_settings for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ============================================================================
-- DATOS INICIALES OPCIONALES (DESCOMENTAR SI DESEAS CURSOS LISTOS)
-- ============================================================================
/*
insert into public.courses (name, code, description, default_subjects, weekly_goal_steps)
values
  ('Electrónica I - Turno Noche', 'E1-TN26', 'Comisión 2026 de Electrónica I', array['electronica-1'], 10),
  ('Teoría de Circuitos III - 2026', 'TC3-26', 'Curso de Síntesis de Redes y Cuadripolos', array['circuitos-3', 'electronica-1'], 10),
  ('Electrónica Aplicada I - Mañana', 'EA1-TM26', 'Comisión de Amplificadores y Realimentación', array['electronica-aplicada-1', 'electronica-2'], 10)
on conflict (code) do nothing;
*/

-- ============================================================================
-- PROMOVER A ADMINISTRADOR (EJECUTAR LUEGO DE REGISTRAR TU USUARIO)
-- ============================================================================
-- update public.profiles
-- set role = 'admin',
--     approved = true,
--     enabled_subjects = array['electronica-1', 'circuitos-3', 'electronica-aplicada-1', 'electronica-2']
-- where email = 'tu-email@ejemplo.com';
