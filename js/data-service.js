/**
 * CAPA DE ACCESO A DATOS DUAL (SUPABASE + MODO DEMO LOCAL) - QBIK CÁTEDRA
 * Abstrae Auth, Perfiles, Cursos, Progreso, Gamificación y Scoreboards.
 */

window.DataService = {
  _client: null,
  DEMO_DB_KEY: 'qbik_demo_db_v1',
  PENDING_SYNC_KEY: 'qbik_pending_sync_v1',

  // Helper interno ISO Week para inicializar fechas coherentes sin depender de otros scripts
  _getISOWeekKey(date = new Date()) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  },

  _getOffsetWeekKey(deltaWeeks) {
    const d = new Date();
    d.setDate(d.getDate() + deltaWeeks * 7);
    return this._getISOWeekKey(d);
  },

  isSupabaseMode() {
    const cfg = window.SUPABASE_CONFIG;
    return !!(
      cfg &&
      typeof cfg.url === 'string' &&
      cfg.url.trim().startsWith('http') &&
      typeof cfg.anonKey === 'string' &&
      cfg.anonKey.trim().length > 20 &&
      !cfg.forceDemoMode &&
      window.supabase &&
      typeof window.supabase.createClient === 'function'
    );
  },

  getMode() {
    return this.isSupabaseMode() ? 'supabase' : 'demo';
  },

  getClient() {
    if (!this.isSupabaseMode()) return null;
    if (!this._client) {
      this._client = window.supabase.createClient(
        window.SUPABASE_CONFIG.url.trim(),
        window.SUPABASE_CONFIG.anonKey.trim(),
        {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true
          }
        }
      );
    }
    return this._client;
  },

  // ========================================================================
  // MODO DEMO LOCAL (SEED & PERSISTENCIA EN LOCALSTORAGE)
  // ========================================================================

  _getDemoDb() {
    try {
      const raw = localStorage.getItem(this.DEMO_DB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed.course_enrollments)) {
          parsed.course_enrollments = (parsed.users || [])
            .filter((u) => u.course_id)
            .map((u) => ({
              course_id: u.course_id,
              user_id: u.id,
              enrolled_at: u.created_at || new Date().toISOString()
            }));
          this._saveDemoDb(parsed);
        }
        return parsed;
      }
    } catch (e) {
      console.warn('Error leyendo Demo DB, regenerando semilla:', e);
    }
    const seeded = this._seedDemoDb();
    this._saveDemoDb(seeded);
    return seeded;
  },

  _saveDemoDb(db) {
    try {
      localStorage.setItem(this.DEMO_DB_KEY, JSON.stringify(db));
    } catch (e) {
      console.error('Error guardando Demo DB:', e);
    }
  },

  resetDemoDb() {
    const seeded = this._seedDemoDb();
    this._saveDemoDb(seeded);
    return seeded;
  },

  _seedDemoDb() {
    const currentWeek = this._getISOWeekKey();
    const prevWeek = this._getOffsetWeekKey(-1);
    const nowIso = new Date().toISOString();

    const courses = [
      {
        id: 'curso-tc3-26',
        name: 'Teoría de Circuitos III - Comisión M1',
        code: 'TC3-26',
        description: 'UNLaM · Comisión M1 de Síntesis de Redes y Cuadripolos',
        subject_id: 'circuitos-3',
        teacher_id: 'demo-teacher-1',
        default_subjects: ['circuitos-3'],
        weekly_goal_steps: 10,
        strict_order: true,
        active: true,
        created_at: nowIso
      },
      {
        id: 'curso-e1-tn',
        name: 'Electrónica I - Turno Noche',
        code: 'E1-TN26',
        description: 'UNLaM · Comisión Turno Noche: Continua, Diodos y BJT',
        subject_id: 'electronica-1',
        teacher_id: 'demo-admin-1',
        default_subjects: ['electronica-1'],
        weekly_goal_steps: 10,
        strict_order: true,
        active: true,
        created_at: nowIso
      },
      {
        id: 'curso-ea1-tm',
        name: 'Electrónica Aplicada I - Mañana',
        code: 'EA1-TM26',
        description: 'UNLaM · Comisión Mañana: Señales Fuertes y Realimentación',
        subject_id: 'electronica-aplicada-1',
        teacher_id: null,
        default_subjects: ['electronica-aplicada-1', 'electronica-2'],
        weekly_goal_steps: 10,
        strict_order: true,
        active: true,
        created_at: nowIso
      }
    ];

    const users = [
      {
        id: 'demo-admin-1',
        email: 'admin@qbik.com.ar',
        password_demo: 'admin123',
        full_name: 'Ing. Gonzalo Admin',
        role: 'admin',
        course_id: 'curso-tc3-26',
        enabled_subjects: ['electronica-1', 'circuitos-3', 'electronica-aplicada-1', 'electronica-2'],
        approved: true,
        xp_total: 1620,
        voltios: 240,
        streak_current: 5,
        streak_best: 6,
        streak_last_completed_week: currentWeek,
        streak_freezes: 2,
        streak_broken_from: 0,
        rescue_deadline: null,
        rescue_progress: 0,
        double_xp_active: false,
        badges: ['primer_paso', 'primer_ejercicio', 'precision_quirurgica', 'racha_2', 'racha_4', 'polimata'],
        stats: { awardedSteps: {}, perfectStepsTotal: 22, exercisesCompletedTotal: 6, streakFreezeCount: 2 },
        created_at: nowIso,
        updated_at: nowIso
      },
      {
        id: 'demo-teacher-1',
        email: 'docente@qbik.com.ar',
        password_demo: 'docente123',
        full_name: 'Ing. Marcelo Márquez (Docente)',
        role: 'teacher',
        course_id: 'curso-tc3-26',
        enabled_subjects: ['circuitos-3'],
        approved: true,
        xp_total: 980,
        voltios: 150,
        streak_current: 4,
        streak_best: 4,
        streak_last_completed_week: currentWeek,
        streak_freezes: 1,
        streak_broken_from: 0,
        rescue_deadline: null,
        rescue_progress: 0,
        double_xp_active: false,
        badges: ['primer_paso', 'primer_ejercicio'],
        stats: { awardedSteps: {}, perfectStepsTotal: 10, exercisesCompletedTotal: 3 },
        created_at: nowIso,
        updated_at: nowIso
      },
      {
        id: 'demo-student-1',
        email: 'alumno@qbik.com.ar',
        password_demo: 'alumno123',
        full_name: 'Gonzalo Nieto',
        role: 'student',
        course_id: 'curso-tc3-26',
        enabled_subjects: ['electronica-1', 'circuitos-3'],
        approved: true,
        xp_total: 740,
        voltios: 120,
        streak_current: 3,
        streak_best: 4,
        streak_last_completed_week: prevWeek,
        streak_freezes: 1,
        streak_broken_from: 0,
        rescue_deadline: null,
        rescue_progress: 0,
        double_xp_active: false,
        badges: ['primer_paso', 'primer_ejercicio', 'racha_2'],
        stats: { awardedSteps: {}, perfectStepsTotal: 9, exercisesCompletedTotal: 3, streakFreezeCount: 1 },
        created_at: nowIso,
        updated_at: nowIso
      },
      {
        id: 'demo-peer-1',
        email: 'valentina.r@est.qbik.com.ar',
        password_demo: 'demo1234',
        full_name: 'Valentina Ríos',
        role: 'student',
        course_id: 'curso-tc3-26',
        enabled_subjects: ['circuitos-3', 'electronica-1'],
        approved: true,
        xp_total: 1180,
        voltios: 165,
        streak_current: 4,
        streak_best: 4,
        streak_last_completed_week: currentWeek,
        streak_freezes: 2,
        streak_broken_from: 0,
        rescue_deadline: null,
        rescue_progress: 0,
        double_xp_active: false,
        badges: ['primer_paso', 'primer_ejercicio', 'precision_quirurgica', 'racha_2', 'racha_4'],
        stats: { awardedSteps: {}, perfectStepsTotal: 14, exercisesCompletedTotal: 4 },
        created_at: nowIso,
        updated_at: nowIso
      },
      {
        id: 'demo-peer-2',
        email: 'lucas.m@est.qbik.com.ar',
        password_demo: 'demo1234',
        full_name: 'Lucas Méndez',
        role: 'student',
        course_id: 'curso-e1-tn',
        enabled_subjects: ['electronica-1'],
        approved: true,
        xp_total: 1050,
        voltios: 95,
        streak_current: 4,
        streak_best: 5,
        streak_last_completed_week: currentWeek,
        streak_freezes: 1,
        streak_broken_from: 0,
        rescue_deadline: null,
        rescue_progress: 0,
        double_xp_active: false,
        badges: ['primer_paso', 'primer_ejercicio', 'racha_2', 'racha_4'],
        stats: { awardedSteps: {}, perfectStepsTotal: 11, exercisesCompletedTotal: 4 },
        created_at: nowIso,
        updated_at: nowIso
      },
      {
        id: 'demo-peer-3',
        email: 'sofia.p@est.qbik.com.ar',
        password_demo: 'demo1234',
        full_name: 'Sofía Peralta',
        role: 'student',
        course_id: 'curso-e1-tn',
        enabled_subjects: ['electronica-1'],
        approved: true,
        xp_total: 820,
        voltios: 140,
        streak_current: 2,
        streak_best: 3,
        streak_last_completed_week: currentWeek,
        streak_freezes: 1,
        streak_broken_from: 0,
        rescue_deadline: null,
        rescue_progress: 0,
        double_xp_active: false,
        badges: ['primer_paso', 'primer_ejercicio', 'racha_2'],
        stats: { awardedSteps: {}, perfectStepsTotal: 8, exercisesCompletedTotal: 3 },
        created_at: nowIso,
        updated_at: nowIso
      },
      {
        id: 'demo-peer-4',
        email: 'mateo.g@est.qbik.com.ar',
        password_demo: 'demo1234',
        full_name: 'Mateo Giménez',
        role: 'student',
        course_id: 'curso-ea1-tm',
        enabled_subjects: ['electronica-aplicada-1', 'electronica-2'],
        approved: true,
        xp_total: 1490,
        voltios: 190,
        streak_current: 6,
        streak_best: 6,
        streak_last_completed_week: currentWeek,
        streak_freezes: 2,
        streak_broken_from: 0,
        rescue_deadline: null,
        rescue_progress: 0,
        double_xp_active: false,
        badges: ['primer_paso', 'primer_ejercicio', 'precision_quirurgica', 'racha_2', 'racha_4', 'desafio_semanal'],
        stats: { awardedSteps: {}, perfectStepsTotal: 19, exercisesCompletedTotal: 5 },
        created_at: nowIso,
        updated_at: nowIso
      },
      {
        id: 'demo-peer-5',
        email: 'camila.d@est.qbik.com.ar',
        password_demo: 'demo1234',
        full_name: 'Camila Duarte',
        role: 'student',
        course_id: 'curso-ea1-tm',
        enabled_subjects: ['electronica-aplicada-1', 'electronica-2'],
        approved: true,
        xp_total: 610,
        voltios: 85,
        streak_current: 2,
        streak_best: 2,
        streak_last_completed_week: prevWeek,
        streak_freezes: 1,
        streak_broken_from: 0,
        rescue_deadline: null,
        rescue_progress: 0,
        double_xp_active: false,
        badges: ['primer_paso', 'racha_2'],
        stats: { awardedSteps: {}, perfectStepsTotal: 6, exercisesCompletedTotal: 2 },
        created_at: nowIso,
        updated_at: nowIso
      },
      {
        id: 'demo-pending-1',
        email: 'nuevo.alumno@est.qbik.com.ar',
        password_demo: 'demo1234',
        full_name: 'Tomás Alvarez (Sin asignar)',
        role: 'student',
        course_id: null,
        enabled_subjects: [],
        approved: false,
        xp_total: 0,
        voltios: 50,
        streak_current: 0,
        streak_best: 0,
        streak_last_completed_week: null,
        streak_freezes: 1,
        streak_broken_from: 0,
        rescue_deadline: null,
        rescue_progress: 0,
        double_xp_active: false,
        badges: [],
        stats: { awardedSteps: {}, perfectStepsTotal: 0, exercisesCompletedTotal: 0 },
        created_at: nowIso,
        updated_at: nowIso
      }
    ];

    const weekly_activity = [
      { id: 'wa-admin', user_id: 'demo-admin-1', week_key: currentWeek, steps_completed: 11, exercises_completed: 2, xp_earned: 410, perfect_steps: 6, goal_met: true, freeze_used: false, challenge_completed: true, updated_at: nowIso },
      { id: 'wa-stu1', user_id: 'demo-student-1', week_key: currentWeek, steps_completed: 6, exercises_completed: 1, xp_earned: 225, perfect_steps: 3, goal_met: false, freeze_used: false, challenge_completed: false, updated_at: nowIso },
      { id: 'wa-p1', user_id: 'demo-peer-1', week_key: currentWeek, steps_completed: 12, exercises_completed: 3, xp_earned: 460, perfect_steps: 7, goal_met: true, freeze_used: false, challenge_completed: true, updated_at: nowIso },
      { id: 'wa-p2', user_id: 'demo-peer-2', week_key: currentWeek, steps_completed: 10, exercises_completed: 2, xp_earned: 375, perfect_steps: 5, goal_met: true, freeze_used: false, challenge_completed: true, updated_at: nowIso },
      { id: 'wa-p3', user_id: 'demo-peer-3', week_key: currentWeek, steps_completed: 7, exercises_completed: 1, xp_earned: 240, perfect_steps: 4, goal_met: false, freeze_used: false, challenge_completed: false, updated_at: nowIso },
      { id: 'wa-p4', user_id: 'demo-peer-4', week_key: currentWeek, steps_completed: 14, exercises_completed: 3, xp_earned: 510, perfect_steps: 8, goal_met: true, freeze_used: false, challenge_completed: true, updated_at: nowIso },
      { id: 'wa-p5', user_id: 'demo-peer-5', week_key: currentWeek, steps_completed: 5, exercises_completed: 1, xp_earned: 185, perfect_steps: 2, goal_met: false, freeze_used: false, challenge_completed: false, updated_at: nowIso }
    ];

    const gamification_events = [
      {
        id: 'ev-demo-1',
        user_id: 'demo-student-1',
        event_type: 'streak_goal_met',
        xp_delta: 100,
        voltios_delta: 30,
        metadata: { label: 'Meta semanal alcanzada (semana anterior)', streak: 3 },
        created_at: new Date(Date.now() - 86400000 * 3).toISOString()
      },
      {
        id: 'ev-demo-2',
        user_id: 'demo-student-1',
        event_type: 'exercise_completed',
        xp_delta: 65,
        voltios_delta: 25,
        metadata: { label: 'Ejercicio completado sin pistas en Circuitos III' },
        created_at: new Date(Date.now() - 3600000 * 6).toISOString()
      }
    ];

    const settings = {
      weeklyGoalSteps: 10,
      freezeCost: 80,
      rescueExtendCost: 60,
      doubleXpCost: 50,
      rescueStepsRequired: 3,
      rescueWindowHours: 48,
      activeChallengeId: 'precision-5'
    };

    const course_enrollments = [
      { course_id: 'curso-tc3-26', user_id: 'demo-student-1', enrolled_at: nowIso },
      { course_id: 'curso-e1-tn', user_id: 'demo-student-1', enrolled_at: nowIso },
      { course_id: 'curso-tc3-26', user_id: 'demo-peer-1', enrolled_at: nowIso },
      { course_id: 'curso-e1-tn', user_id: 'demo-peer-2', enrolled_at: nowIso },
      { course_id: 'curso-e1-tn', user_id: 'demo-peer-3', enrolled_at: nowIso },
      { course_id: 'curso-ea1-tm', user_id: 'demo-peer-4', enrolled_at: nowIso },
      { course_id: 'curso-ea1-tm', user_id: 'demo-peer-5', enrolled_at: nowIso }
    ];

    return {
      courses,
      course_enrollments,
      users,
      weekly_activity,
      user_progress: {},
      gamification_events,
      settings,
      sessionUserId: null
    };
  },

  _clone(obj) {
    return obj ? JSON.parse(JSON.stringify(obj)) : obj;
  },

  // ========================================================================
  // AUTENTICACIÓN Y SESIÓN
  // ========================================================================

  async getSession() {
    if (this.isSupabaseMode()) {
      const sb = this.getClient();
      const { data: { session }, error } = await sb.auth.getSession();
      if (error || !session || !session.user) return null;

      const profile = await this._fetchSupabaseProfile(session.user.id);
      if (!profile) return null;
      return { user: session.user, profile };
    }

    const db = this._getDemoDb();
    if (!db.sessionUserId) return null;
    const profile = db.users.find((u) => u.id === db.sessionUserId);
    if (!profile) {
      db.sessionUserId = null;
      this._saveDemoDb(db);
      return null;
    }
    return {
      user: { id: profile.id, email: profile.email },
      profile: this._clone(profile)
    };
  },

  async _fetchSupabaseProfile(userId) {
    const sb = this.getClient();
    const { data, error } = await sb
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      console.warn('Error cargando perfil Supabase:', error);
      return null;
    }
    return data;
  },

  async refreshProfile(userId) {
    if (this.isSupabaseMode()) {
      return await this._fetchSupabaseProfile(userId);
    }
    const db = this._getDemoDb();
    const user = db.users.find((u) => u.id === userId);
    return user ? this._clone(user) : null;
  },

  async signIn(email, password) {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || !password) {
      throw new Error('Completa tu email y contraseña.');
    }

    if (this.isSupabaseMode()) {
      const sb = this.getClient();
      const { data, error } = await sb.auth.signInWithPassword({
        email: cleanEmail,
        password
      });
      if (error) {
        throw new Error(this._translateAuthError(error.message));
      }
      const profile = await this._fetchSupabaseProfile(data.user.id);
      if (!profile) {
        throw new Error('No se encontró el perfil del usuario en la base de datos.');
      }
      return { user: data.user, profile };
    }

    const db = this._getDemoDb();
    const user = db.users.find(
      (u) => u.email.toLowerCase() === cleanEmail && u.password_demo === password
    );
    if (!user) {
      throw new Error('Credenciales inválidas. En modo demo podés probar con alumno@qbik.com.ar / alumno123 o admin@qbik.com.ar / admin123.');
    }
    db.sessionUserId = user.id;
    this._saveDemoDb(db);
    return {
      user: { id: user.id, email: user.email },
      profile: this._clone(user)
    };
  },

  async signUp({ email, password, fullName, inviteCode }) {
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanName = (fullName || '').trim();
    const cleanCode = (inviteCode || '').trim().toUpperCase();

    if (!cleanName || !cleanEmail || !password) {
      throw new Error('Completa nombre completo, email y contraseña.');
    }
    if (password.length < 6) {
      throw new Error('La contraseña debe tener al menos 6 caracteres.');
    }

    if (this.isSupabaseMode()) {
      const sb = this.getClient();
      const signUpOptions = {
        data: {
          full_name: cleanName,
          invite_code: cleanCode || null
        }
      };
      if (typeof window !== 'undefined' && window.location && window.location.origin && window.location.origin !== 'null') {
        signUpOptions.emailRedirectTo = window.location.origin + window.location.pathname;
      }

      const { data, error } = await sb.auth.signUp({
        email: cleanEmail,
        password,
        options: signUpOptions
      });
      if (error) {
        throw new Error(this._translateAuthError(error.message));
      }

      // Si Supabase requiere confirmación de email, session será null
      if (!data.session) {
        return {
          user: data.user,
          profile: null,
          needsEmailConfirm: true
        };
      }

      // Esperar brevemente al trigger on_auth_user_created si hace falta
      let profile = await this._fetchSupabaseProfile(data.user.id);
      if (!profile) {
        await new Promise((r) => setTimeout(r, 450));
        profile = await this._fetchSupabaseProfile(data.user.id);
      }
      return { user: data.user, profile, needsEmailConfirm: false };
    }

    const db = this._getDemoDb();
    if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      throw new Error('Ya existe una cuenta registrada con ese email.');
    }

    let matchedCourse = null;
    if (cleanCode) {
      matchedCourse = db.courses.find(
        (c) => c.active && c.code.trim().toUpperCase() === cleanCode
      );
      if (!matchedCourse) {
        throw new Error(`El código de curso "${cleanCode}" no existe o está inactivo.`);
      }
    }

    const nowIso = new Date().toISOString();
    const newUser = {
      id: `demo-user-${Date.now()}`,
      email: cleanEmail,
      password_demo: password,
      full_name: cleanName,
      role: 'student',
      course_id: matchedCourse ? matchedCourse.id : null,
      enabled_subjects: matchedCourse ? [...matchedCourse.default_subjects] : [],
      approved: !!matchedCourse,
      xp_total: 0,
      voltios: 50,
      streak_current: 0,
      streak_best: 0,
      streak_last_completed_week: null,
      streak_freezes: 1,
      streak_broken_from: 0,
      rescue_deadline: null,
      rescue_progress: 0,
      double_xp_active: false,
      badges: [],
      stats: { awardedSteps: {}, perfectStepsTotal: 0, exercisesCompletedTotal: 0 },
      created_at: nowIso,
      updated_at: nowIso
    };

    db.users.push(newUser);
    if (matchedCourse) {
      if (!Array.isArray(db.course_enrollments)) db.course_enrollments = [];
      db.course_enrollments.push({
        course_id: matchedCourse.id,
        user_id: newUser.id,
        enrolled_at: nowIso
      });
    }
    db.sessionUserId = newUser.id;
    this._saveDemoDb(db);
    return {
      user: { id: newUser.id, email: newUser.email },
      profile: this._clone(newUser),
      needsEmailConfirm: false
    };
  },

  async signOut() {
    if (this.isSupabaseMode()) {
      const sb = this.getClient();
      await sb.auth.signOut();
      return;
    }
    const db = this._getDemoDb();
    db.sessionUserId = null;
    this._saveDemoDb(db);
  },

  async redeemInviteCode(userId, code) {
    const cleanCode = (code || '').trim().toUpperCase();
    if (!cleanCode) {
      throw new Error('Ingresa un código de curso válido.');
    }

    if (this.isSupabaseMode()) {
      const sb = this.getClient();
      const { data, error } = await sb.rpc('redeem_course_invite_code', {
        invite_code: cleanCode
      });
      if (error) {
        throw new Error(error.message || 'No se pudo canjear el código de curso.');
      }
      return data; // { profile, course }
    }

    const db = this._getDemoDb();
    const course = db.courses.find(
      (c) => c.active && c.code.trim().toUpperCase() === cleanCode
    );
    if (!course) {
      throw new Error(`Código de curso "${cleanCode}" inválido o inactivo.`);
    }
    const user = db.users.find((u) => u.id === userId);
    if (!user) throw new Error('Usuario no encontrado.');

    const courseSubjects = [
      ...(course.default_subjects || []),
      ...(course.subject_id ? [course.subject_id] : [])
    ];
    const merged = Array.from(
      new Set([...(user.enabled_subjects || []), ...courseSubjects])
    );
    if (!user.course_id) user.course_id = course.id;
    user.enabled_subjects = merged;
    user.approved = true;
    user.updated_at = new Date().toISOString();

    if (!Array.isArray(db.course_enrollments)) db.course_enrollments = [];
    if (!db.course_enrollments.some((e) => e.course_id === course.id && e.user_id === userId)) {
      db.course_enrollments.push({
        course_id: course.id,
        user_id: userId,
        enrolled_at: new Date().toISOString()
      });
    }
    this._saveDemoDb(db);

    return {
      profile: this._clone(user),
      course: this._clone(course)
    };
  },

  _translateAuthError(msg) {
    const m = (msg || '').toLowerCase();
    if (m.includes('invalid login credentials')) return 'Email o contraseña incorrectos.';
    if (m.includes('email not confirmed')) return 'Debes confirmar tu correo electrónico antes de ingresar.';
    if (m.includes('already registered')) return 'Ese email ya está registrado.';
    if (m.includes('password should be at least')) return 'La contraseña debe tener al menos 6 caracteres.';
    return msg || 'Error de autenticación.';
  },

  // ========================================================================
  // CURSOS Y CONFIGURACIÓN GLOBAL
  // ========================================================================

  async getCourseById(courseId) {
    if (!courseId) return null;
    if (this.isSupabaseMode()) {
      const sb = this.getClient();
      const { data, error } = await sb
        .from('courses')
        .select('*')
        .eq('id', courseId)
        .single();
      if (error) return null;
      return data;
    }
    const db = this._getDemoDb();
    const c = db.courses.find((item) => item.id === courseId);
    return c ? this._clone(c) : null;
  },

  async getMyEnrollments(userId) {
    if (!userId) return [];
    if (this.isSupabaseMode()) {
      const sb = this.getClient();
      try {
        const { data, error } = await sb
          .from('course_enrollments')
          .select('course_id, courses(*)')
          .eq('user_id', userId);
        if (!error && Array.isArray(data)) {
          return data
            .map((row) => row.courses)
            .filter((c) => c && c.active !== false);
        }
      } catch (e) {
        console.warn('Fallback a course_id único:', e);
      }
      return [];
    }

    const db = this._getDemoDb();
    const enrollments = db.course_enrollments || [];
    const user = db.users.find((u) => u.id === userId);
    const enrolledIds = new Set(
      enrollments.filter((e) => e.user_id === userId).map((e) => e.course_id)
    );
    if (user && user.course_id) enrolledIds.add(user.course_id);
    return this._clone(db.courses.filter((c) => c.active && enrolledIds.has(c.id)));
  },

  _getCourseMemberIdsDemo(db, courseId) {
    const ids = new Set();
    (db.course_enrollments || [])
      .filter((e) => e.course_id === courseId)
      .forEach((e) => ids.add(e.user_id));
    (db.users || [])
      .filter((u) => u.course_id === courseId)
      .forEach((u) => ids.add(u.id));
    return ids;
  },

  async getAppSettings() {
    const defaults = {
      weeklyGoalSteps: 10,
      freezeCost: 80,
      rescueExtendCost: 60,
      doubleXpCost: 50,
      rescueStepsRequired: 3,
      rescueWindowHours: 48,
      activeChallengeId: 'precision-5'
    };

    if (this.isSupabaseMode()) {
      try {
        const sb = this.getClient();
        const { data, error } = await sb
          .from('app_settings')
          .select('value')
          .eq('key', 'gamification')
          .single();
        if (!error && data && data.value) {
          return { ...defaults, ...data.value };
        }
      } catch (e) {
        console.warn('Usando settings por defecto:', e);
      }
      return defaults;
    }

    const db = this._getDemoDb();
    return { ...defaults, ...(db.settings || {}) };
  },

  // ========================================================================
  // PROGRESO DE EJERCICIOS POR USUARIO Y MATERIA (CON COLA OFFLINE)
  // ========================================================================

  _getProgressCacheKeys(userId, subjectId) {
    return {
      progress: `qbik_progreso_${userId}_${subjectId}`,
      hints: `qbik_pistas_${userId}_${subjectId}`
    };
  },

  async loadSubjectProgress(userId, subjectId) {
    const keys = this._getProgressCacheKeys(userId, subjectId);
    let localProgress = {};
    let localHints = {};

    try {
      const rawP = localStorage.getItem(keys.progress);
      if (rawP) localProgress = JSON.parse(rawP);
      const rawH = localStorage.getItem(keys.hints);
      if (rawH) localHints = JSON.parse(rawH);
    } catch (e) {
      console.warn('Error leyendo caché local de progreso:', e);
    }

    if (this.isSupabaseMode() && navigator.onLine) {
      try {
        const sb = this.getClient();
        const { data, error } = await sb
          .from('user_progress')
          .select('progress_data, hints_data')
          .eq('user_id', userId)
          .eq('subject_id', subjectId)
          .maybeSingle();

        if (!error && data) {
          const mergedProgress = this._mergeProgressMaps(data.progress_data || {}, localProgress);
          const mergedHints = this._mergeHintsMaps(data.hints_data || {}, localHints);
          localStorage.setItem(keys.progress, JSON.stringify(mergedProgress));
          localStorage.setItem(keys.hints, JSON.stringify(mergedHints));
          return { progressData: mergedProgress, hintsData: mergedHints };
        }
      } catch (e) {
        console.warn('Sin conexión para leer progreso remoto, usando caché local:', e);
      }
    } else if (!this.isSupabaseMode()) {
      const db = this._getDemoDb();
      const key = `${userId}::${subjectId}`;
      const record = db.user_progress[key];
      if (record) {
        return {
          progressData: this._clone(record.progress_data || {}),
          hintsData: this._clone(record.hints_data || {})
        };
      }
    }

    return { progressData: localProgress, hintsData: localHints };
  },

  _mergeProgressMaps(remoteMap, localMap) {
    const merged = { ...remoteMap };
    Object.keys(localMap || {}).forEach((ejId) => {
      const remoteSteps = (merged[ejId] && merged[ejId].pasosCompletados) || [];
      const localSteps = (localMap[ejId] && localMap[ejId].pasosCompletados) || [];
      merged[ejId] = {
        ...(merged[ejId] || {}),
        ...(localMap[ejId] || {}),
        pasosCompletados: Array.from(new Set([...remoteSteps, ...localSteps]))
      };
    });
    return merged;
  },

  _mergeHintsMaps(remoteHints, localHints) {
    const merged = { ...remoteHints };
    Object.keys(localHints || {}).forEach((k) => {
      merged[k] = Math.max(merged[k] || 0, localHints[k] || 0);
    });
    return merged;
  },

  async saveSubjectProgress(userId, subjectId, progressData, hintsData) {
    const keys = this._getProgressCacheKeys(userId, subjectId);
    try {
      localStorage.setItem(keys.progress, JSON.stringify(progressData || {}));
      localStorage.setItem(keys.hints, JSON.stringify(hintsData || {}));
    } catch (e) {
      console.warn('Error guardando caché local:', e);
    }

    if (!this.isSupabaseMode()) {
      const db = this._getDemoDb();
      const key = `${userId}::${subjectId}`;
      db.user_progress[key] = {
        user_id: userId,
        subject_id: subjectId,
        progress_data: this._clone(progressData || {}),
        hints_data: this._clone(hintsData || {}),
        updated_at: new Date().toISOString()
      };
      this._saveDemoDb(db);
      return;
    }

    if (!navigator.onLine) {
      this._enqueuePendingSync({
        kind: 'progress',
        id: `${userId}::${subjectId}`,
        userId,
        subjectId,
        progressData,
        hintsData
      });
      return;
    }

    try {
      const sb = this.getClient();
      const { error } = await sb.from('user_progress').upsert(
        {
          user_id: userId,
          subject_id: subjectId,
          progress_data: progressData || {},
          hints_data: hintsData || {}
        },
        { onConflict: 'user_id,subject_id' }
      );
      if (error) throw error;
    } catch (e) {
      console.warn('Error subiendo progreso, encolado offline:', e);
      this._enqueuePendingSync({
        kind: 'progress',
        id: `${userId}::${subjectId}`,
        userId,
        subjectId,
        progressData,
        hintsData
      });
    }
  },

  _enqueuePendingSync(item) {
    try {
      const raw = localStorage.getItem(this.PENDING_SYNC_KEY);
      const queue = raw ? JSON.parse(raw) : [];
      const idx = queue.findIndex((q) => q.kind === item.kind && q.id === item.id);
      if (idx >= 0) {
        queue[idx] = item;
      } else {
        queue.push(item);
      }
      localStorage.setItem(this.PENDING_SYNC_KEY, JSON.stringify(queue));
    } catch (e) {
      console.warn('No se pudo encolar sincronización pendiente:', e);
    }
  },

  async flushPendingSync() {
    if (!this.isSupabaseMode() || !navigator.onLine) return 0;
    let queue = [];
    try {
      const raw = localStorage.getItem(this.PENDING_SYNC_KEY);
      queue = raw ? JSON.parse(raw) : [];
    } catch (e) {
      return 0;
    }
    if (!queue.length) return 0;

    const sb = this.getClient();
    const remaining = [];
    let syncedCount = 0;

    for (const item of queue) {
      try {
        if (item.kind === 'progress') {
          const { error } = await sb.from('user_progress').upsert(
            {
              user_id: item.userId,
              subject_id: item.subjectId,
              progress_data: item.progressData || {},
              hints_data: item.hintsData || {}
            },
            { onConflict: 'user_id,subject_id' }
          );
          if (error) throw error;
          syncedCount++;
        } else if (item.kind === 'profile') {
          const { error } = await sb
            .from('profiles')
            .update(item.patch)
            .eq('id', item.userId);
          if (error) throw error;
          syncedCount++;
        } else if (item.kind === 'weekly') {
          const { error } = await sb
            .from('weekly_activity')
            .upsert(item.record, { onConflict: 'user_id,week_key' });
          if (error) throw error;
          syncedCount++;
        }
      } catch (e) {
        remaining.push(item);
      }
    }

    localStorage.setItem(this.PENDING_SYNC_KEY, JSON.stringify(remaining));
    return syncedCount;
  },

  // ========================================================================
  // GAMIFICACIÓN, ACTIVIDAD SEMANAL Y SCOREBOARDS
  // ========================================================================

  async updateProfileGamification(userId, patch) {
    if (!this.isSupabaseMode()) {
      const db = this._getDemoDb();
      const idx = db.users.findIndex((u) => u.id === userId);
      if (idx === -1) return null;
      db.users[idx] = {
        ...db.users[idx],
        ...patch,
        updated_at: new Date().toISOString()
      };
      this._saveDemoDb(db);
      return this._clone(db.users[idx]);
    }

    if (!navigator.onLine) {
      this._enqueuePendingSync({ kind: 'profile', id: userId, userId, patch });
      return null;
    }

    const sb = this.getClient();
    const { data, error } = await sb
      .from('profiles')
      .update(patch)
      .eq('id', userId)
      .select('*')
      .single();

    if (error) {
      console.warn('Error actualizando perfil gamificación:', error);
      throw error;
    }
    return data;
  },

  async getWeeklyActivity(userId, weekKey) {
    if (!this.isSupabaseMode()) {
      const db = this._getDemoDb();
      const found = db.weekly_activity.find(
        (w) => w.user_id === userId && w.week_key === weekKey
      );
      if (found) return this._clone(found);
      return {
        user_id: userId,
        week_key: weekKey,
        steps_completed: 0,
        exercises_completed: 0,
        xp_earned: 0,
        perfect_steps: 0,
        goal_met: false,
        freeze_used: false,
        challenge_completed: false
      };
    }

    const sb = this.getClient();
    const { data, error } = await sb
      .from('weekly_activity')
      .select('*')
      .eq('user_id', userId)
      .eq('week_key', weekKey)
      .maybeSingle();

    if (error || !data) {
      return {
        user_id: userId,
        week_key: weekKey,
        steps_completed: 0,
        exercises_completed: 0,
        xp_earned: 0,
        perfect_steps: 0,
        goal_met: false,
        freeze_used: false,
        challenge_completed: false
      };
    }
    return data;
  },

  async upsertWeeklyActivity(userId, weekKey, activity) {
    const payload = {
      user_id: userId,
      week_key: weekKey,
      steps_completed: activity.steps_completed || 0,
      exercises_completed: activity.exercises_completed || 0,
      xp_earned: activity.xp_earned || 0,
      perfect_steps: activity.perfect_steps || 0,
      goal_met: !!activity.goal_met,
      freeze_used: !!activity.freeze_used,
      challenge_completed: !!activity.challenge_completed
    };

    if (!this.isSupabaseMode()) {
      const db = this._getDemoDb();
      const idx = db.weekly_activity.findIndex(
        (w) => w.user_id === userId && w.week_key === weekKey
      );
      const record = {
        ...payload,
        id: idx >= 0 ? db.weekly_activity[idx].id : `wa-${userId}-${weekKey}`,
        updated_at: new Date().toISOString()
      };
      if (idx >= 0) db.weekly_activity[idx] = record;
      else db.weekly_activity.push(record);
      this._saveDemoDb(db);
      return this._clone(record);
    }

    if (!navigator.onLine) {
      this._enqueuePendingSync({ kind: 'weekly', id: `${userId}::${weekKey}`, record: payload });
      return payload;
    }

    const sb = this.getClient();
    const { data, error } = await sb
      .from('weekly_activity')
      .upsert(payload, { onConflict: 'user_id,week_key' })
      .select('*')
      .single();

    if (error) throw error;
    return data;
  },

  async logGamificationEvent(userId, { event_type, xp_delta = 0, voltios_delta = 0, metadata = {} }) {
    if (!this.isSupabaseMode()) {
      const db = this._getDemoDb();
      db.gamification_events.unshift({
        id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        user_id: userId,
        event_type,
        xp_delta,
        voltios_delta,
        metadata,
        created_at: new Date().toISOString()
      });
      if (db.gamification_events.length > 200) {
        db.gamification_events = db.gamification_events.slice(0, 200);
      }
      this._saveDemoDb(db);
      return;
    }

    if (!navigator.onLine) return;
    try {
      const sb = this.getClient();
      await sb.from('gamification_events').insert({
        user_id: userId,
        event_type,
        xp_delta,
        voltios_delta,
        metadata
      });
    } catch (e) {
      console.warn('Error registrando evento gamificación:', e);
    }
  },

  async getRecentEvents(userId, limit = 15) {
    if (!this.isSupabaseMode()) {
      const db = this._getDemoDb();
      return this._clone(
        db.gamification_events
          .filter((e) => e.user_id === userId)
          .slice(0, limit)
      );
    }

    const sb = this.getClient();
    const { data, error } = await sb
      .from('gamification_events')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) return [];
    return data || [];
  },

  async getCourseScoreboard(weekKey) {
    if (this.isSupabaseMode()) {
      const sb = this.getClient();
      const { data, error } = await sb.rpc('get_course_scoreboard', {
        target_week: weekKey
      });
      if (error) {
        console.warn('Error obteniendo scoreboard de cursos:', error);
        return [];
      }
      return data || [];
    }

    const db = this._getDemoDb();
    const activeCourses = db.courses.filter((c) => c.active);

    const rows = activeCourses.map((course) => {
      const memberIds = this._getCourseMemberIdsDemo(db, course.id);
      const members = db.users.filter((u) => memberIds.has(u.id));
      const memberStats = members.map((m) => {
        const wa = db.weekly_activity.find(
          (w) => w.user_id === m.id && w.week_key === weekKey
        );
        return {
          full_name: m.full_name,
          weekly_xp: wa ? wa.xp_earned : 0,
          weekly_steps: wa ? wa.steps_completed : 0,
          xp_total: m.xp_total || 0,
          streak_current: m.streak_current || 0
        };
      });

      memberStats.sort((a, b) => b.weekly_xp - a.weekly_xp || b.xp_total - a.xp_total);
      const memberCount = memberStats.length;
      const activeMembers = memberStats.filter((s) => s.weekly_steps > 0 || s.weekly_xp > 0).length;
      const totalWeeklyXp = memberStats.reduce((sum, s) => sum + s.weekly_xp, 0);
      const totalAllTimeXp = memberStats.reduce((sum, s) => sum + s.xp_total, 0);
      const avgWeeklyXp = memberCount > 0 ? Math.round((totalWeeklyXp / memberCount) * 10) / 10 : 0;
      const avgStreak =
        memberCount > 0
          ? Math.round((memberStats.reduce((sum, s) => sum + s.streak_current, 0) / memberCount) * 10) / 10
          : 0;

      return {
        course_id: course.id,
        course_name: course.name,
        course_code: course.code,
        weekly_goal_steps: course.weekly_goal_steps,
        member_count: memberCount,
        active_members: activeMembers,
        total_weekly_xp: totalWeeklyXp,
        avg_weekly_xp: avgWeeklyXp,
        total_all_time_xp: totalAllTimeXp,
        avg_streak: avgStreak,
        top_student_name: memberStats[0] ? memberStats[0].full_name : null
      };
    });

    rows.sort((a, b) => b.avg_weekly_xp - a.avg_weekly_xp || b.total_weekly_xp - a.total_weekly_xp);
    return rows;
  },

  async getIndividualScoreboard(weekKey, courseId = null) {
    if (this.isSupabaseMode()) {
      const sb = this.getClient();
      const { data, error } = await sb.rpc('get_individual_scoreboard', {
        target_week: weekKey,
        filter_course_id: courseId || null
      });
      if (error) {
        console.warn('Error obteniendo ranking individual:', error);
        return [];
      }
      return data || [];
    }

    const db = this._getDemoDb();
    const courseMap = {};
    db.courses.forEach((c) => {
      courseMap[c.id] = c.name;
    });

    const courseMemberIds = courseId ? this._getCourseMemberIdsDemo(db, courseId) : null;
    const filteredUsers = courseId
      ? db.users.filter((u) => courseMemberIds.has(u.id))
      : db.users;

    const rows = filteredUsers.map((u) => {
      const wa = db.weekly_activity.find(
        (w) => w.user_id === u.id && w.week_key === weekKey
      );
      const displayCourseId = courseId || u.course_id;
      return {
        user_id: u.id,
        full_name: u.full_name,
        course_id: displayCourseId,
        course_name: displayCourseId ? courseMap[displayCourseId] || 'Comisión' : 'Sin comisión',
        weekly_xp: wa ? wa.xp_earned : 0,
        xp_total: u.xp_total || 0,
        streak_current: u.streak_current || 0,
        streak_best: u.streak_best || 0,
        badges_count: Array.isArray(u.badges) ? u.badges.length : 0
      };
    });

    rows.sort(
      (a, b) =>
        b.weekly_xp - a.weekly_xp ||
        b.xp_total - a.xp_total ||
        b.streak_current - a.streak_current
    );
    return rows;
  },

  // ========================================================================
  // PANEL ADMINISTRADOR
  // ========================================================================

  async adminListUsers() {
    if (this.isSupabaseMode()) {
      const sb = this.getClient();
      const { data, error } = await sb
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return data || [];
    }

    const db = this._getDemoDb();
    return this._clone(db.users).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  },

  async adminUpdateUser(userId, patch) {
    if (this.isSupabaseMode()) {
      const sb = this.getClient();
      const { data, error } = await sb
        .from('profiles')
        .update(patch)
        .eq('id', userId)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return data;
    }

    const db = this._getDemoDb();
    const idx = db.users.findIndex((u) => u.id === userId);
    if (idx === -1) throw new Error('Usuario no encontrado.');
    db.users[idx] = {
      ...db.users[idx],
      ...patch,
      updated_at: new Date().toISOString()
    };
    this._saveDemoDb(db);
    return this._clone(db.users[idx]);
  },

  async adminListCourses() {
    if (this.isSupabaseMode()) {
      const sb = this.getClient();
      const { data, error } = await sb
        .from('courses')
        .select('*')
        .order('created_at', { ascending: true });
      if (error) throw new Error(error.message);
      return data || [];
    }

    const db = this._getDemoDb();
    return this._clone(db.courses);
  },

  async adminCreateCourse({
    name,
    code,
    description = '',
    subject_id = null,
    teacher_id = null,
    default_subjects = [],
    weekly_goal_steps = 10,
    strict_order = true,
    active = true
  }) {
    const cleanCode = (code || '').trim().toUpperCase();
    const cleanName = (name || '').trim();
    if (!cleanName || !cleanCode) {
      throw new Error('El nombre y el código de la comisión son obligatorios.');
    }

    const subjList = Array.isArray(default_subjects) ? [...default_subjects] : [];
    const primarySubject = subject_id || subjList[0] || null;
    if (primarySubject && !subjList.includes(primarySubject)) {
      subjList.unshift(primarySubject);
    }

    if (this.isSupabaseMode()) {
      const sb = this.getClient();
      const { data, error } = await sb
        .from('courses')
        .insert({
          name: cleanName,
          code: cleanCode,
          description: (description || '').trim(),
          subject_id: primarySubject,
          teacher_id: teacher_id || null,
          default_subjects: subjList,
          weekly_goal_steps: parseInt(weekly_goal_steps, 10) || 10,
          strict_order: strict_order !== false,
          active: !!active
        })
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return data;
    }

    const db = this._getDemoDb();
    if (db.courses.some((c) => c.code.trim().toUpperCase() === cleanCode)) {
      throw new Error(`Ya existe una comisión con el código "${cleanCode}".`);
    }
    const newCourse = {
      id: `curso-${Date.now()}`,
      name: cleanName,
      code: cleanCode,
      description: (description || '').trim(),
      subject_id: primarySubject,
      teacher_id: teacher_id || null,
      default_subjects: subjList,
      weekly_goal_steps: parseInt(weekly_goal_steps, 10) || 10,
      strict_order: strict_order !== false,
      active: !!active,
      created_at: new Date().toISOString()
    };
    db.courses.push(newCourse);
    this._saveDemoDb(db);
    return this._clone(newCourse);
  },

  async adminUpdateCourse(courseId, patch) {
    const safePatch = { ...patch };
    if (safePatch.code) safePatch.code = safePatch.code.trim().toUpperCase();

    if (this.isSupabaseMode()) {
      const sb = this.getClient();
      const { data, error } = await sb
        .from('courses')
        .update(safePatch)
        .eq('id', courseId)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return data;
    }

    const db = this._getDemoDb();
    const idx = db.courses.findIndex((c) => c.id === courseId);
    if (idx === -1) throw new Error('Comisión no encontrada.');
    db.courses[idx] = { ...db.courses[idx], ...safePatch };
    this._saveDemoDb(db);
    return this._clone(db.courses[idx]);
  },

  async adminDeleteCourse(courseId) {
    if (this.isSupabaseMode()) {
      const sb = this.getClient();
      const { error } = await sb.from('courses').delete().eq('id', courseId);
      if (error) throw new Error(error.message);
      return true;
    }

    const db = this._getDemoDb();
    db.courses = db.courses.filter((c) => c.id !== courseId);
    db.course_enrollments = (db.course_enrollments || []).filter((e) => e.course_id !== courseId);
    db.users.forEach((u) => {
      if (u.course_id === courseId) u.course_id = null;
    });
    this._saveDemoDb(db);
    return true;
  },

  async adminSyncCourseSubjectsToMembers(courseId, replace = false) {
    const courses = await this.adminListCourses();
    const course = courses.find((c) => c.id === courseId);
    if (!course) throw new Error('Comisión no encontrada.');

    const users = await this.adminListUsers();
    let memberIds = new Set(users.filter((u) => u.course_id === courseId).map((u) => u.id));
    try {
      const enrolled = await this.teacherListCourseStudents(courseId);
      enrolled.forEach((m) => memberIds.add(m.user_id));
    } catch (e) {}

    const members = users.filter((u) => memberIds.has(u.id));
    const defaultSubjects = Array.from(
      new Set([...(course.default_subjects || []), ...(course.subject_id ? [course.subject_id] : [])])
    );

    for (const member of members) {
      const nextSubjects = replace
        ? [...defaultSubjects]
        : Array.from(new Set([...(member.enabled_subjects || []), ...defaultSubjects]));
      await this.adminUpdateUser(member.id, {
        enabled_subjects: nextSubjects,
        approved: true
      });
    }
    return members.length;
  },

  // ========================================================================
  // PANEL DOCENTE (COMISIONES DE SUS MATERIAS ASIGNADAS)
  // ========================================================================

  async teacherListManagedCourses(profile) {
    const allCourses = await this.adminListCourses();
    if (!profile) return [];
    if (profile.role === 'admin') return allCourses;
    if (profile.role !== 'teacher') return [];

    const allowed = new Set(profile.enabled_subjects || []);
    return allCourses.filter((c) => {
      if (c.teacher_id === profile.id) return true;
      if (c.subject_id && allowed.has(c.subject_id)) return true;
      return Array.isArray(c.default_subjects) && c.default_subjects.some((s) => allowed.has(s));
    });
  },

  _assertTeacherSubjectPermission(profile, subjectId, defaultSubjects = []) {
    if (!profile) throw new Error('Sesión inválida.');
    if (profile.role === 'admin') return;
    if (profile.role !== 'teacher') throw new Error('No tenés permisos para administrar comisiones.');
    const allowed = new Set(profile.enabled_subjects || []);
    if (!subjectId || !allowed.has(subjectId)) {
      throw new Error('Solo podés crear o editar comisiones de las materias que tenés asignadas.');
    }
    const invalid = (defaultSubjects || []).find((s) => !allowed.has(s));
    if (invalid) {
      throw new Error(`No tenés permiso asignado sobre la materia "${invalid}".`);
    }
  },

  async teacherCreateCourse(profile, payload) {
    this._assertTeacherSubjectPermission(profile, payload.subject_id, payload.default_subjects);
    return await this.adminCreateCourse({
      ...payload,
      teacher_id: profile.role === 'teacher' ? profile.id : (payload.teacher_id || null)
    });
  },

  async teacherUpdateCourse(profile, courseId, patch) {
    const managed = await this.teacherListManagedCourses(profile);
    const existing = managed.find((c) => c.id === courseId);
    if (!existing) throw new Error('No tenés permisos para modificar esta comisión.');
    if (patch.subject_id || patch.default_subjects) {
      this._assertTeacherSubjectPermission(
        profile,
        patch.subject_id || existing.subject_id,
        patch.default_subjects || existing.default_subjects
      );
    }
    return await this.adminUpdateCourse(courseId, patch);
  },

  async teacherDeleteCourse(profile, courseId) {
    const managed = await this.teacherListManagedCourses(profile);
    if (!managed.some((c) => c.id === courseId)) {
      throw new Error('No tenés permisos para eliminar esta comisión.');
    }
    return await this.adminDeleteCourse(courseId);
  },

  async teacherListCourseStudents(courseId) {
    if (!courseId) return [];
    if (this.isSupabaseMode()) {
      const sb = this.getClient();
      const { data, error } = await sb.rpc('teacher_list_course_students', {
        target_course_id: courseId
      });
      if (error) throw new Error(error.message || 'No se pudieron cargar los alumnos de la comisión.');
      return data || [];
    }

    const db = this._getDemoDb();
    const memberIds = this._getCourseMemberIdsDemo(db, courseId);
    return db.users
      .filter((u) => memberIds.has(u.id))
      .map((u) => ({
        user_id: u.id,
        full_name: u.full_name,
        email: u.email,
        role: u.role,
        xp_total: u.xp_total || 0,
        streak_current: u.streak_current || 0,
        streak_freezes: u.streak_freezes || 0,
        enrolled_at: u.created_at
      }))
      .sort((a, b) => (b.xp_total || 0) - (a.xp_total || 0));
  },

  async teacherEnrollStudentByEmail(courseId, studentEmail) {
    const cleanEmail = (studentEmail || '').trim().toLowerCase();
    if (!cleanEmail) throw new Error('Ingresá el correo electrónico del estudiante.');

    if (this.isSupabaseMode()) {
      const sb = this.getClient();
      const { data, error } = await sb.rpc('teacher_enroll_student_by_email', {
        target_course_id: courseId,
        student_email: cleanEmail
      });
      if (error) throw new Error(error.message || 'No se pudo inscribir al alumno.');
      return data;
    }

    const db = this._getDemoDb();
    const course = db.courses.find((c) => c.id === courseId);
    if (!course) throw new Error('Comisión no encontrada.');
    const user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user) throw new Error('No existe un usuario registrado con ese correo electrónico.');

    if (!Array.isArray(db.course_enrollments)) db.course_enrollments = [];
    if (!db.course_enrollments.some((e) => e.course_id === courseId && e.user_id === user.id)) {
      db.course_enrollments.push({
        course_id: courseId,
        user_id: user.id,
        enrolled_at: new Date().toISOString()
      });
    }

    const courseSubjects = [
      ...(course.default_subjects || []),
      ...(course.subject_id ? [course.subject_id] : [])
    ];
    user.enabled_subjects = Array.from(new Set([...(user.enabled_subjects || []), ...courseSubjects]));
    if (!user.course_id) user.course_id = courseId;
    user.approved = true;
    user.updated_at = new Date().toISOString();
    this._saveDemoDb(db);
    return {
      user_id: user.id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      xp_total: user.xp_total,
      streak_current: user.streak_current
    };
  },

  async teacherRemoveStudentFromCourse(courseId, userId) {
    if (this.isSupabaseMode()) {
      const sb = this.getClient();
      const { data, error } = await sb.rpc('teacher_remove_student_from_course', {
        target_course_id: courseId,
        target_user_id: userId
      });
      if (error) throw new Error(error.message || 'No se pudo quitar al alumno de la comisión.');
      return !!data;
    }

    const db = this._getDemoDb();
    const course = db.courses.find((c) => c.id === courseId);
    const user = db.users.find((u) => u.id === userId);
    if (!user) return false;

    db.course_enrollments = (db.course_enrollments || []).filter(
      (e) => !(e.course_id === courseId && e.user_id === userId)
    );
    const remainingIds = db.course_enrollments
      .filter((e) => e.user_id === userId)
      .map((e) => e.course_id);
    if (user.course_id === courseId) {
      user.course_id = remainingIds[0] || null;
    }

    if (user.role === 'student' && course) {
      const removedCourseSubjs = new Set([
        ...(course.default_subjects || []),
        ...(course.subject_id ? [course.subject_id] : [])
      ]);
      const stillCovered = new Set();
      db.courses
        .filter((c) => remainingIds.includes(c.id))
        .forEach((c) => {
          (c.default_subjects || []).forEach((s) => stillCovered.add(s));
          if (c.subject_id) stillCovered.add(c.subject_id);
        });
      user.enabled_subjects = (user.enabled_subjects || []).filter(
        (s) => !removedCourseSubjs.has(s) || stillCovered.has(s)
      );
    }

    this._saveDemoDb(db);
    return true;
  },

  async adminUpdateSettings(newSettings) {
    if (this.isSupabaseMode()) {
      const sb = this.getClient();
      const { data, error } = await sb
        .from('app_settings')
        .upsert({ key: 'gamification', value: newSettings }, { onConflict: 'key' })
        .select('value')
        .single();
      if (error) throw new Error(error.message);
      return data.value;
    }

    const db = this._getDemoDb();
    db.settings = { ...(db.settings || {}), ...newSettings };
    this._saveDemoDb(db);
    return this._clone(db.settings);
  }
};
