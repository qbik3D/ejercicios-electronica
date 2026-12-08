/**
 * INTERFAZ DE GAMIFICACIÓN, RACHAS, RESCATE, TIENDA Y SCOREBOARDS - QBIK
 */

window.GamificationUI = {
  activeTab: 'resumen', // 'resumen' | 'cursos' | 'ranking' | 'insignias'
  rankingScope: 'course', // 'course' | 'global'
  _courseBoardCache: null,
  _individualBoardCache: null,
  _eventsCache: null,

  showToast({ icon = '⚡', title = '', subtitle = '', tone = 'emerald', duration = 4500 }) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toneClasses = {
      emerald: 'bg-white dark:bg-slate-900 border-emerald-500/40 text-slate-900 dark:text-white',
      amber: 'bg-white dark:bg-slate-900 border-amber-500/50 text-slate-900 dark:text-white',
      blue: 'bg-white dark:bg-slate-900 border-blue-500/40 text-slate-900 dark:text-white',
      rose: 'bg-white dark:bg-slate-900 border-rose-500/40 text-slate-900 dark:text-white',
      purple: 'bg-white dark:bg-slate-900 border-purple-500/40 text-slate-900 dark:text-white'
    };

    const toast = document.createElement('div');
    toast.className = `pointer-events-auto border-l-4 border rounded-xl p-3 shadow-xl animate-toast-in flex items-start gap-2.5 ${toneClasses[tone] || toneClasses.emerald}`;
    const esc = window.escapeHtml;
    toast.innerHTML = `
      <span class="text-lg shrink-0 leading-none mt-0.5">${icon}</span>
      <div class="min-w-0 flex-1">
        <div class="text-xs font-bold leading-snug">${esc(title)}</div>
        ${subtitle ? `<div class="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">${esc(subtitle)}</div>` : ''}
      </div>
    `;

    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(12px)';
      toast.style.transition = 'all 0.2s ease';
      setTimeout(() => toast.remove(), 220);
    }, duration);
  },

  actualizarHUD() {
    const profile = window.AuthUI && window.AuthUI.currentProfile;
    if (!profile || !window.GamificationEngine) return;

    const pill = document.getElementById('header-gamification-pill');
    const rescueActive =
      profile.rescue_deadline && new Date(profile.rescue_deadline).getTime() > Date.now();

    if (pill) {
      if (rescueActive) {
        const req = (window.GamificationEngine.currentSettings && window.GamificationEngine.currentSettings.rescueStepsRequired) || 3;
        pill.innerHTML = `
          <span class="animate-pulse">🆘</span>
          <span class="text-rose-600 dark:text-rose-400 font-bold">${profile.rescue_progress || 0}/${req}</span>
          <span class="text-slate-300 dark:text-slate-700">·</span>
          <span class="text-amber-600 dark:text-amber-400 font-bold">⚡${profile.voltios || 0}</span>
        `;
      } else {
        pill.innerHTML = `
          <span class="${(profile.streak_current || 0) > 0 ? 'animate-pulse-flame' : ''}">🔥</span>
          <span class="font-bold">${profile.streak_current || 0}</span>
          <span class="text-slate-300 dark:text-slate-700 hidden sm:inline">·</span>
          <span class="hidden sm:inline text-amber-600 dark:text-amber-400 font-bold">⚡${profile.voltios || 0}</span>
          ${(profile.streak_freezes || 0) > 0 ? `<span class="hidden md:inline text-cyan-600 dark:text-cyan-400">🛡️${profile.streak_freezes}</span>` : ''}
        `;
      }
    }

    this.renderPortalHud();
    this.renderRescueBannerEnEjercicio();
  },

  renderPortalHud() {
    const container = document.getElementById('gamification-hud-portal');
    if (!container) return;

    const profile = window.AuthUI && window.AuthUI.currentProfile;
    const course = window.AuthUI && window.AuthUI.currentCourse;
    if (!profile || !window.GamificationEngine) {
      container.innerHTML = '';
      return;
    }

    const G = window.GamificationEngine;
    const settings = G.currentSettings || {};
    const activity = G.currentWeeklyActivity || { steps_completed: 0, perfect_steps: 0, exercises_completed: 0, xp_earned: 0 };
    const rank = G.getRankInfo(profile.xp_total || 0);
    const weeklyGoal = G.getWeeklyGoalForContext(profile, course, settings);
    const weeklyPct = Math.min(100, Math.round(((activity.steps_completed || 0) / weeklyGoal) * 100));
    const timeRem = G.getTimeRemainingInWeek();
    const challenge = G.getActiveChallenge(settings);
    const chProg = Math.min(challenge.target, activity[challenge.metric] || 0);
    const rescueActive =
      profile.rescue_deadline && new Date(profile.rescue_deadline).getTime() > Date.now();
    const rescueCountdown = rescueActive ? G.getRescueCountdown(profile.rescue_deadline) : null;
    const rescueReq = settings.rescueStepsRequired || 3;

    container.innerHTML = `
      <div class="space-y-3">
        ${rescueActive ? `
          <div class="p-4 rounded-2xl bg-gradient-to-r from-rose-500/15 via-amber-500/10 to-orange-500/15 border border-rose-500/40 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div class="flex items-start gap-3">
              <div class="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-xl shrink-0">🆘</div>
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-xs sm:text-sm font-bold text-rose-700 dark:text-rose-300">
                    Misión de Rescate de Racha (${profile.streak_broken_from || 1} semanas)
                  </span>
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-mono bg-rose-500/20 text-rose-700 dark:text-rose-200">
                    ⏳ Quedan ${rescueCountdown.label}
                  </span>
                </div>
                <p class="text-xs text-slate-700 dark:text-slate-300 mt-0.5">
                  Resolvé <strong>${rescueReq} pasos consecutivos sin errores ni pistas</strong> antes de que termine el reloj. Progreso actual: <strong class="font-mono">${profile.rescue_progress || 0}/${rescueReq}</strong>.
                </p>
              </div>
            </div>
            <button
              onclick="GamificationUI.abrirVistaGamificacion('resumen')"
              class="self-start md:self-auto px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-mono font-semibold shrink-0 transition-colors"
            >
              Ver detalles / Prórroga
            </button>
          </div>
        ` : ''}

        <div class="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div class="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <!-- Rango y XP -->
            <div class="md:col-span-4 space-y-1.5">
              <div class="flex items-center justify-between text-xs font-mono">
                <span class="font-semibold ${rank.current.color} flex items-center gap-1.5">
                  <span>${rank.current.icono}</span>
                  <span>${rank.current.nombre}</span>
                </span>
                <span class="text-slate-700 dark:text-slate-200 font-bold">${profile.xp_total || 0} XP</span>
              </div>
              <div class="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div class="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-300" style="width: ${rank.percent}%"></div>
              </div>
              <div class="flex items-center justify-between text-[11px] text-slate-500 font-mono">
                <span>${rank.next ? `Faltan ${rank.xpToNext} XP para ${rank.next.nombre}` : '¡Rango máximo alcanzado!'}</span>
                <span class="text-amber-600 dark:text-amber-400 font-semibold">⚡ ${profile.voltios || 0} Voltios</span>
              </div>
            </div>

            <!-- Racha Semanal -->
            <div class="md:col-span-4 space-y-1.5 md:border-l md:border-slate-200 dark:md:border-slate-800 md:pl-4">
              <div class="flex items-center justify-between text-xs font-mono">
                <span class="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span>🔥</span>
                  <span>Racha: ${profile.streak_current || 0} sem.</span>
                </span>
                <span class="text-slate-600 dark:text-slate-300">
                  ${activity.steps_completed || 0}/${weeklyGoal} pasos ${activity.goal_met ? '✓' : ''}
                </span>
              </div>
              <div class="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div class="h-full rounded-full transition-all duration-300 ${
                  activity.goal_met
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                    : 'bg-gradient-to-r from-amber-500 to-orange-500'
                }" style="width: ${weeklyPct}%"></div>
              </div>
              <div class="flex items-center justify-between text-[11px] text-slate-500 font-mono">
                <span>🛡️ ${profile.streak_freezes || 0} escudo(s)</span>
                <span>Cierra en ${timeRem.days}d ${timeRem.hours}h</span>
              </div>
            </div>

            <!-- Desafío Semanal + Accesos rápidos -->
            <div class="md:col-span-4 flex flex-col sm:flex-row md:flex-col lg:flex-row items-stretch sm:items-center md:items-stretch lg:items-center justify-between gap-2.5 md:border-l md:border-slate-200 dark:md:border-slate-800 md:pl-4">
              <div class="min-w-0">
                <div class="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <span>${challenge.icono}</span>
                  <span class="truncate">${challenge.titulo}</span>
                </div>
                <div class="text-xs font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                  ${chProg}/${challenge.target} ${activity.challenge_completed ? '· ¡Completado! ✓' : `(+${challenge.rewardXp} XP)`}
                </div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button
                  onclick="GamificationUI.abrirVistaGamificacion('cursos')"
                  class="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-mono font-semibold transition-colors"
                >
                  🏆 Copa
                </button>
                <button
                  onclick="GamificationUI.abrirVistaGamificacion('resumen')"
                  class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-mono font-semibold transition-colors"
                >
                  Desafíos →
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  },

  renderRescueBannerEnEjercicio() {
    const el = document.getElementById('rescue-banner-ejercicio');
    if (!el) return;
    const profile = window.AuthUI && window.AuthUI.currentProfile;
    const G = window.GamificationEngine;
    if (!profile || !G || !profile.rescue_deadline) {
      el.classList.add('hidden');
      el.innerHTML = '';
      return;
    }

    const countdown = G.getRescueCountdown(profile.rescue_deadline);
    if (!countdown || countdown.expired) {
      el.classList.add('hidden');
      el.innerHTML = '';
      return;
    }

    const req = (G.currentSettings && G.currentSettings.rescueStepsRequired) || 3;
    const prog = profile.rescue_progress || 0;

    el.classList.remove('hidden');
    el.innerHTML = `
      <div class="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div class="flex items-center gap-2 text-rose-800 dark:text-rose-200">
          <span>🆘</span>
          <span>
            <strong>Rescate de Racha activo:</strong> ${prog}/${req} pasos consecutivos sin errores ni pistas
          </span>
        </div>
        <div class="flex items-center gap-2 font-mono text-rose-700 dark:text-rose-300">
          <span>⏳ ${countdown.label}</span>
          <button onclick="GamificationUI.abrirVistaGamificacion('resumen')" class="underline hover:no-underline">Detalles</button>
        </div>
      </div>
    `;
  },

  async abrirVistaGamificacion(tab = 'resumen') {
    const profile = window.AuthUI && window.AuthUI.currentProfile;
    if (!profile) return;

    this.activeTab = tab;
    window.AuthUI.ocultarTodasLasVistas();
    const vista = document.getElementById('vista-gamificacion');
    if (vista) vista.classList.remove('hidden');

    if (window.location.hash !== '#gamificacion') {
      window.location.hash = 'gamificacion';
    }

    // Header: mostrar botón Volver a Materias, ocultar barra de materia específica
    const btnVolver = document.getElementById('header-btn-volver-materias');
    const infoMateria = document.getElementById('header-info-materia');
    const statsContainer = document.getElementById('header-stats-container');
    const btnReiniciar = document.getElementById('btn-reiniciar-progreso');
    const btnRepasoTeoria = document.getElementById('btn-repaso-teoria');
    const tagline = document.getElementById('header-portal-tagline');

    if (btnVolver) {
      btnVolver.classList.remove('hidden');
      btnVolver.classList.add('flex');
    }
    if (infoMateria) {
      infoMateria.classList.add('hidden');
      infoMateria.classList.remove('flex');
    }
    if (statsContainer) statsContainer.className = 'hidden';
    if (btnReiniciar) btnReiniciar.className = 'hidden';
    if (btnRepasoTeoria) {
      btnRepasoTeoria.classList.add('hidden');
      btnRepasoTeoria.classList.remove('flex');
    }
    if (tagline) tagline.classList.add('hidden');

    await this.cargarDatosScoreboards();
    this.renderVistaGamificacion();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  async cargarDatosScoreboards() {
    const profile = window.AuthUI && window.AuthUI.currentProfile;
    const G = window.GamificationEngine;
    if (!profile || !G) return;

    const currentWeek = G.getISOWeekKey();
    const filterCourse = this.rankingScope === 'course' ? (profile.course_id || null) : null;

    const [courseBoard, individualBoard, events] = await Promise.all([
      window.DataService.getCourseScoreboard(currentWeek),
      window.DataService.getIndividualScoreboard(currentWeek, filterCourse),
      window.DataService.getRecentEvents(profile.id, 12)
    ]);

    this._courseBoardCache = courseBoard || [];
    this._individualBoardCache = individualBoard || [];
    this._eventsCache = events || [];
  },

  cambiarTab(tab) {
    this.activeTab = tab;
    this.renderVistaGamificacion();
  },

  async cambiarScopeRanking(scope) {
    this.rankingScope = scope;
    await this.cargarDatosScoreboards();
    this.renderVistaGamificacion();
  },

  async comprarItem(itemId) {
    const profile = window.AuthUI && window.AuthUI.currentProfile;
    if (!profile) return;
    try {
      const updated = await window.GamificationEngine.comprarItemTienda(profile, itemId);
      window.AuthUI.currentProfile = updated;
      this.actualizarHUD();
      await this.cargarDatosScoreboards();
      this.renderVistaGamificacion();
      this.showToast({
        icon: '🛒',
        title: 'Compra realizada',
        subtitle: 'Tu inventario y potenciadores fueron actualizados.',
        tone: 'emerald'
      });
    } catch (err) {
      this.showToast({
        icon: '⚠️',
        title: 'No se pudo completar la compra',
        subtitle: err.message || 'Verifica tus Voltios.',
        tone: 'amber'
      });
    }
  },

  async probarSimulacionRacha(withShield) {
    const profile = window.AuthUI && window.AuthUI.currentProfile;
    if (!profile) return;
    try {
      const outcome = await window.GamificationEngine.simularSemanaPerdidaDemo(profile, { withShield });
      window.AuthUI.currentProfile = outcome.profile;
      this.actualizarHUD();
      await this.cargarDatosScoreboards();
      this.renderVistaGamificacion();

      if (outcome.notice === 'freeze_used') {
        this.showToast({
          icon: '🛡️',
          title: 'Simulación: ¡Auto-Freeze activado!',
          subtitle: `Se consumió 1 Escudo automáticamente y conservaste tu racha de ${outcome.noticeData.streak} semanas.`,
          tone: 'blue',
          duration: 6000
        });
      } else if (outcome.notice === 'rescue_started') {
        this.showToast({
          icon: '🆘',
          title: 'Simulación: ¡Misión de Rescate iniciada!',
          subtitle: `Tenés ${outcome.noticeData.hours}h para resolver ${outcome.noticeData.requiredSteps} pasos sin errores ni pistas y recuperar tu racha.`,
          tone: 'amber',
          duration: 7000
        });
      }
    } catch (err) {
      this.showToast({ icon: '⚠️', title: 'Error', subtitle: err.message, tone: 'rose' });
    }
  },

  renderVistaGamificacion() {
    const container = document.getElementById('vista-gamificacion');
    const profile = window.AuthUI && window.AuthUI.currentProfile;
    const course = window.AuthUI && window.AuthUI.currentCourse;
    const G = window.GamificationEngine;
    if (!container || !profile || !G) return;

    const settings = G.currentSettings || {};
    const activity = G.currentWeeklyActivity || { steps_completed: 0, perfect_steps: 0, exercises_completed: 0, xp_earned: 0 };
    const rank = G.getRankInfo(profile.xp_total || 0);
    const weeklyGoal = G.getWeeklyGoalForContext(profile, course, settings);
    const weeklyPct = Math.min(100, Math.round(((activity.steps_completed || 0) / weeklyGoal) * 100));
    const challenge = G.getActiveChallenge(settings);
    const challengeProgress = Math.min(challenge.target, activity[challenge.metric] || 0);
    const challengePct = Math.min(100, Math.round((challengeProgress / challenge.target) * 100));
    const esc = window.escapeHtml;
    const isDemo = window.DataService.getMode() === 'demo';
    const rescueActive =
      profile.rescue_deadline && new Date(profile.rescue_deadline).getTime() > Date.now();
    const rescueCountdown = rescueActive ? G.getRescueCountdown(profile.rescue_deadline) : null;
    const rescueReq = settings.rescueStepsRequired || 3;

    const tabs = [
      { id: 'resumen', label: '🔥 Mi Racha & Tienda' },
      { id: 'cursos', label: '🏆 Copa entre Cursos' },
      { id: 'ranking', label: '📊 Ranking Individual' },
      { id: 'insignias', label: '🎖️ Rangos e Insignias' }
    ];

    container.innerHTML = `
      <div class="space-y-6">
        <!-- Encabezado -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div class="flex items-center gap-2 text-xs font-mono text-slate-500 mb-1">
              <button onclick="volverAMaterias()" class="hover:text-blue-600 dark:hover:text-blue-400">← Volver a Materias</button>
              <span>/</span>
              <span>Desafíos y Competencia</span>
            </div>
            <h2 class="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <span>⚡</span>
              <span>Centro de Desafíos y Scoreboards</span>
            </h2>
          </div>

          <div class="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span class="px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-bold">
              ⚡ ${profile.voltios || 0} Voltios
            </span>
            <span class="px-3 py-1.5 rounded-xl bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30 font-bold">
              ${rank.current.icono} ${profile.xp_total || 0} XP
            </span>
            <span class="px-3 py-1.5 rounded-xl bg-orange-500/15 text-orange-700 dark:text-orange-300 border border-orange-500/30 font-bold">
              🔥 ${profile.streak_current || 0} sem. (Récord: ${profile.streak_best || 0})
            </span>
          </div>
        </div>

        <!-- Pestañas -->
        <div class="flex flex-wrap gap-2">
          ${tabs.map((t) => `
            <button
              onclick="GamificationUI.cambiarTab('${t.id}')"
              class="px-3.5 py-2 rounded-xl text-xs font-mono font-semibold transition-colors border ${
                this.activeTab === t.id
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 border-slate-900 dark:border-white shadow-sm'
                  : 'bg-white dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400'
              }"
            >
              ${t.label}
            </button>
          `).join('')}
        </div>

        ${this.activeTab === 'resumen' ? `
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <!-- Columna izquierda: Racha, Rescate y Desafío -->
            <div class="lg:col-span-7 space-y-5">
              ${rescueActive ? `
                <div class="p-5 rounded-2xl bg-gradient-to-br from-rose-500/15 to-amber-500/10 border border-rose-500/40 space-y-3">
                  <div class="flex items-center justify-between gap-2">
                    <h3 class="text-sm sm:text-base font-bold text-rose-700 dark:text-rose-300 flex items-center gap-2">
                      <span>🆘</span>
                      <span>Misión de Rescate de Racha Activa</span>
                    </h3>
                    <span class="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-700 dark:text-rose-200 font-mono text-xs font-bold">
                      ⏳ ${rescueCountdown.label}
                    </span>
                  </div>
                  <p class="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    Perdiste tu racha de <strong>${profile.streak_broken_from} semanas</strong>, pero tenés una ventana de gracia para recuperarla intacta: resolvé <strong>${rescueReq} pasos seguidos al primer intento, sin pedir pistas ni ver la resolución</strong>. Un error o pista reinicia el contador del rescate a 0/${rescueReq}.
                  </p>
                  <div class="flex items-center gap-2">
                    ${Array.from({ length: rescueReq }).map((_, i) => `
                      <div class="flex-1 h-3 rounded-full ${
                        i < (profile.rescue_progress || 0)
                          ? 'bg-emerald-500'
                          : 'bg-slate-200 dark:bg-slate-800'
                      }"></div>
                    `).join('')}
                    <span class="font-mono text-xs font-bold text-rose-700 dark:text-rose-300 ml-1">
                      ${profile.rescue_progress || 0}/${rescueReq}
                    </span>
                  </div>
                </div>
              ` : ''}

              <!-- Meta Semanal -->
              <div class="p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
                <div class="flex items-center justify-between">
                  <h3 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>🔥</span>
                    <span>Meta de Racha Semanal (${G.getISOWeekKey()})</span>
                  </h3>
                  <span class="text-xs font-mono ${activity.goal_met ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-slate-500'}">
                    ${activity.goal_met ? '✓ Semana asegurada' : `${activity.steps_completed || 0} / ${weeklyGoal} pasos`}
                  </span>
                </div>
                <div class="w-full h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div class="h-full rounded-full ${activity.goal_met ? 'bg-emerald-500' : 'bg-amber-500'}" style="width: ${weeklyPct}%"></div>
                </div>
                <div class="grid grid-cols-3 gap-2 pt-1 text-center font-mono text-xs">
                  <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                    <div class="text-base font-bold text-slate-900 dark:text-white">${activity.xp_earned || 0}</div>
                    <div class="text-[11px] text-slate-500">XP esta semana</div>
                  </div>
                  <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                    <div class="text-base font-bold text-slate-900 dark:text-white">${activity.perfect_steps || 0}</div>
                    <div class="text-[11px] text-slate-500">Pasos limpios</div>
                  </div>
                  <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                    <div class="text-base font-bold text-slate-900 dark:text-white">${activity.exercises_completed || 0}</div>
                    <div class="text-[11px] text-slate-500">Ej. completos</div>
                  </div>
                </div>
              </div>

              <!-- Desafío Semanal -->
              <div class="p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <div class="text-[11px] font-mono uppercase tracking-wider text-indigo-600 dark:text-indigo-400 font-bold">
                      Desafío Especial de la Semana
                    </div>
                    <h3 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white mt-0.5 flex items-center gap-2">
                      <span>${challenge.icono}</span>
                      <span>${challenge.titulo}</span>
                    </h3>
                    <p class="text-xs text-slate-600 dark:text-slate-400 mt-1">${challenge.descripcion}</p>
                  </div>
                  <span class="px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/25 font-mono text-xs shrink-0">
                    +${challenge.rewardXp} XP · +${challenge.rewardVoltios} ⚡
                  </span>
                </div>
                <div class="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div class="h-full rounded-full bg-indigo-500" style="width: ${challengePct}%"></div>
                </div>
                <div class="text-xs font-mono text-slate-500 flex justify-between">
                  <span>Progreso: ${challengeProgress} / ${challenge.target}</span>
                  <span>${activity.challenge_completed ? '✓ Recompensa cobrada' : 'En curso'}</span>
                </div>
              </div>

              <!-- Reglas de Puntuación XP Inteligente -->
              <div class="p-4 rounded-2xl bg-slate-100/80 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 text-xs space-y-2">
                <div class="font-mono font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px]">
                  Cómo se calcula tu XP y cómo proteger tu racha
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-slate-600 dark:text-slate-400">
                  <div>• Paso validado: <strong class="text-slate-900 dark:text-white">+20 XP · +5 ⚡</strong></div>
                  <div>• Bonus 1er intento: <strong class="text-emerald-600 dark:text-emerald-400">+10 XP</strong></div>
                  <div>• Sin pedir pistas: <strong class="text-emerald-600 dark:text-emerald-400">+10 XP · +3 ⚡</strong></div>
                  <div>• Ejercicio completo: <strong class="text-blue-600 dark:text-blue-400">+40 XP (+25 limpio)</strong></div>
                  <div>• Meta semanal (${weeklyGoal} pasos): <strong class="text-amber-600 dark:text-amber-400">+100 XP · +30 ⚡</strong></div>
                  <div>• Ver solución antes: <strong class="text-slate-500">+5 XP (modo práctica)</strong></div>
                </div>
              </div>
            </div>

            <!-- Columna derecha: Tienda de Recuperación e Historial -->
            <div class="lg:col-span-5 space-y-5">
              <div class="p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-4">
                <div class="flex items-center justify-between">
                  <h3 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>🛡️</span>
                    <span>Tienda de Recuperación y Boosts</span>
                  </h3>
                  <span class="text-xs font-mono font-bold text-amber-600 dark:text-amber-400">⚡ ${profile.voltios || 0}</span>
                </div>

                <!-- Item 1: Escudo -->
                <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
                  <div>
                    <div class="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span>🛡️ Escudo de Congelamiento</span>
                      <span class="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 font-mono text-[10px]">
                        Tenés ${profile.streak_freezes || 0}/3
                      </span>
                    </div>
                    <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Se activa automáticamente si no podés completar una semana, protegiendo tu racha intacta.
                    </p>
                  </div>
                  <button
                    onclick="GamificationUI.comprarItem('streak_freeze')"
                    class="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-mono font-semibold shrink-0"
                    ${(profile.streak_freezes || 0) >= 3 ? 'disabled' : ''}
                  >
                    ⚡ ${settings.freezeCost || 80}
                  </button>
                </div>

                <!-- Item 2: Impulso x2 -->
                <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
                  <div>
                    <div class="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span>⚡ Impulso x2 XP</span>
                      ${profile.double_xp_active ? `<span class="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-mono text-[10px]">Activo</span>` : ''}
                    </div>
                    <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Duplica el bonus XP y Voltios del próximo ejercicio que completes en su totalidad.
                    </p>
                  </div>
                  <button
                    onclick="GamificationUI.comprarItem('double_xp')"
                    class="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-mono font-semibold shrink-0"
                    ${profile.double_xp_active ? 'disabled' : ''}
                  >
                    ${profile.double_xp_active ? 'Listo' : `⚡ ${settings.doubleXpCost || 50}`}
                  </button>
                </div>

                <!-- Item 3: Prórroga de Rescate -->
                <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
                  <div>
                    <div class="text-xs font-bold text-slate-900 dark:text-white">⏳ Prórroga de Rescate (+24h)</div>
                    <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Suma 24 horas extra a tu ventana de Misión de Rescate si estás por quedarte sin tiempo.
                    </p>
                  </div>
                  <button
                    onclick="GamificationUI.comprarItem('rescue_extend')"
                    class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-mono font-semibold shrink-0"
                    ${!rescueActive ? 'disabled' : ''}
                  >
                    ⚡ ${settings.rescueExtendCost || 60}
                  </button>
                </div>
              </div>

              ${isDemo ? `
                <div class="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-2.5">
                  <div class="text-xs font-mono font-bold text-amber-800 dark:text-amber-300">
                    🧪 Simulador de Recuperación (Modo Demo)
                  </div>
                  <p class="text-[11px] text-amber-900/80 dark:text-amber-200/80">
                    Probá al instante qué ocurre cuando un alumno pierde una semana de estudio:
                  </p>
                  <div class="flex flex-wrap gap-2">
                    <button
                      onclick="GamificationUI.probarSimulacionRacha(true)"
                      class="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-mono font-semibold"
                    >
                      Probar Auto-Escudo 🛡️
                    </button>
                    <button
                      onclick="GamificationUI.probarSimulacionRacha(false)"
                      class="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-mono font-semibold"
                    >
                      Probar Misión Rescate 🆘
                    </button>
                  </div>
                </div>
              ` : ''}

              <!-- Actividad reciente -->
              <div class="p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
                <h3 class="text-xs font-mono font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Historial Reciente
                </h3>
                ${(this._eventsCache && this._eventsCache.length > 0) ? `
                  <div class="space-y-2 max-h-64 overflow-y-auto pr-1">
                    ${this._eventsCache.map((ev) => `
                      <div class="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-slate-100 dark:border-slate-800/70 last:border-0">
                        <span class="text-slate-700 dark:text-slate-300 truncate">
                          ${esc((ev.metadata && ev.metadata.label) || ev.event_type)}
                        </span>
                        <span class="font-mono shrink-0 text-[11px] ${
                          ev.xp_delta > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'
                        }">
                          ${ev.xp_delta ? `+${ev.xp_delta} XP` : ''} ${ev.voltios_delta ? `${ev.voltios_delta > 0 ? '+' : ''}${ev.voltios_delta}⚡` : ''}
                        </span>
                      </div>
                    `).join('')}
                  </div>
                ` : `<p class="text-xs text-slate-500">Todavía no hay eventos registrados.</p>`}
              </div>
            </div>
          </div>
        ` : ''}

        ${this.activeTab === 'cursos' ? this._renderTabCursos(profile, esc) : ''}
        ${this.activeTab === 'ranking' ? this._renderTabRanking(profile, esc) : ''}
        ${this.activeTab === 'insignias' ? this._renderTabInsignias(profile, G, esc) : ''}
      </div>
    `;
  },

  _renderTabCursos(profile, esc) {
    const rows = this._courseBoardCache || [];
    if (!rows.length) {
      return `<div class="p-8 rounded-2xl bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500">Aún no hay cursos activos compitiendo esta semana.</div>`;
    }

    const medals = ['🥇', '🥈', '🥉'];
    return `
      <div class="space-y-5">
        <div class="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/25 text-xs text-blue-800 dark:text-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>
            <strong>Criterio justo:</strong> La Copa entre Cursos se ordena por <strong>XP promedio semanal por alumno</strong>, para que comisiones grandes y chicas compitan en igualdad de condiciones.
          </span>
          <span class="font-mono shrink-0">Semana ${window.GamificationEngine.getISOWeekKey()}</span>
        </div>

        <!-- Podio Top 3 -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          ${rows.slice(0, 3).map((c, idx) => {
            const isMine = profile.course_id === c.course_id;
            return `
              <div class="p-5 rounded-2xl border transition-colors ${
                isMine
                  ? 'bg-blue-500/10 border-blue-500/50 dark:bg-blue-950/30'
                  : 'bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800'
              }">
                <div class="flex items-center justify-between mb-2">
                  <span class="text-2xl">${medals[idx] || '🏅'}</span>
                  <span class="px-2 py-0.5 rounded font-mono text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    ${esc(c.course_code)}
                  </span>
                </div>
                <h3 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span>${esc(c.course_name)}</span>
                  ${isMine ? '<span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-600 text-white">Tu curso</span>' : ''}
                </h3>
                <div class="mt-3 flex items-baseline gap-2">
                  <span class="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">${c.avg_weekly_xp}</span>
                  <span class="text-xs font-mono text-slate-500">XP prom / alumno</span>
                </div>
                <div class="mt-3 pt-3 border-t border-slate-200/70 dark:border-slate-800 text-[11px] font-mono text-slate-500 space-y-1">
                  <div>Total semanal: <strong class="text-slate-800 dark:text-slate-200">${c.total_weekly_xp} XP</strong></div>
                  <div>Participación: <strong class="text-slate-800 dark:text-slate-200">${c.active_members}/${c.member_count} activos</strong> · 🔥 ${c.avg_streak} sem.</div>
                  ${c.top_student_name ? `<div>MVP semanal: <strong class="text-emerald-600 dark:text-emerald-400">${esc(c.top_student_name)}</strong></div>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <!-- Tabla Completa -->
        <div class="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
          <table class="w-full text-left text-xs font-mono">
            <thead class="bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th class="px-4 py-3">#</th>
                <th class="px-4 py-3">Curso / Comisión</th>
                <th class="px-4 py-3 text-right">XP Prom/Sem</th>
                <th class="px-4 py-3 text-right">XP Total Sem</th>
                <th class="px-4 py-3 text-center">Activos</th>
                <th class="px-4 py-3 text-right">Racha Prom.</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/70">
              ${rows.map((c, idx) => `
                <tr class="${profile.course_id === c.course_id ? 'bg-blue-500/5 font-semibold' : ''}">
                  <td class="px-4 py-3">${medals[idx] || idx + 1}</td>
                  <td class="px-4 py-3 font-sans">
                    <div class="text-slate-900 dark:text-white font-semibold">${esc(c.course_name)}</div>
                    <div class="text-[11px] font-mono text-slate-500">${esc(c.course_code)}</div>
                  </td>
                  <td class="px-4 py-3 text-right text-amber-600 dark:text-amber-400 font-bold">${c.avg_weekly_xp} XP</td>
                  <td class="px-4 py-3 text-right text-slate-700 dark:text-slate-300">${c.total_weekly_xp} XP</td>
                  <td class="px-4 py-3 text-center text-slate-600 dark:text-slate-400">${c.active_members}/${c.member_count}</td>
                  <td class="px-4 py-3 text-right text-slate-700 dark:text-slate-300">🔥 ${c.avg_streak}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  _renderTabRanking(profile, esc) {
    const rows = this._individualBoardCache || [];
    return `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="inline-flex rounded-xl p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono">
            <button
              onclick="GamificationUI.cambiarScopeRanking('course')"
              class="px-3 py-1.5 rounded-lg font-semibold ${
                this.rankingScope === 'course'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500'
              }"
            >
              Mi Curso
            </button>
            <button
              onclick="GamificationUI.cambiarScopeRanking('global')"
              class="px-3 py-1.5 rounded-lg font-semibold ${
                this.rankingScope === 'global'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500'
              }"
            >
              Todos los Cursos
            </button>
          </div>
          <span class="text-xs font-mono text-slate-500">Ordenado por XP semanal (${window.GamificationEngine.getISOWeekKey()})</span>
        </div>

        <div class="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
          <table class="w-full text-left text-xs font-mono">
            <thead class="bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th class="px-4 py-3">#</th>
                <th class="px-4 py-3">Estudiante</th>
                <th class="px-4 py-3">Curso</th>
                <th class="px-4 py-3 text-right">XP Semanal</th>
                <th class="px-4 py-3 text-right">XP Total</th>
                <th class="px-4 py-3 text-right">Racha</th>
                <th class="px-4 py-3 text-center">Insignias</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/70">
              ${rows.length ? rows.map((r, idx) => {
                const isMe = r.user_id === profile.id;
                const rank = window.GamificationEngine.getRankInfo(r.xp_total || 0).current;
                return `
                  <tr class="${isMe ? 'bg-blue-500/10 font-semibold' : ''}">
                    <td class="px-4 py-3">${idx < 3 ? ['🥇', '🥈', '🥉'][idx] : idx + 1}</td>
                    <td class="px-4 py-3 font-sans">
                      <div class="text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span>${rank.icono}</span>
                        <span>${esc(r.full_name)}</span>
                        ${isMe ? '<span class="px-1.5 py-0.5 rounded bg-blue-600 text-white text-[10px] font-mono">Vos</span>' : ''}
                      </div>
                    </td>
                    <td class="px-4 py-3 text-slate-500 dark:text-slate-400 font-sans">${esc(r.course_name)}</td>
                    <td class="px-4 py-3 text-right text-amber-600 dark:text-amber-400 font-bold">${r.weekly_xp} XP</td>
                    <td class="px-4 py-3 text-right text-slate-700 dark:text-slate-300">${r.xp_total} XP</td>
                    <td class="px-4 py-3 text-right">🔥 ${r.streak_current}</td>
                    <td class="px-4 py-3 text-center">🎖️ ${r.badges_count}</td>
                  </tr>
                `;
              }).join('') : `
                <tr>
                  <td colspan="7" class="px-4 py-8 text-center text-slate-500 font-sans">
                    No hay integrantes registrados en este filtro todavía.
                  </td>
                </tr>
              `}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  _renderTabInsignias(profile, G, esc) {
    const owned = new Set(profile.badges || []);
    return `
      <div class="space-y-6">
        <div class="p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
          <h3 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white">Escalera de Rangos de Ingeniería</h3>
          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            ${G.RANKS.map((rk) => {
              const unlocked = (profile.xp_total || 0) >= rk.minXp;
              return `
                <div class="p-3 rounded-xl border text-center ${
                  unlocked
                    ? 'bg-slate-50 dark:bg-slate-950/70 border-blue-500/40'
                    : 'bg-slate-100/50 dark:bg-slate-950/30 border-slate-200 dark:border-slate-800 opacity-55'
                }">
                  <div class="text-2xl mb-1">${rk.icono}</div>
                  <div class="text-xs font-bold text-slate-900 dark:text-white leading-tight">${esc(rk.nombre)}</div>
                  <div class="text-[11px] font-mono text-slate-500 mt-1">${rk.minXp} XP</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white">Insignias Desbloqueables</h3>
            <span class="text-xs font-mono text-slate-500">${owned.size}/${G.BADGES.length} obtenidas</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            ${G.BADGES.map((b) => {
              const has = owned.has(b.id);
              return `
                <div class="p-3.5 rounded-xl border flex items-start gap-3 ${
                  has
                    ? 'bg-emerald-500/10 border-emerald-500/35'
                    : 'bg-slate-50 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 opacity-60'
                }">
                  <div class="w-10 h-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-xl shrink-0">
                    ${b.icono}
                  </div>
                  <div class="min-w-0">
                    <div class="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span>${esc(b.nombre)}</span>
                      ${has ? '<span class="text-emerald-600 dark:text-emerald-400">✓</span>' : ''}
                    </div>
                    <p class="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">${esc(b.descripcion)}</p>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }
};
