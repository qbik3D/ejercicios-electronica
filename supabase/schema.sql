-- ============================================================================
-- QBIK CÁTEDRA UNLaM v4.1 - ESQUEMA COMPLETO POSTGRESQL PARA SUPABASE
-- ============================================================================
-- Para instalaciones nuevas:
--   Ejecutar este archivo completo en Supabase -> SQL Editor -> New Query.
-- Si ya ejecutaste la versión v3 previa:
--   Ejecutá `supabase/migration_v4_roles.sql` en lugar de este archivo.
-- ============================================================================

-- 1. TABLA DE COMISIONES / CURSOS
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text unique not null,
  description text not null default '',
  subject_id text,
  teacher_id uuid,
  default_subjects text[] not null default '{}',
  weekly_goal_steps int not null default 10,
  strict_order boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. TABLA DE PERFILES DE USUARIO (enlazada a auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  role text not null default 'student' check (role in ('student', 'teacher', 'admin')),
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

alter table public.courses
  drop constraint if exists courses_teacher_id_fkey;
alter table public.courses
  add constraint courses_teacher_id_fkey
  foreign key (teacher_id) references public.profiles(id) on delete set null;

-- 3. INSCRIPCIONES MÚLTIPLES POR COMISIÓN
create table if not exists public.course_enrollments (
  course_id uuid not null references public.courses(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  enrolled_at timestamptz not null default now(),
  primary key (course_id, user_id)
);

-- 4. ACTIVIDAD SEMANAL (RACHAS, METAS Y DESAFÍOS)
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

-- 5. PROGRESO DE EJERCICIOS Y LECTURAS POR MATERIA
create table if not exists public.user_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id text not null,
  progress_data jsonb not null default '{}'::jsonb,
  hints_data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, subject_id)
);

-- 6. HISTORIAL DE EVENTOS DE GAMIFICACIÓN
create table if not exists public.gamification_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  event_type text not null,
  xp_delta int not null default 0,
  voltios_delta int not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 7. CONFIGURACIÓN GLOBAL DE LA PLATAFORMA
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

create index if not exists idx_courses_subject_id on public.courses(subject_id);
create index if not exists idx_courses_teacher_id on public.courses(teacher_id);
create index if not exists idx_profiles_course_id on public.profiles(course_id);
create index if not exists idx_course_enrollments_user_id on public.course_enrollments(user_id);
create index if not exists idx_weekly_activity_week_key on public.weekly_activity(week_key);
create index if not exists idx_gamification_events_user_date on public.gamification_events(user_id, created_at desc);

-- ============================================================================
-- FUNCIONES AUXILIARES Y TRIGGERS
-- ============================================================================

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

create or replace function public.is_teacher()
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
      and role in ('teacher', 'admin')
  );
$$;

create or replace function public.teacher_manages_subject(target_subject_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and (
        p.role = 'admin'
        or (
          p.role = 'teacher'
          and target_subject_id is not null
          and target_subject_id = any(coalesce(p.enabled_subjects, '{}'))
        )
      )
  );
$$;

create or replace function public.teacher_manages_course(target_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    join public.courses c on c.id = target_course_id
    where p.id = auth.uid()
      and (
        p.role = 'admin'
        or (
          p.role = 'teacher'
          and (
            c.teacher_id = p.id
            or (
              c.subject_id is not null
              and c.subject_id = any(coalesce(p.enabled_subjects, '{}'))
              and coalesce(c.default_subjects, '{}') <@ coalesce(p.enabled_subjects, '{}')
            )
            or (
              c.subject_id is null
              and coalesce(array_length(c.default_subjects, 1), 0) > 0
              and c.default_subjects <@ coalesce(p.enabled_subjects, '{}')
            )
          )
        )
      )
  );
$$;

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
  v_subject_id text := null;
  v_default_subjects text[] := '{}';
  v_final_subjects text[] := '{}';
