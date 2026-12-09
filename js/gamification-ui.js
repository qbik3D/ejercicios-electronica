/**
 * INTERFAZ DE CONSTANCIA, METAS SEMANALES Y COMISIONES - QBIK CÁTEDRA UNLaM v4.1
 * Estética sobria institucional (sin sobrecarga visual de emojis).
 */

window.GamificationUI = {
  activeTab: 'resumen', // 'resumen' | 'cursos' | 'ranking' | 'insignias'
  rankingScope: 'course', // 'course' | 'global'
  _courseBoardCache: null,
  _individualBoardCache: null,
  _eventsCache: null,

  _icon(name, cls = 'w-4 h-4') {
    return window.Icons && typeof window.Icons.svg === 'function'
      ? window.Icons.svg(name, cls)
      : '';
  },

  _mapEmojiOrNameToIcon(iconName, icon) {
    if (iconName) return iconName;
    const raw = String(icon || '');
    if (raw.includes('🔒')) return 'lock';
    if (raw.includes('🛡')) return 'shield';
    if (raw.includes('🆘') || raw.includes('⌛') || raw.includes('⚠')) return 'alert';
    if (raw.includes('🎓')) return 'graduationCap';
    if (raw.includes('🔥')) return 'flame';
    if (raw.includes('🏆') || raw.includes('🎖') || raw.includes('👑')) return 'award';
    if (raw.includes('📖')) return 'book';
    return 'check';
  },

  showToast({ iconName = '', icon = '', title = '', subtitle = '', tone = 'emerald', duration = 4500 }) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toneClasses = {
      emerald: 'bg-white dark:bg-slate-900 border-emerald-500/40 text-slate-900 dark:text-white',
      amber: 'bg-white dark:bg-slate-900 border-amber-500/50 text-slate-900 dark:text-white',
      blue: 'bg-white dark:bg-slate-900 border-sky-500/40 text-slate-900 dark:text-white',
      rose: 'bg-white dark:bg-slate-900 border-rose-500/40 text-slate-900 dark:text-white',
      purple: 'bg-white dark:bg-slate-900 border-indigo-500/40 text-slate-900 dark:text-white'
    };

    const iconToneClasses = {
      emerald: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10',
      amber: 'text-amber-600 dark:text-amber-400 bg-amber-500/10',
      blue: 'text-sky-600 dark:text-sky-400 bg-sky-500/10',
      rose: 'text-rose-600 dark:text-rose-400 bg-rose-500/10',
      purple: 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10'
    };

    const resolvedIcon = this._mapEmojiOrNameToIcon(iconName, icon);
    const toast = document.createElement('div');
    toast.className = `pointer-events-auto border-l-4 border rounded-xl p-3 shadow-lg animate-toast-in flex items-start gap-2.5 ${toneClasses[tone] || toneClasses.emerald}`;
    const esc = window.escapeHtml;
    toast.innerHTML = `
      <span class="w-7 h-7 rounded-lg shrink-0 flex items-center justify-center ${iconToneClasses[tone] || iconToneClasses.emerald}">
        ${this._icon(resolvedIcon, 'w-4 h-4')}
      </span>
      <div class="min-w-0 flex-1">
        <div class="text-xs font-semibold leading-snug">${esc(title)}</div>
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
          <span class="text-rose-600 dark:text-rose-400 flex items-center gap-1 font-mono font-semibold">
            ${this._icon('alert', 'w-3.5 h-3.5')}
            <span>${profile.rescue_progress || 0}/${req}</span>
          </span>
        `;
      } else {
        pill.innerHTML = `
          <span class="text-amber-600 dark:text-amber-400 flex items-center gap-1 font-mono font-semibold">
            ${this._icon('flame', 'w-3.5 h-3.5')}
            <span>${profile.streak_current || 0}s</span>
          </span>
          <span class="hidden sm:inline text-slate-300 dark:text-slate-700">·</span>
          <span class="hidden sm:inline font-mono text-slate-700 dark:text-slate-300">${profile.xp_total || 0} XP</span>
        `;
      }
    }

    this.renderSidebarConstancyBox();
    this.renderPortalHud();
    this.renderRescueBannerEnEjercicio();
  },

  renderSidebarConstancyBox() {
    const box = document.getElementById('sidebar-constancy-box');
    if (!box) return;

    const profile = window.AuthUI && window.AuthUI.currentProfile;
    const course = window.AuthUI && window.AuthUI.currentCourse;
    if (!profile || !window.GamificationEngine) {
      box.innerHTML = '';
      return;
    }

    const G = window.GamificationEngine;
    const settings = G.currentSettings || {};
    const activity = G.currentWeeklyActivity || { steps_completed: 0 };
    const weeklyGoal = G.getWeeklyGoalForContext(profile, course, settings);
    const done = activity.steps_completed || 0;
    const pct = Math.min(100, Math.round((done / Math.max(1, weeklyGoal)) * 100));

    box.innerHTML = `
      <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2">
        <div class="flex items-center justify-between text-xs">
          <span class="inline-flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
            <span class="text-amber-500">${this._icon('flame', 'w-3.5 h-3.5')}</span>
            <span>${profile.streak_current || 0} sem</span>
          </span>
          <span class="font-mono text-[11px] text-slate-500 dark:text-slate-400">${done}/${weeklyGoal} pasos</span>
        </div>
        <div class="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div class="h-full rounded-full ${pct >= 100 ? 'bg-emerald-500' : 'bg-sky-500'} transition-all" style="width:${pct}%"></div>
        </div>
        <div class="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span>Meta semanal</span>
          <span class="font-mono">${profile.voltios || 0} V</span>
        </div>
      </div>
    `;
  },

  renderPortalHud() {
    const strip = document.getElementById('home-constancy-strip');
    if (!strip) return;

    const profile = window.AuthUI && window.AuthUI.currentProfile;
    const course = window.AuthUI && window.AuthUI.currentCourse;
    if (!profile || !window.GamificationEngine) {
      strip.innerHTML = '';
      return;
    }

    const G = window.GamificationEngine;
    const settings = G.currentSettings || {};
    const activity = G.currentWeeklyActivity || { steps_completed: 0 };
    const rank = G.getRankInfo(profile.xp_total || 0);
    const weeklyGoal = G.getWeeklyGoalForContext(profile, course, settings);
    const done = activity.steps_completed || 0;
    const weeklyPct = Math.min(100, Math.round((done / Math.max(1, weeklyGoal)) * 100));
    const timeRem = G.getTimeRemainingInWeek();
    const timeLabel = timeRem.days > 0 ? `${timeRem.days}d ${timeRem.hours}h` : `${timeRem.hours}h`;
    const challenge = G.getActiveChallenge(settings);
    const chProg = Math.min(challenge.target, activity[challenge.metric] || 0);

    strip.innerHTML = `
      <div class="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div class="flex flex-wrap items-center gap-4">
          <div class="flex items-center gap-2.5">
            <span class="w-9 h-9 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              ${this._icon('flame', 'w-4 h-4')}
            </span>
            <div>
              <div class="text-xs font-semibold text-slate-900 dark:text-white">
                Racha de ${profile.streak_current || 0} ${(profile.streak_current || 0) === 1 ? 'semana' : 'semanas'}
              </div>
              <div class="text-[11px] text-slate-500 dark:text-slate-400">
                Meta: <span class="font-mono">${done}/${weeklyGoal}</span> pasos · restan ${timeLabel}
              </div>
            </div>
          </div>

          <div class="hidden md:block h-7 w-px bg-slate-200 dark:bg-slate-800"></div>

          <div class="text-xs text-slate-600 dark:text-slate-400">
            <span class="font-medium text-slate-800 dark:text-slate-200">${window.escapeHtml(rank.current.nombre)}</span>
            <span class="mx-1.5 text-slate-300 dark:text-slate-700">·</span>
            <span>Desafío: ${window.escapeHtml(challenge.titulo)} (<span class="font-mono">${chProg}/${challenge.target}</span>)</span>
          </div>
        </div>

        <div class="flex items-center gap-3 shrink-0">
          <div class="w-28 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div class="h-full rounded-full ${weeklyPct >= 100 ? 'bg-emerald-500' : 'bg-sky-500'}" style="width:${weeklyPct}%"></div>
          </div>
          <button
            type="button"
            onclick="GamificationUI.abrirVistaGamificacion('resumen')"
            class="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
          >
            <span>Ver constancia</span>
            ${this._icon('arrowRight', 'w-3.5 h-3.5')}
          </button>
        </div>
      </div>
    `;
  },

  renderRescueBannerEnEjercicio() {
    const profile = window.AuthUI && window.AuthUI.currentProfile;
    const homeBanner = document.getElementById('rescue-alert-home');
    const exBanner = document.getElementById('gamification-rescue-exercise-banner');
    if (!profile || !window.GamificationEngine) return;

    const rescueActive =
      profile.rescue_deadline && new Date(profile.rescue_deadline).getTime() > Date.now();
    const G = window.GamificationEngine;
    const req = (G.currentSettings && G.currentSettings.rescueStepsRequired) || 3;

    if (!rescueActive) {
      if (homeBanner) {
        homeBanner.classList.add('hidden');
        homeBanner.innerHTML = '';
      }
      if (exBanner) {
        exBanner.classList.add('hidden');
        exBanner.innerHTML = '';
      }
      return;
    }

    const countdown = G.getRescueCountdown(profile.rescue_deadline);
    const html = `
      <div class="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-start gap-2.5">
          <span class="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            ${this._icon('alert', 'w-4 h-4')}
          </span>
          <div>
            <div class="text-xs font-semibold text-amber-800 dark:text-amber-300">
              Ventana de recuperación de racha (${profile.streak_broken_from || 0} sem)
            </div>
            <p class="text-[11px] text-slate-700 dark:text-slate-300 mt-0.5">
              Resolvé <span class="font-mono font-semibold">${profile.rescue_progress || 0}/${req}</span> pasos sin errores antes de que venzan las <span class="font-mono font-semibold">${countdown.label}</span>.
            </p>
          </div>
        </div>
        <button
          type="button"
          onclick="GamificationUI.abrirVistaGamificacion('resumen')"
          class="q-btn q-btn-secondary text-xs py-1.5 px-3"
        >
          Ver detalle
        </button>
      </div>
    `;

    if (homeBanner) {
      homeBanner.classList.remove('hidden');
      homeBanner.innerHTML = html;
    }
    if (exBanner) {
      exBanner.classList.remove('hidden');
      exBanner.innerHTML = html;
    }
  },

  async abrirVistaGamificacion(tab = 'resumen') {
    const profile = window.AuthUI && window.AuthUI.currentProfile;
    if (!profile) {
      if (window.AuthUI) window.AuthUI.renderAuthView();
      return;
    }

    this.activeTab = tab;
    if (window.AppState) window.AppState.vistaActual = 'gamificacion';

    window.AuthUI.ocultarTodasLasVistas();
    window.AuthUI.setFocusMode(false);
    window.AuthUI.renderNavigation('constancy');

    const vista = document.getElementById('vista-gamificacion');
    if (vista) vista.classList.remove('hidden');

    if (window.location.hash !== '#gamificacion') {
      window.location.hash = 'gamificacion';
    }

    this.renderVistaGamificacion();
    const weekKey = window.GamificationEngine ? window.GamificationEngine.getISOWeekKey() : undefined;
    try {
      const [courseBoard, indBoard, events] = await Promise.all([
        window.DataService.getCourseScoreboard(weekKey),
        window.DataService.getIndividualScoreboard(
          weekKey,
          this.rankingScope === 'course' && profile.course_id ? profile.course_id : null
        ),
        window.DataService.getRecentEvents(profile.id, 12)
      ]);
      this._courseBoardCache = courseBoard;
      this._individualBoardCache = indBoard;
      this._eventsCache = events;
    } catch (e) {
      console.warn('Error cargando tableros:', e);
    }

    this.renderVistaGamificacion();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  cambiarTab(tab) {
    this.activeTab = tab;
    this.renderVistaGamificacion();
  },

  async cambiarScopeRanking(scope) {
    this.rankingScope = scope === 'global' ? 'global' : 'course';
    const profile = window.AuthUI && window.AuthUI.currentProfile;
    const weekKey = window.GamificationEngine ? window.GamificationEngine.getISOWeekKey() : undefined;
    this._individualBoardCache = await window.DataService.getIndividualScoreboard(
      weekKey,
      this.rankingScope === 'course' && profile && profile.course_id ? profile.course_id : null
    );
    this.renderVistaGamificacion();
  },

  async comprarEscudo() {
    const profile = window.AuthUI && window.AuthUI.currentProfile;
    if (!profile || !window.GamificationEngine) return;
    try {
      const updated = await window.GamificationEngine.comprarItemTienda(profile, 'streak_freeze');
      window.AuthUI.currentProfile = updated;
      this.actualizarHUD();
      this.showToast({
        iconName: 'shield',
        title: 'Escudo de constancia adquirido',
        subtitle: `Tenés ${updated.streak_freezes} escudo(s) disponibles para cubrir una semana inactiva.`,
        tone: 'blue'
      });
      this._eventsCache = await window.DataService.getRecentEvents(updated.id, 12);
      this.renderVistaGamificacion();
    } catch (e) {
      this.showToast({
        iconName: 'alert',
        title: 'No se pudo completar el canje',
        subtitle: e.message || 'Voltios insuficientes o límite alcanzado.',
        tone: 'rose'
      });
    }
  },

  async probarSimulacionSemanaPerdida() {
    const profile = window.AuthUI && window.AuthUI.currentProfile;
    const course = window.AuthUI && window.AuthUI.currentCourse;
    if (!profile || !window.GamificationEngine) return;
    const res = await window.GamificationEngine.simularSemanaPerdidaDemo(profile, course);
    window.AuthUI.currentProfile = res.profile;
    this.actualizarHUD();
    this._eventsCache = await window.DataService.getRecentEvents(res.profile.id, 12);
    this.renderVistaGamificacion();
    this.showToast({
      iconName: 'alert',
      title: res.notice === 'freeze_used' ? 'Escudo activado en simulación' : 'Ventana de recuperación iniciada',
      subtitle: 'Podés verificar el comportamiento de la racha semanal en el resumen.',
      tone: res.notice === 'freeze_used' ? 'blue' : 'amber'
    });
  },

  renderVistaGamificacion() {
    const container = document.getElementById('vista-gamificacion');
    const profile = window.AuthUI && window.AuthUI.currentProfile;
    const course = window.AuthUI && window.AuthUI.currentCourse;
    if (!container || !profile || !window.GamificationEngine) return;

    const G = window.GamificationEngine;
    const esc = window.escapeHtml;
    const settings = G.currentSettings || {};
    const activity = G.currentWeeklyActivity || { steps_completed: 0, perfect_steps: 0, exercises_completed: 0, xp_earned: 0 };
    const rank = G.getRankInfo(profile.xp_total || 0);
    const weeklyGoal = G.getWeeklyGoalForContext(profile, course, settings);
    const weeklyPct = Math.min(100, Math.round(((activity.steps_completed || 0) / Math.max(1, weeklyGoal)) * 100));
    const timeRem = G.getTimeRemainingInWeek();

    const tabs = [
      { id: 'resumen', label: 'Mi constancia', icon: 'flame' },
      { id: 'cursos', label: 'Entre comisiones', icon: 'users' },
      { id: 'ranking', label: 'Tabla de alumnos', icon: 'chart' },
      { id: 'insignias', label: 'Rangos e insignias', icon: 'award' }
    ];

    let bodyHtml = '';
    if (this.activeTab === 'resumen') {
      bodyHtml = this._renderTabResumen(profile, course, settings, activity, rank, weeklyGoal, weeklyPct, timeRem, G, esc);
    } else if (this.activeTab === 'cursos') {
      bodyHtml = this._renderTabCursos(profile, course, esc);
    } else if (this.activeTab === 'ranking') {
      bodyHtml = this._renderTabRanking(profile, esc);
    } else {
      bodyHtml = this._renderTabInsignias(profile, G, esc);
    }

    container.innerHTML = `
      <div class="space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 class="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Constancia y seguimiento semanal
            </h1>
            <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
              Métricas de práctica regular, cumplimiento de objetivos semanales y comparación entre comisiones.
            </p>
          </div>
          <div class="flex items-center gap-2 text-xs font-mono">
            <span class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
              ${profile.xp_total || 0} XP total
            </span>
            <span class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
              ${profile.voltios || 0} V disponibles
            </span>
          </div>
        </div>

        <div class="flex overflow-x-auto no-scrollbar gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-3 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
          ${tabs.map((t) => {
            const active = this.activeTab === t.id;
            return `
              <button
                type="button"
                onclick="GamificationUI.cambiarTab('${t.id}')"
                class="shrink-0 whitespace-nowrap px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }"
              >
                ${this._icon(t.icon, 'w-3.5 h-3.5')}
                <span>${esc(t.label)}</span>
              </button>
            `;
          }).join('')}
        </div>

        ${bodyHtml}
      </div>
    `;
  },

  _renderTabResumen(profile, course, settings, activity, rank, weeklyGoal, weeklyPct, timeRem, G, esc) {
    const challenge = G.getActiveChallenge(settings);
    const chProg = Math.min(challenge.target, activity[challenge.metric] || 0);
    const chPct = Math.round((chProg / Math.max(1, challenge.target)) * 100);
    const freezeCost = settings.freezeCost || 80;
    const maxFreezes = 3;
    const timeLabel = timeRem.days > 0 ? `${timeRem.days}d ${timeRem.hours}h` : `${timeRem.hours}h`;
    const isDemo = window.DataService.getMode() === 'demo';
    const events = this._eventsCache || [];

    return `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div class="lg:col-span-7 space-y-5">
          <!-- Meta semanal -->
          <div class="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div class="flex items-start justify-between gap-3">
              <div>
                <div class="text-xs font-medium text-slate-500 dark:text-slate-400">Objetivo semanal de práctica</div>
                <div class="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  <span class="font-mono">${activity.steps_completed || 0} / ${weeklyGoal}</span> pasos completados
                </div>
              </div>
              <span class="px-2.5 py-1 rounded-full text-xs font-medium ${
                weeklyPct >= 100
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25'
                  : 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border border-sky-500/25'
              }">
                ${weeklyPct >= 100 ? 'Meta cumplida' : `Restan ${timeLabel}`}
              </span>
            </div>

            <div class="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div class="h-full rounded-full ${weeklyPct >= 100 ? 'bg-emerald-500' : 'bg-sky-500'} transition-all" style="width:${weeklyPct}%"></div>
            </div>

            <div class="grid grid-cols-3 gap-3 pt-1 text-center">
              <div class="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div class="text-lg font-mono font-bold text-slate-900 dark:text-white">${profile.streak_current || 0}</div>
                <div class="text-[11px] text-slate-500">Semanas seguidas</div>
              </div>
              <div class="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div class="text-lg font-mono font-bold text-slate-900 dark:text-white">${profile.streak_best || 0}</div>
                <div class="text-[11px] text-slate-500">Mejor marca</div>
              </div>
              <div class="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div class="text-lg font-mono font-bold text-slate-900 dark:text-white">${activity.perfect_steps || 0}</div>
                <div class="text-[11px] text-slate-500">Pasos sin error</div>
              </div>
            </div>
          </div>

          <!-- Desafío semanal -->
          <div class="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-sm font-semibold text-slate-900 dark:text-white">${esc(challenge.titulo)}</h3>
              <span class="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                +${challenge.rewardXp} XP · +${challenge.rewardVoltios} V
              </span>
            </div>
            <p class="text-xs text-slate-600 dark:text-slate-400">${esc(challenge.descripcion)}</p>
            <div class="flex items-center gap-3">
              <div class="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div class="h-full rounded-full bg-emerald-500 transition-all" style="width:${chPct}%"></div>
              </div>
              <span class="text-xs font-mono text-slate-600 dark:text-slate-300">${chProg}/${challenge.target}</span>
            </div>
          </div>

          <!-- Eventos recientes -->
          <div class="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <h3 class="text-sm font-semibold text-slate-900 dark:text-white">Registro reciente de actividad</h3>
            ${events.length ? `
              <div class="divide-y divide-slate-100 dark:divide-slate-800">
                ${events.slice(0, 8).map((ev) => `
                  <div class="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <span class="text-slate-700 dark:text-slate-300 truncate">${esc((ev.metadata && ev.metadata.label) || ev.description || ev.event_type)}</span>
                    <span class="font-mono text-slate-500 shrink-0">
                      ${ev.xp_delta ? `${ev.xp_delta > 0 ? '+' : ''}${ev.xp_delta} XP` : ''}
                      ${ev.voltios_delta ? ` · ${ev.voltios_delta > 0 ? '+' : ''}${ev.voltios_delta} V` : ''}
                    </span>
                  </div>
                `).join('')}
              </div>
            ` : `
              <p class="text-xs text-slate-500 dark:text-slate-400">Todavía no hay eventos registrados en esta sesión.</p>
            `}
          </div>
        </div>

        <div class="lg:col-span-5 space-y-5">
          <!-- Nivel actual -->
          <div class="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div class="flex items-center justify-between">
              <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Categoría actual</span>
              <span class="text-xs font-mono text-slate-500">${profile.xp_total || 0} XP</span>
            </div>
            <div class="text-base font-bold text-slate-900 dark:text-white">${esc(rank.current.nombre)}</div>
            <div class="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div class="h-full rounded-full bg-indigo-500" style="width:${rank.percent || 0}%"></div>
            </div>
            <div class="text-[11px] text-slate-500 dark:text-slate-400">
              ${rank.next ? `Faltan ${rank.xpToNext} XP para ${esc(rank.next.nombre)}.` : 'Nivel máximo alcanzado en la cátedra.'}
            </div>
          </div>

          <!-- Escudos de constancia -->
          <div class="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <span class="text-sky-600 dark:text-sky-400">${this._icon('shield', 'w-4 h-4')}</span>
                <span>Escudos de constancia</span>
              </div>
              <span class="text-xs font-mono text-slate-500">${profile.streak_freezes || 0}/${maxFreezes}</span>
            </div>
            <p class="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Si una semana de parciales no llegás a completar la meta, el escudo protege automáticamente tu racha sin perder el acumulado.
            </p>
            <button
              type="button"
              onclick="GamificationUI.comprarEscudo()"
              ${(profile.streak_freezes || 0) >= maxFreezes || (profile.voltios || 0) < freezeCost ? 'disabled' : ''}
              class="w-full q-btn q-btn-secondary text-xs justify-center"
            >
              Canjear escudo por ${freezeCost} V
            </button>
          </div>

          ${isDemo ? `
            <div class="p-4 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div class="text-xs font-semibold text-slate-700 dark:text-slate-300">Simulación de prueba (Modo Demo)</div>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">
                Simula el cierre de una semana sin meta alcanzada para verificar escudos y recuperación en 48h.
              </p>
              <button
                type="button"
                onclick="GamificationUI.probarSimulacionSemanaPerdida()"
                class="w-full q-btn q-btn-secondary text-xs justify-center"
              >
                Simular semana incompleta
              </button>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  },

  _renderTabCursos(profile, course, esc) {
    const rows = this._courseBoardCache || [];
    return `
      <div class="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div>
          <h3 class="text-sm font-semibold text-slate-900 dark:text-white">Desempeño por comisión</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Comparativa normalizada por promedio semanal de estudiantes para equilibrar comisiones de distinto tamaño.
          </p>
        </div>

        <div class="space-y-2.5">
          ${rows.length ? rows.map((r, idx) => {
            const isMine = course && r.course_id === course.id;
            return `
              <div class="p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                isMine
                  ? 'bg-emerald-500/5 border-emerald-500/35'
                  : 'bg-slate-50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800'
              }">
                <div class="flex items-center gap-3">
                  <span class="w-7 h-7 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
                    ${idx + 1}
                  </span>
                  <div>
                    <div class="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <span>${esc(r.course_name)}</span>
                      <span class="text-xs font-mono text-slate-500">${esc(r.course_code)}</span>
                      ${isMine ? '<span class="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-medium">Tu comisión</span>' : ''}
                    </div>
                    <div class="text-xs text-slate-500 dark:text-slate-400">
                      ${r.member_count || 0} integrante(s) · ${r.active_members || 0} activo(s) esta semana
                    </div>
                  </div>
                </div>
                <div class="text-right font-mono">
                  <div class="text-sm font-bold text-emerald-700 dark:text-emerald-400">${r.avg_weekly_xp || 0} XP prom.</div>
                  <div class="text-[11px] text-slate-500">${r.total_weekly_xp || 0} XP total</div>
                </div>
              </div>
            `;
          }).join('') : `
            <p class="text-xs text-slate-500 py-6 text-center">No hay comisiones activas para mostrar.</p>
          `}
        </div>
      </div>
    `;
  },

  _renderTabRanking(profile, esc) {
    const rows = this._individualBoardCache || [];
    return `
      <div class="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="text-sm font-semibold text-slate-900 dark:text-white">Tabla semanal de estudiantes</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400">Ordenado por XP semanal y racha acumulada.</p>
          </div>
          <div class="inline-flex rounded-lg p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
            <button
              type="button"
              onclick="GamificationUI.cambiarScopeRanking('course')"
              class="px-3 py-1 rounded-md font-medium transition-colors ${
                this.rankingScope === 'course'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }"
            >
              Mi comisión
            </button>
            <button
              type="button"
              onclick="GamificationUI.cambiarScopeRanking('global')"
              class="px-3 py-1 rounded-md font-medium transition-colors ${
                this.rankingScope === 'global'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }"
            >
              Todas las comisiones
            </button>
          </div>
        </div>

        <div class="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
          <table class="w-full text-left text-xs">
            <thead class="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th class="px-3 sm:px-4 py-2.5 font-medium">#</th>
                <th class="px-3 sm:px-4 py-2.5 font-medium">Estudiante</th>
                <th class="hidden md:table-cell px-4 py-2.5 font-medium">Comisión</th>
                <th class="px-3 sm:px-4 py-2.5 font-medium text-right">XP sem.</th>
                <th class="hidden sm:table-cell px-4 py-2.5 font-medium text-right">XP total</th>
                <th class="px-3 sm:px-4 py-2.5 font-medium text-right">Racha</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/70">
              ${rows.length ? rows.map((r, idx) => {
                const isMe = r.user_id === profile.id;
                return `
                  <tr class="${isMe ? 'bg-emerald-500/5 font-semibold' : ''}">
                    <td class="px-3 sm:px-4 py-3 font-mono text-slate-500">${idx + 1}</td>
                    <td class="px-3 sm:px-4 py-3 text-slate-900 dark:text-white min-w-0">
                      <div class="truncate">
                        ${esc(r.full_name)}
                        ${isMe ? '<span class="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px]">Vos</span>' : ''}
                      </div>
                      <div class="md:hidden text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">${esc(r.course_name)}</div>
                    </td>
                    <td class="hidden md:table-cell px-4 py-3 text-slate-500 dark:text-slate-400">${esc(r.course_name)}</td>
                    <td class="px-3 sm:px-4 py-3 text-right font-mono text-emerald-700 dark:text-emerald-400 whitespace-nowrap">${r.weekly_xp} XP</td>
                    <td class="hidden sm:table-cell px-4 py-3 text-right font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">${r.xp_total} XP</td>
                    <td class="px-3 sm:px-4 py-3 text-right font-mono whitespace-nowrap">${r.streak_current} sem</td>
                  </tr>
                `;
              }).join('') : `
                <tr>
                  <td colspan="6" class="px-4 py-8 text-center text-slate-500">
                    No hay estudiantes registrados en este filtro todavía.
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
      <div class="space-y-5">
        <div class="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
          <h3 class="text-sm font-semibold text-slate-900 dark:text-white">Niveles de progreso</h3>
          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            ${G.RANKS.map((rk) => {
              const unlocked = (profile.xp_total || 0) >= rk.minXp;
              return `
                <div class="p-3 rounded-xl border ${
                  unlocked
                    ? 'bg-emerald-500/5 border-emerald-500/35'
                    : 'bg-slate-50 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 opacity-60'
                }">
                  <div class="flex items-center justify-between mb-1.5">
                    <span class="${unlocked ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}">
                      ${this._icon(unlocked ? 'check' : 'lock', 'w-4 h-4')}
                    </span>
                    <span class="text-[11px] font-mono text-slate-500">${rk.minXp} XP</span>
                  </div>
                  <div class="text-xs font-semibold text-slate-900 dark:text-white leading-tight">${esc(rk.nombre)}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="text-sm font-semibold text-slate-900 dark:text-white">Reconocimientos</h3>
            <span class="text-xs font-mono text-slate-500">${owned.size}/${G.BADGES.length} obtenidos</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            ${G.BADGES.map((b) => {
              const has = owned.has(b.id);
              return `
                <div class="p-3.5 rounded-xl border flex items-start gap-3 ${
                  has
                    ? 'bg-emerald-500/5 border-emerald-500/35'
                    : 'bg-slate-50 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 opacity-60'
                }">
                  <div class="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    has
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-slate-200/70 dark:bg-slate-800 text-slate-400'
                  }">
                    ${this._icon(has ? 'award' : 'lock', 'w-4 h-4')}
                  </div>
                  <div class="min-w-0">
                    <div class="text-xs font-semibold text-slate-900 dark:text-white">${esc(b.nombre)}</div>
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
