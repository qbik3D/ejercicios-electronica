/**
 * MOTOR DE GAMIFICACIÓN - QBIK CÁTEDRA INTERACTIVA
 * Gestiona XP inteligente, Voltios, Rangos, Insignias, Rachas Semanales,
 * Escudos de Congelamiento y Misiones de Rescate (48h).
 */

window.GamificationEngine = {
  currentSettings: null,
  currentWeeklyActivity: null,

  RANKS: [
    { id: 'protoboard', nombre: 'Aprendiz de Protoboard', minXp: 0, icono: '🔌', color: 'text-slate-500 dark:text-slate-400' },
    { id: 'tecnico', nombre: 'Técnico de Laboratorio', minXp: 250, icono: '🔧', color: 'text-emerald-600 dark:text-emerald-400' },
    { id: 'analista', nombre: 'Analista de Circuitos', minXp: 700, icono: '📊', color: 'text-blue-600 dark:text-blue-400' },
    { id: 'analogico', nombre: 'Diseñador Analógico', minXp: 1500, icono: '⚡', color: 'text-amber-600 dark:text-amber-400' },
    { id: 'sintesis', nombre: 'Ingeniero de Síntesis', minXp: 3000, icono: '📐', color: 'text-indigo-600 dark:text-indigo-400' },
    { id: 'maestro', nombre: 'Maestro de Cátedra', minXp: 5500, icono: '🏆', color: 'text-purple-600 dark:text-purple-400' }
  ],

  WEEKLY_CHALLENGES: {
    'precision-5': {
      id: 'precision-5',
      titulo: 'Precisión de Laboratorio',
      descripcion: 'Resolvé 5 pasos sin pistas ni errores esta semana.',
      icono: '🎯',
      metric: 'perfect_steps',
      target: 5,
      rewardXp: 120,
      rewardVoltios: 40
    },
    'maraton-2': {
      id: 'maraton-2',
      titulo: 'Maratón de Cátedra',
      descripcion: 'Completá 2 ejercicios enteros esta semana.',
      icono: '🏃',
      metric: 'exercises_completed',
      target: 2,
      rewardXp: 150,
      rewardVoltios: 45
    },
    'constancia-15': {
      id: 'constancia-15',
      titulo: 'Ritmo Constante',
      descripcion: 'Completá 15 pasos en total esta semana.',
      icono: '⚙️',
      metric: 'steps_completed',
      target: 15,
      rewardXp: 130,
      rewardVoltios: 35
    }
  },

  BADGES: [
    {
      id: 'primer_paso',
      nombre: 'Primer Paso',
      icono: '⚡',
      descripcion: 'Resolviste tu primer paso validado sin ver la solución.'
    },
    {
      id: 'primer_ejercicio',
      nombre: 'Primer Circuito',
      icono: '🔋',
      descripcion: 'Completaste un ejercicio entero de principio a fin.'
    },
    {
      id: 'precision_quirurgica',
      nombre: 'Precisión Quirúrgica',
      icono: '🎯',
      descripcion: 'Acumulaste 10 pasos resueltos al primer intento y sin pistas.'
    },
    {
      id: 'racha_2',
      nombre: 'Constancia',
      icono: '🔥',
      descripcion: 'Alcanzaste una racha semanal de 2 semanas consecutivas.'
    },
    {
      id: 'racha_4',
      nombre: 'Mes Imparable',
      icono: '🚀',
      descripcion: 'Alcanzaste una racha de 4 semanas seguidas cumpliendo la meta.'
    },
    {
      id: 'racha_8',
      nombre: 'Leyenda de Cátedra',
      icono: '👑',
      descripcion: 'Mantuviste una racha activa de 8 semanas.'
    },
    {
      id: 'phoenix',
      nombre: 'Ave Fénix',
      icono: '🦅',
      descripcion: 'Superaste una Misión de Rescate de 48h y recuperaste tu racha.'
    },
    {
      id: 'escudero',
      nombre: 'Escudero Preventivo',
      icono: '🛡️',
      descripcion: 'Adquiriste o utilizaste un Escudo de Congelamiento.'
    },
    {
      id: 'desafio_semanal',
      nombre: 'Cazador de Desafíos',
      icono: '🏅',
      descripcion: 'Completaste un Desafío Semanal especial.'
    },
    {
      id: 'polimata',
      nombre: 'Polímata Electrónico',
      icono: '🌐',
      descripcion: 'Resolviste pasos en al menos 2 materias distintas.'
    }
  ],

  // ========================================================================
  // CÁLCULO DE SEMANAS ISO Y TIEMPO RESTANTE
  // ========================================================================

  getISOWeekKey(date = new Date(), isUtcDate = false) {
    const d = isUtcDate
      ? new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
      : new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  },

  _isoWeekToUtcMonday(weekKey) {
    const match = /^(\d{4})-W(\d{2})$/.exec(weekKey || '');
    if (!match) return null;
    const year = parseInt(match[1], 10);
    const week = parseInt(match[2], 10);
    const jan4 = new Date(Date.UTC(year, 0, 4));
    const dayOfWeek = jan4.getUTCDay() || 7;
    const week1Monday = new Date(jan4);
    week1Monday.setUTCDate(jan4.getUTCDate() - (dayOfWeek - 1));
    const target = new Date(week1Monday);
    target.setUTCDate(week1Monday.getUTCDate() + (week - 1) * 7);
    return target;
  },

  getOffsetISOWeekKey(weekKey, deltaWeeks) {
    const monday = this._isoWeekToUtcMonday(weekKey);
    if (!monday) {
      const d = new Date();
      d.setDate(d.getDate() + deltaWeeks * 7);
      return this.getISOWeekKey(d);
    }
    monday.setUTCDate(monday.getUTCDate() + deltaWeeks * 7);
    return this.getISOWeekKey(monday, true);
  },

  getWeeksDifference(fromWeekKey, toWeekKey) {
    const d1 = this._isoWeekToUtcMonday(fromWeekKey);
    const d2 = this._isoWeekToUtcMonday(toWeekKey);
    if (!d1 || !d2) return 0;
    return Math.round((d2.getTime() - d1.getTime()) / (7 * 86400000));
  },

  getTimeRemainingInWeek() {
    const now = new Date();
    const day = now.getDay(); // 0 dom .. 6 sab
    const daysUntilSunday = day === 0 ? 0 : 7 - day;
    const endOfWeek = new Date(now);
    endOfWeek.setDate(now.getDate() + daysUntilSunday);
    endOfWeek.setHours(23, 59, 59, 999);
    const diffMs = Math.max(0, endOfWeek.getTime() - now.getTime());
    const days = Math.floor(diffMs / 86400000);
    const hours = Math.floor((diffMs % 86400000) / 3600000);
    return { days, hours, diffMs };
  },

  getRescueCountdown(rescueDeadline) {
    if (!rescueDeadline) return null;
    const ms = new Date(rescueDeadline).getTime() - Date.now();
    if (ms <= 0) return { expired: true, hours: 0, minutes: 0, label: 'Expirado' };
    const hours = Math.floor(ms / 3600000);
    const minutes = Math.floor((ms % 3600000) / 60000);
    return {
      expired: false,
      hours,
      minutes,
      label: hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`
    };
  },

  // ========================================================================
  // RANGOS Y DESAFÍOS
  // ========================================================================

  getRankInfo(xp = 0) {
    let current = this.RANKS[0];
    let next = this.RANKS[1] || null;
    for (let i = 0; i < this.RANKS.length; i++) {
      if (xp >= this.RANKS[i].minXp) {
        current = this.RANKS[i];
        next = this.RANKS[i + 1] || null;
      }
    }
    let percent = 100;
    let xpToNext = 0;
    if (next) {
      const span = next.minXp - current.minXp;
      const done = xp - current.minXp;
      percent = Math.min(100, Math.max(0, Math.round((done / span) * 100)));
      xpToNext = Math.max(0, next.minXp - xp);
    }
    return { current, next, percent, xpToNext };
  },

  getActiveChallenge(settings) {
    const cfg = settings || this.currentSettings || {};
    return this.WEEKLY_CHALLENGES[cfg.activeChallengeId] || this.WEEKLY_CHALLENGES['precision-5'];
  },

  getWeeklyGoalForContext(profile, course, settings) {
    const cfg = settings || this.currentSettings || {};
    if (course && course.weekly_goal_steps) {
      return course.weekly_goal_steps;
    }
    return cfg.weeklyGoalSteps || 10;
  },

  // ========================================================================
  // INICIALIZACIÓN DE SESIÓN Y EVALUACIÓN DE RACHA
  // ========================================================================

  async initForSession(profile, course) {
    const settings = await window.DataService.getAppSettings();
    this.currentSettings = settings;

    const currentWeek = this.getISOWeekKey();
    let activity = await window.DataService.getWeeklyActivity(profile.id, currentWeek);
    this.currentWeeklyActivity = activity;

    const rachaOutcome = await this.evaluarEstadoRacha(profile, settings, currentWeek);
    return {
      profile: rachaOutcome.profile,
      weeklyActivity: activity,
      settings,
      notice: rachaOutcome.notice,
      noticeData: rachaOutcome.noticeData
    };
  },

  async evaluarEstadoRacha(profile, settings, currentWeek = this.getISOWeekKey()) {
    const prevWeek = this.getOffsetISOWeekKey(currentWeek, -1);
    let updatedProfile = { ...profile };
    let notice = null;
    let noticeData = null;

    // 1. Verificar si había una Misión de Rescate activa que ya expiró
    if (updatedProfile.rescue_deadline) {
      const deadlineMs = new Date(updatedProfile.rescue_deadline).getTime();
      if (deadlineMs <= Date.now()) {
        const lostStreak = updatedProfile.streak_broken_from || 0;
        const patch = {
          rescue_deadline: null,
          streak_broken_from: 0,
          rescue_progress: 0
        };
        updatedProfile = (await window.DataService.updateProfileGamification(updatedProfile.id, patch)) || {
          ...updatedProfile,
          ...patch
        };
        await window.DataService.logGamificationEvent(updatedProfile.id, {
          event_type: 'rescue_expired',
          xp_delta: 0,
          voltios_delta: 0,
          metadata: { label: `Expiró la ventana de rescate (racha de ${lostStreak} sem.)` }
        });
        notice = 'rescue_expired';
        noticeData = { lostStreak };
      }
      return { profile: updatedProfile, notice, noticeData };
    }

    // 2. Evaluar si hay racha previa y si se perdió alguna semana
    const currentStreak = updatedProfile.streak_current || 0;
    const lastWeek = updatedProfile.streak_last_completed_week;

    if (currentStreak > 0 && lastWeek) {
      const gapWeeks = this.getWeeksDifference(lastWeek, currentWeek);

      // gapWeeks === 0 (completó esta semana) o gapWeeks === 1 (completó la semana pasada, semana actual abierta) -> todo bien
      if (gapWeeks >= 2) {
        const missedWeeks = gapWeeks - 1;
        const availableFreezes = updatedProfile.streak_freezes || 0;

        if (missedWeeks === 1 && availableFreezes >= 1) {
          // AUTO-FREEZE: Consume 1 escudo y protege la racha intacta
          const nextFreezes = availableFreezes - 1;
          const patch = {
            streak_freezes: nextFreezes,
            streak_last_completed_week: prevWeek
          };
          updatedProfile = (await window.DataService.updateProfileGamification(updatedProfile.id, patch)) || {
            ...updatedProfile,
            ...patch
          };

          const missedActivity = await window.DataService.getWeeklyActivity(updatedProfile.id, prevWeek);
          await window.DataService.upsertWeeklyActivity(updatedProfile.id, prevWeek, {
            ...missedActivity,
            freeze_used: true
          });

          await window.DataService.logGamificationEvent(updatedProfile.id, {
            event_type: 'freeze_used',
            xp_delta: 0,
            voltios_delta: 0,
            metadata: { label: `Escudo activado automáticamente: racha de ${currentStreak} sem. protegida` }
          });

          notice = 'freeze_used';
          noticeData = { streak: currentStreak, remainingFreezes: nextFreezes };
        } else {
          // ACTIVAR MISIÓN DE RESCATE DE 48 HORAS
          const windowHours = (settings && settings.rescueWindowHours) || 48;
          const deadlineIso = new Date(Date.now() + windowHours * 3600000).toISOString();
          const patch = {
            streak_broken_from: currentStreak,
            streak_current: 0,
            streak_last_completed_week: null,
            rescue_deadline: deadlineIso,
            rescue_progress: 0
          };
          updatedProfile = (await window.DataService.updateProfileGamification(updatedProfile.id, patch)) || {
            ...updatedProfile,
            ...patch
          };
          await window.DataService.logGamificationEvent(updatedProfile.id, {
            event_type: 'rescue_started',
            xp_delta: 0,
            voltios_delta: 0,
            metadata: {
              label: `Misión de Rescate iniciada (${windowHours}h) para recuperar racha de ${currentStreak} sem.`
            }
          });
          notice = 'rescue_started';
          noticeData = {
            brokenFrom: currentStreak,
            requiredSteps: (settings && settings.rescueStepsRequired) || 3,
            hours: windowHours
          };
        }
      }
    }

    return { profile: updatedProfile, notice, noticeData };
  },

  // ========================================================================
  // REGISTRO DE PASOS RESUELTOS Y FALLOS
  // ========================================================================

  async registrarPasoResuelto({
    profile,
    course,
    materiaId,
    ejercicio,
    paso,
    erroresEnPaso = 0,
    pistasUsadas = 0,
    solucionReveladaAntes = false,
    ejercicioCompletadoAntes = false,
    ejercicioCompletadoAhora = false
  }) {
    if (!profile) return null;

    const settings = this.currentSettings || (await window.DataService.getAppSettings());
    this.currentSettings = settings;
    const currentWeek = this.getISOWeekKey();
    const prevWeek = this.getOffsetISOWeekKey(currentWeek, -1);

    const stats = {
      awardedSteps: {},
      awardedSubjects: {},
      perfectStepsTotal: 0,
      exercisesCompletedTotal: 0,
      usedFreezeCount: 0,
      ...(profile.stats || {})
    };
    stats.awardedSteps = { ...(stats.awardedSteps || {}) };
    stats.awardedSubjects = { ...(stats.awardedSubjects || {}) };

    const stepKey = `${materiaId}:${ejercicio.id}:${paso.id}`;
    if (stats.awardedSteps[stepKey]) {
      return {
        alreadyAwarded: true,
        xpGained: 0,
        voltiosGained: 0,
        breakdown: [],
        unlockedBadges: [],
        profile,
        weeklyActivity: this.currentWeeklyActivity
      };
    }

    stats.awardedSteps[stepKey] = true;
    stats.awardedSubjects[materiaId] = true;

    let activity = await window.DataService.getWeeklyActivity(profile.id, currentWeek);
    activity = { ...activity };

    let xpGained = 0;
    let voltiosGained = 0;
    const breakdown = [];
    const oldRank = this.getRankInfo(profile.xp_total || 0).current;

    const isClean = !solucionReveladaAntes && erroresEnPaso === 0 && pistasUsadas === 0;

    // 1. XP Base por paso
    if (solucionReveladaAntes) {
      xpGained += 5;
      breakdown.push({ label: 'Modo práctica (resolución consultada)', xp: 5, voltios: 0 });
    } else {
      xpGained += 20;
      voltiosGained += 5;
      breakdown.push({ label: 'Paso validado', xp: 20, voltios: 5 });

      if (erroresEnPaso === 0) {
        xpGained += 10;
        breakdown.push({ label: 'Bonus 1er intento', xp: 10, voltios: 0 });
      }
      if (pistasUsadas === 0) {
        xpGained += 10;
        voltiosGained += 3;
        breakdown.push({ label: 'Bonus sin pistas', xp: 10, voltios: 3 });
      }
    }

    activity.steps_completed = (activity.steps_completed || 0) + 1;
    if (isClean) {
      activity.perfect_steps = (activity.perfect_steps || 0) + 1;
      stats.perfectStepsTotal = (stats.perfectStepsTotal || 0) + 1;
    }

    let doubleXpUsed = false;
    let nextDoubleXpActive = !!profile.double_xp_active;
    let nextStreakCurrent = profile.streak_current || 0;
    let nextStreakBest = profile.streak_best || 0;
    let nextLastWeek = profile.streak_last_completed_week || null;
    let nextBrokenFrom = profile.streak_broken_from || 0;
    let nextRescueDeadline = profile.rescue_deadline || null;
    let nextRescueProgress = profile.rescue_progress || 0;
    let rescueCompletedNow = false;
    let rescueRestoredStreak = 0;
    let streakGoalCompletedNow = false;
    let challengeCompletedNow = false;

    const unlockedBadges = [];
    const existingBadges = new Set(profile.badges || []);
    const tryAddBadge = (badgeId) => {
      if (!existingBadges.has(badgeId)) {
        existingBadges.add(badgeId);
        const badgeObj = this.BADGES.find((b) => b.id === badgeId);
        if (badgeObj) unlockedBadges.push(badgeObj);
      }
    };

    // 2. Bonus por completar ejercicio entero
    if (ejercicioCompletadoAhora && !ejercicioCompletadoAntes) {
      activity.exercises_completed = (activity.exercises_completed || 0) + 1;
      stats.exercisesCompletedTotal = (stats.exercisesCompletedTotal || 0) + 1;

      let ejXp = 40;
      let ejVoltios = 15;
      if (!solucionReveladaAntes && pistasUsadas === 0 && erroresEnPaso === 0) {
        ejXp += 25;
        ejVoltios += 10;
      }

      if (nextDoubleXpActive) {
        ejXp *= 2;
        ejVoltios *= 2;
        nextDoubleXpActive = false;
        doubleXpUsed = true;
      }

      xpGained += ejXp;
      voltiosGained += ejVoltios;
      breakdown.push({
        label: doubleXpUsed ? 'Ejercicio completo (x2 Impulso ⚡)' : 'Ejercicio completo',
        xp: ejXp,
        voltios: ejVoltios
      });

      tryAddBadge('primer_ejercicio');
    }

    // 3. Progreso en Misión de Rescate de 48 horas
    if (nextRescueDeadline && new Date(nextRescueDeadline).getTime() > Date.now()) {
      if (isClean) {
        nextRescueProgress += 1;
        const required = settings.rescueStepsRequired || 3;
        if (nextRescueProgress >= required) {
          rescueCompletedNow = true;
          rescueRestoredStreak = Math.max(1, nextBrokenFrom || 1);
          nextStreakCurrent = rescueRestoredStreak;
          nextStreakBest = Math.max(nextStreakBest, nextStreakCurrent);
          nextLastWeek = prevWeek;
          nextBrokenFrom = 0;
          nextRescueDeadline = null;
          nextRescueProgress = 0;

          xpGained += 50;
          voltiosGained += 20;
          breakdown.push({
            label: `Misión de Rescate superada (racha ${rescueRestoredStreak} sem. recuperada)`,
            xp: 50,
            voltios: 20
          });
          tryAddBadge('phoenix');

          await window.DataService.logGamificationEvent(profile.id, {
            event_type: 'rescue_completed',
            xp_delta: 50,
            voltios_delta: 20,
            metadata: { label: `¡Racha de ${rescueRestoredStreak} semanas rescatada con éxito!` }
          });
        }
      } else {
        nextRescueProgress = 0;
      }
    }

    // 4. Meta semanal de racha
    const weeklyGoal = this.getWeeklyGoalForContext(profile, course, settings);
    if (activity.steps_completed >= weeklyGoal && !activity.goal_met) {
      activity.goal_met = true;
      streakGoalCompletedNow = true;

      if (nextLastWeek !== currentWeek) {
        if (nextLastWeek === prevWeek && nextStreakCurrent > 0) {
          nextStreakCurrent += 1;
        } else {
          nextStreakCurrent = Math.max(1, nextStreakCurrent + 1);
        }
        nextStreakBest = Math.max(nextStreakBest, nextStreakCurrent);
        nextLastWeek = currentWeek;
      }

      xpGained += 100;
      voltiosGained += 30;
      breakdown.push({
        label: `Meta semanal cumplida (Racha: ${nextStreakCurrent} sem.)`,
        xp: 100,
        voltios: 30
      });

      await window.DataService.logGamificationEvent(profile.id, {
        event_type: 'streak_goal_met',
        xp_delta: 100,
        voltios_delta: 30,
        metadata: { label: `Meta semanal alcanzada · Racha de ${nextStreakCurrent} semana(s)` }
      });
    }

    // 5. Desafío Semanal Activo
    const activeChallenge = this.getActiveChallenge(settings);
    const metricVal = activity[activeChallenge.metric] || 0;
    if (metricVal >= activeChallenge.target && !activity.challenge_completed) {
      activity.challenge_completed = true;
      challengeCompletedNow = true;
      xpGained += activeChallenge.rewardXp;
      voltiosGained += activeChallenge.rewardVoltios;
      breakdown.push({
        label: `Desafío "${activeChallenge.titulo}" completado`,
        xp: activeChallenge.rewardXp,
        voltios: activeChallenge.rewardVoltios
      });
      tryAddBadge('desafio_semanal');

      await window.DataService.logGamificationEvent(profile.id, {
        event_type: 'challenge_completed',
        xp_delta: activeChallenge.rewardXp,
        voltios_delta: activeChallenge.rewardVoltios,
        metadata: { label: `Desafío semanal completado: ${activeChallenge.titulo}` }
      });
    }

    // 6. Evaluación de insignias restantes
    if (!solucionReveladaAntes) tryAddBadge('primer_paso');
    if (stats.perfectStepsTotal >= 10) tryAddBadge('precision_quirurgica');
    if (nextStreakCurrent >= 2) tryAddBadge('racha_2');
    if (nextStreakCurrent >= 4) tryAddBadge('racha_4');
    if (nextStreakCurrent >= 8) tryAddBadge('racha_8');
    if (Object.keys(stats.awardedSubjects).length >= 2) tryAddBadge('polimata');

    if (unlockedBadges.length > 0) {
      xpGained += unlockedBadges.length * 25;
      voltiosGained += unlockedBadges.length * 10;
      unlockedBadges.forEach((b) => {
        breakdown.push({ label: `Insignia "${b.nombre}"`, xp: 25, voltios: 10 });
      });
    }

    activity.xp_earned = (activity.xp_earned || 0) + xpGained;

    const nextXpTotal = (profile.xp_total || 0) + xpGained;
    const nextVoltios = (profile.voltios || 0) + voltiosGained;
    const newRank = this.getRankInfo(nextXpTotal).current;
    const leveledUpTo = newRank.id !== oldRank.id ? newRank : null;

    const profilePatch = {
      xp_total: nextXpTotal,
      voltios: nextVoltios,
      streak_current: nextStreakCurrent,
      streak_best: nextStreakBest,
      streak_last_completed_week: nextLastWeek,
      streak_broken_from: nextBrokenFrom,
      rescue_deadline: nextRescueDeadline,
      rescue_progress: nextRescueProgress,
      double_xp_active: nextDoubleXpActive,
      badges: Array.from(existingBadges),
      stats
    };

    const savedProfile =
      (await window.DataService.updateProfileGamification(profile.id, profilePatch)) || {
        ...profile,
        ...profilePatch
      };
    const savedActivity = await window.DataService.upsertWeeklyActivity(
      profile.id,
      currentWeek,
      activity
    );
    this.currentWeeklyActivity = savedActivity;

    await window.DataService.logGamificationEvent(profile.id, {
      event_type: ejercicioCompletadoAhora && !ejercicioCompletadoAntes ? 'exercise_completed' : 'step_solved',
      xp_delta: xpGained,
      voltios_delta: voltiosGained,
      metadata: {
        label: ejercicioCompletadoAhora && !ejercicioCompletadoAntes
          ? `Ejercicio completado: ${(ejercicio.titulo || '').replace(/\$/g, '').slice(0, 48)}`
          : `Paso resuelto en ${(ejercicio.titulo || '').replace(/\$/g, '').slice(0, 44)}`
      }
    });

    return {
      alreadyAwarded: false,
      xpGained,
      voltiosGained,
      breakdown,
      unlockedBadges,
      leveledUpTo,
      rescueCompletedNow,
      rescueRestoredStreak,
      streakGoalCompletedNow,
      challengeCompletedNow,
      doubleXpUsed,
      profile: savedProfile,
      weeklyActivity: savedActivity
    };
  },

  async registrarFalloOHelpEnRescate(profile) {
    if (!profile || !profile.rescue_deadline) return { reset: false, profile };
    if (new Date(profile.rescue_deadline).getTime() <= Date.now()) {
      return { reset: false, profile };
    }
    if ((profile.rescue_progress || 0) <= 0) {
      return { reset: false, profile };
    }

    const updated =
      (await window.DataService.updateProfileGamification(profile.id, { rescue_progress: 0 })) || {
        ...profile,
        rescue_progress: 0
      };

    return { reset: true, profile: updated };
  },

  // ========================================================================
  // TIENDA DE ESCUDOS Y POWER-UPS
  // ========================================================================

  async comprarItemTienda(profile, itemId) {
    if (!profile) throw new Error('Sesión no iniciada.');
    const settings = this.currentSettings || (await window.DataService.getAppSettings());
    const voltios = profile.voltios || 0;
    let patch = {};
    let cost = 0;
    let label = '';
    const badges = new Set(profile.badges || []);

    if (itemId === 'streak_freeze') {
      cost = settings.freezeCost || 80;
      if ((profile.streak_freezes || 0) >= 3) {
        throw new Error('Ya tenés el máximo de 3 Escudos de Congelamiento guardados.');
      }
      if (voltios < cost) {
        throw new Error(`Necesitás ${cost} Voltios para comprar un Escudo (tenés ${voltios} ⚡).`);
      }
      badges.add('escudero');
      patch = {
        voltios: voltios - cost,
        streak_freezes: (profile.streak_freezes || 0) + 1,
        badges: Array.from(badges)
      };
      label = 'Compra: Escudo de Congelamiento (+1 🛡️)';
    } else if (itemId === 'rescue_extend') {
      cost = settings.rescueExtendCost || 60;
      if (!profile.rescue_deadline || new Date(profile.rescue_deadline).getTime() <= Date.now()) {
        throw new Error('Solo podés usar esta prórroga cuando tenés una Misión de Rescate activa.');
      }
      if (voltios < cost) {
        throw new Error(`Necesitás ${cost} Voltios para extender el rescate (tenés ${voltios} ⚡).`);
      }
      const nextDeadline = new Date(new Date(profile.rescue_deadline).getTime() + 24 * 3600000).toISOString();
      patch = {
        voltios: voltios - cost,
        rescue_deadline: nextDeadline
      };
      label = 'Compra: Prórroga de Rescate (+24 horas)';
    } else if (itemId === 'double_xp') {
      cost = settings.doubleXpCost || 50;
      if (profile.double_xp_active) {
        throw new Error('Ya tenés un Impulso x2 XP activado para tu próximo ejercicio completo.');
      }
      if (voltios < cost) {
        throw new Error(`Necesitás ${cost} Voltios para activar el Impulso x2 (tenés ${voltios} ⚡).`);
      }
      patch = {
        voltios: voltios - cost,
        double_xp_active: true
      };
      label = 'Compra: Impulso x2 XP en próximo ejercicio completo';
    } else {
      throw new Error('Ítem desconocido.');
    }

    const updatedProfile =
      (await window.DataService.updateProfileGamification(profile.id, patch)) || {
        ...profile,
        ...patch
      };

    await window.DataService.logGamificationEvent(profile.id, {
      event_type: 'shop_purchase',
      xp_delta: 0,
      voltios_delta: -cost,
      metadata: { label, itemId }
    });

    return updatedProfile;
  },

  // ========================================================================
  // SIMULADOR DEMO DE PÉRDIDA DE RACHA (PARA PROBAR EN MODO DEMO)
  // ========================================================================

  async simularSemanaPerdidaDemo(profile, { withShield = false } = {}) {
    if (window.DataService.getMode() !== 'demo' || !profile) {
      throw new Error('Esta simulación solo está disponible en Modo Demo.');
    }
    const currentWeek = this.getISOWeekKey();
    const twoWeeksAgo = this.getOffsetISOWeekKey(currentWeek, -2);
    const settings = this.currentSettings || (await window.DataService.getAppSettings());

    const prepPatch = {
      streak_current: Math.max(3, profile.streak_current || 3),
      streak_last_completed_week: twoWeeksAgo,
      streak_freezes: withShield ? Math.max(1, profile.streak_freezes || 1) : 0,
      rescue_deadline: null,
      rescue_progress: 0,
      streak_broken_from: 0
    };

    const prepped = await window.DataService.updateProfileGamification(profile.id, prepPatch);
    return await this.evaluarEstadoRacha(prepped, settings, currentWeek);
  }
};