begin
  v_full_name := nullif(trim(coalesce(new.raw_user_meta_data->>'full_name', '')), '');
  if v_full_name is null then
    v_full_name := coalesce(split_part(new.email, '@', 1), 'Estudiante');
  end if;

  v_invite_code := nullif(upper(trim(coalesce(new.raw_user_meta_data->>'invite_code', ''))), '');

  if v_invite_code is not null then
    select id, subject_id, coalesce(default_subjects, '{}')
      into v_course_id, v_subject_id, v_default_subjects
      from public.courses
     where active = true
       and upper(trim(code)) = v_invite_code
     limit 1;
  end if;

  v_final_subjects := coalesce(v_default_subjects, '{}');
  if v_subject_id is not null and not (v_subject_id = any(v_final_subjects)) then
    v_final_subjects := array_append(v_final_subjects, v_subject_id);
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
    v_final_subjects,
    (v_course_id is not null)
  )
  on conflict (id) do nothing;

  if v_course_id is not null then
    insert into public.course_enrollments (course_id, user_id)
    values (v_course_id, new.id)
    on conflict (course_id, user_id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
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
    raise exception 'No tienes permisos para modificar tu rol, comisión o materias asignadas.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_prevent_profile_privilege_escalation on public.profiles;
create trigger trg_prevent_profile_privilege_escalation
  before update on public.profiles
  for each row execute function public.prevent_profile_privilege_escalation();

-- ============================================================================
-- RPCS DE INSCRIPCIÓN, DOCENTE Y SCOREBOARDS
-- ============================================================================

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
  v_course_subjects text[];
  v_merged_subjects text[];
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Debes iniciar sesión para canjear un código de comisión.';
  end if;

  v_code := upper(trim(coalesce(invite_code, '')));
  if v_code = '' then
    raise exception 'Ingresa un código de comisión válido.';
  end if;

  select *
    into v_course
    from public.courses
   where active = true
     and upper(trim(code)) = v_code
   limit 1;

  if not found then
    raise exception 'Código de comisión inválido o inactivo.';
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if not found then
    raise exception 'Perfil de usuario no encontrado.';
  end if;

  v_course_subjects := coalesce(v_course.default_subjects, '{}');
  if v_course.subject_id is not null then
    v_course_subjects := v_course_subjects || array[v_course.subject_id];
  end if;

  select array(
    select distinct unnest(coalesce(v_profile.enabled_subjects, '{}') || v_course_subjects)
  ) into v_merged_subjects;

  insert into public.course_enrollments (course_id, user_id)
  values (v_course.id, v_uid)
  on conflict (course_id, user_id) do nothing;

  perform set_config('app.allow_invite_update', 'on', true);

  update public.profiles
     set course_id = coalesce(course_id, v_course.id),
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

create or replace function public.teacher_enroll_student_by_email(
  target_course_id uuid,
  student_email text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_course public.courses%rowtype;
  v_student public.profiles%rowtype;
  v_course_subjects text[];
  v_merged_subjects text[];
begin
  if auth.uid() is null or not public.teacher_manages_course(target_course_id) then
    raise exception 'No tienes permisos para administrar esta comisión.';
  end if;

  select * into v_course from public.courses where id = target_course_id;
  if not found then
    raise exception 'Comisión no encontrada.';
  end if;

  select *
    into v_student
    from public.profiles
   where lower(trim(email)) = lower(trim(coalesce(student_email, '')))
   limit 1;

  if not found then
    raise exception 'No existe un usuario registrado con ese correo electrónico.';
  end if;

  insert into public.course_enrollments (course_id, user_id)
  values (v_course.id, v_student.id)
  on conflict (course_id, user_id) do nothing;

  v_course_subjects := coalesce(v_course.default_subjects, '{}');
  if v_course.subject_id is not null then
    v_course_subjects := v_course_subjects || array[v_course.subject_id];
  end if;

  select array(
    select distinct unnest(coalesce(v_student.enabled_subjects, '{}') || v_course_subjects)
  ) into v_merged_subjects;

  perform set_config('app.allow_invite_update', 'on', true);

  update public.profiles
     set course_id = coalesce(course_id, v_course.id),
         enabled_subjects = coalesce(v_merged_subjects, '{}'),
         approved = true
   where id = v_student.id
   returning * into v_student;

  return jsonb_build_object(
    'user_id', v_student.id,
    'full_name', v_student.full_name,
    'email', v_student.email,
    'role', v_student.role,
    'xp_total', v_student.xp_total,
    'streak_current', v_student.streak_current
  );
end;
$$;

create or replace function public.teacher_remove_student_from_course(
  target_course_id uuid,
  target_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_course public.courses%rowtype;
  v_student public.profiles%rowtype;
  v_fallback_course_id uuid;
  v_course_subjects text[];
  v_remaining_subjects text[];
  v_next_subjects text[];
begin
  if auth.uid() is null or not public.teacher_manages_course(target_course_id) then
    raise exception 'No tienes permisos para administrar esta comisión.';
  end if;

  select * into v_course from public.courses where id = target_course_id;
  select * into v_student from public.profiles where id = target_user_id;
  if not found then
    return false;
  end if;

  delete from public.course_enrollments
   where course_id = target_course_id
     and user_id = target_user_id;

  select ce.course_id
    into v_fallback_course_id
    from public.course_enrollments ce
   where ce.user_id = target_user_id
   order by ce.enrolled_at asc
   limit 1;

  v_course_subjects := coalesce(v_course.default_subjects, '{}');
  if v_course.subject_id is not null then
    v_course_subjects := v_course_subjects || array[v_course.subject_id];
  end if;

  select coalesce(array_agg(distinct s), '{}')
    into v_remaining_subjects
    from (
      select unnest(
        coalesce(c.default_subjects, '{}') ||
        case when c.subject_id is not null then array[c.subject_id] else '{}'::text[] end
      ) as s
      from public.course_enrollments ce
      join public.courses c on c.id = ce.course_id
      where ce.user_id = target_user_id
    ) sub;

  if v_student.role = 'student' then
    select coalesce(array_agg(s), '{}')
      into v_next_subjects
      from (
        select unnest(coalesce(v_student.enabled_subjects, '{}')) as s
      ) cur
      where not (cur.s = any(v_course_subjects))
         or (cur.s = any(v_remaining_subjects));
  else
    v_next_subjects := v_student.enabled_subjects;
  end if;

  perform set_config('app.allow_invite_update', 'on', true);

  update public.profiles
     set course_id = case when course_id = target_course_id then v_fallback_course_id else course_id end,
         enabled_subjects = coalesce(v_next_subjects, '{}')
   where id = target_user_id;

  return true;
end;
$$;

create or replace function public.teacher_list_course_students(target_course_id uuid)
returns table (
  user_id uuid,
  full_name text,
  email text,
  role text,
  xp_total int,
  streak_current int,
  streak_freezes int,
  enrolled_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  with course_members as (
    select ce.user_id, ce.enrolled_at
    from public.course_enrollments ce
    where ce.course_id = target_course_id
    union
    select p.id as user_id, p.created_at as enrolled_at
    from public.profiles p
    where p.course_id = target_course_id
      and not exists (
        select 1 from public.course_enrollments ce2
        where ce2.course_id = target_course_id and ce2.user_id = p.id
      )
  )
  select
    p.id as user_id,
    p.full_name,
    p.email,
    p.role,
    p.xp_total,
    p.streak_current,
    p.streak_freezes,
    cm.enrolled_at
  from course_members cm
  join public.profiles p on p.id = cm.user_id
  where public.teacher_manages_course(target_course_id)
  order by p.role asc, p.xp_total desc, p.full_name asc;
$$;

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
  with effective_enrollments as (
    select ce.course_id, ce.user_id
    from public.course_enrollments ce
    union
    select p.course_id, p.id as user_id
    from public.profiles p
    where p.course_id is not null
  ),
  member_stats as (
    select
      p.id as user_id,
      p.full_name,
      ee.course_id,
      p.xp_total,
      p.streak_current,
      coalesce(wa.xp_earned, 0) as weekly_xp,
      coalesce(wa.steps_completed, 0) as weekly_steps
    from effective_enrollments ee
    join public.profiles p on p.id = ee.user_id
    left join public.weekly_activity wa
      on wa.user_id = p.id
     and wa.week_key = target_week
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
    coalesce(filter_course_id, p.course_id) as course_id,
    coalesce(c.name, 'Sin comisión') as course_name,
    coalesce(wa.xp_earned, 0) as weekly_xp,
    p.xp_total,
    p.streak_current,
    p.streak_best,
    coalesce(array_length(p.badges, 1), 0) as badges_count
  from public.profiles p
  left join public.courses c
    on c.id = coalesce(filter_course_id, p.course_id)
  left join public.weekly_activity wa
    on wa.user_id = p.id
   and wa.week_key = target_week
  where (
    filter_course_id is null
    or p.course_id = filter_course_id
    or exists (
      select 1
      from public.course_enrollments ce
      where ce.course_id = filter_course_id
        and ce.user_id = p.id
    )
  )
  order by weekly_xp desc, p.xp_total desc, p.streak_current desc;
$$;

grant execute on function public.redeem_course_invite_code(text) to authenticated;
grant execute on function public.teacher_enroll_student_by_email(uuid, text) to authenticated;
grant execute on function public.teacher_remove_student_from_course(uuid, uuid) to authenticated;
grant execute on function public.teacher_list_course_students(uuid) to authenticated;
grant execute on function public.get_course_scoreboard(text) to authenticated;
grant execute on function public.get_individual_scoreboard(text, uuid) to authenticated;

-- ============================================================================
-- POLÍTICAS DE SEGURIDAD POR FILA (RLS)
-- ============================================================================

alter table public.courses enable row level security;
alter table public.profiles enable row level security;
alter table public.course_enrollments enable row level security;
alter table public.weekly_activity enable row level security;
alter table public.user_progress enable row level security;
alter table public.gamification_events enable row level security;
alter table public.app_settings enable row level security;

drop policy if exists "courses_select_authenticated" on public.courses;
create policy "courses_select_authenticated"
  on public.courses for select
  to authenticated
  using (active = true or public.is_admin() or public.teacher_manages_course(id));

drop policy if exists "courses_admin_all" on public.courses;
create policy "courses_admin_all"
  on public.courses for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "courses_teacher_manage_own_subjects" on public.courses;
create policy "courses_teacher_manage_own_subjects"
  on public.courses for all
  to authenticated
  using (public.is_teacher() and public.teacher_manages_course(id))
  with check (
    public.is_teacher()
    and subject_id is not null
    and public.teacher_manages_subject(subject_id)
    and coalesce(default_subjects, '{}') <@ (
      select coalesce(p.enabled_subjects, '{}')
      from public.profiles p
      where p.id = auth.uid()
    )
    and (teacher_id is null or teacher_id = auth.uid())
  );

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

drop policy if exists "enrollments_select_own_or_manager" on public.course_enrollments;
create policy "enrollments_select_own_or_manager"
  on public.course_enrollments for select
  to authenticated
  using (
    user_id = auth.uid()
    or public.is_admin()
    or public.teacher_manages_course(course_id)
  );

drop policy if exists "enrollments_manage_teacher_or_admin" on public.course_enrollments;
create policy "enrollments_manage_teacher_or_admin"
  on public.course_enrollments for all
  to authenticated
  using (public.is_admin() or public.teacher_manages_course(course_id))
  with check (public.is_admin() or public.teacher_manages_course(course_id));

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

drop policy if exists "user_progress_own_or_admin" on public.user_progress;
create policy "user_progress_own_or_admin"
  on public.user_progress for all
  to authenticated
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id or public.is_admin());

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
-- PROMOVER A ADMINISTRADOR O DOCENTE
-- ============================================================================
-- update public.profiles
-- set role = 'admin',
--     approved = true,
--     enabled_subjects = array['electronica-1', 'circuitos-3', 'electronica-aplicada-1', 'electronica-2']
-- where email = 'tu-email@ejemplo.com';
