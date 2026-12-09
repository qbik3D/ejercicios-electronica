/**
 * INTERFAZ DE AUTENTICACIÓN, SESIÓN, ROLES Y NAVEGACIÓN - QBIK CÁTEDRA UNLaM v4.1
 * Roles soportados: 'admin', 'teacher' (docente), 'student' (alumno).
 * Soporta inscripciones múltiples por comisiones (course_enrollments).
 */

window.escapeHtml = function (str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

window.AuthUI = {
  currentUser: null,
  currentProfile: null,
  currentCourse: null,
  currentEnrollments: [],
  authTab: 'login',
  activeNavTab: 'home', // 'home' | 'subjects' | 'constancy' | 'admin'
  _loading: false,

  _icon(name, cls = 'w-4 h-4') {
    return window.Icons && typeof window.Icons.svg === 'function'
      ? window.Icons.svg(name, cls)
      : '';
  },

  esAdmin() {
    return !!(this.currentProfile && this.currentProfile.role === 'admin');
  },

  esDocente() {
    return !!(this.currentProfile && this.currentProfile.role === 'teacher');
  },

  puedeGestionarComisiones() {
    return this.esAdmin() || this.esDocente();
  },

  getRoleLabel(role) {
    if (role === 'admin') return 'Administrador';
    if (role === 'teacher') return 'Docente';
    return 'Alumno';
  },

  ocultarTodasLasVistas() {
    const ids = [
      'vista-auth',
      'vista-seleccion-materias',
      'vista-plan-unidad',
      'vista-tarjeta-teorica',
      'vista-materia-ejercicios',
      'vista-gamificacion',
      'vista-admin'
    ];
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.add('hidden');
    });
  },

  setFocusMode(enabled) {
    if (!document || !document.body) return;
    document.body.classList.toggle('shell-hidden', !!enabled);
  },

  getMateriasHabilitadasIds() {
    if (!this.currentProfile) return [];
    const config = typeof MATERIAS_CONFIG !== 'undefined'
      ? MATERIAS_CONFIG
      : (window.MATERIAS_CONFIG || null);
    const todas = config ? Object.keys(config) : [];

    if (this.esAdmin()) return todas;

    const set = new Set();
    if (Array.isArray(this.currentProfile.enabled_subjects)) {
      this.currentProfile.enabled_subjects.forEach((s) => s && set.add(s));
    }

    (this.currentEnrollments || []).forEach((enr) => {
      const c = enr && enr.course ? enr.course : enr;
      if (!c) return;
      if (c.subject_id) set.add(c.subject_id);
      if (Array.isArray(c.default_subjects)) {
        c.default_subjects.forEach((s) => s && set.add(s));
      }
      if (Array.isArray(c.subjects)) {
        c.subjects.forEach((s) => s && set.add(s));
      }
    });

    if (this.currentCourse) {
      if (this.currentCourse.subject_id) set.add(this.currentCourse.subject_id);
      if (Array.isArray(this.currentCourse.default_subjects)) {
        this.currentCourse.default_subjects.forEach((s) => s && set.add(s));
      }
      if (Array.isArray(this.currentCourse.subjects)) {
        this.currentCourse.subjects.forEach((s) => s && set.add(s));
      }
    }

    return todas.filter((id) => set.has(id));
  },

  tieneAccesoAMateria(materiaId) {
    if (!this.currentProfile || !materiaId) return false;
    if (this.esAdmin()) return true;
    return this.getMateriasHabilitadasIds().includes(materiaId);
  },

  getComisionDeMateria(materiaId) {
    if (!materiaId) return this.currentCourse || null;
    const coversSubject = (c) =>
      c &&
      (c.subject_id === materiaId ||
        (Array.isArray(c.default_subjects) && c.default_subjects.includes(materiaId)) ||
        (Array.isArray(c.subjects) && c.subjects.includes(materiaId)));

    const match = (this.currentEnrollments || []).find((enr) => coversSubject(enr && enr.course ? enr.course : enr));
    if (match) return match.course || match;

    if (coversSubject(this.currentCourse)) {
      return this.currentCourse;
    }
    return null;
  },

  async initSession() {
    const session = await window.DataService.getSession();
    if (!session || !session.profile) {
      this.currentUser = null;
      this.currentProfile = null;
      this.currentCourse = null;
      this.currentEnrollments = [];
      this.actualizarControlesHeader(false);
      this.renderAuthView();
      return null;
    }

    await this._establecerSesion(session.user, session.profile);
    return { user: this.currentUser, profile: this.currentProfile };
  },

  async _establecerSesion(user, profile) {
    this.currentUser = user;
    this.currentProfile = profile;
    this.currentEnrollments =
      typeof window.DataService.getMyEnrollments === 'function'
        ? await window.DataService.getMyEnrollments(profile.id)
        : [];

    if (profile.course_id) {
      const fromEnr = this.currentEnrollments.find((e) => e.course_id === profile.course_id);
      this.currentCourse =
        (fromEnr && fromEnr.course) || (await window.DataService.getCourseById(profile.course_id));
    } else if (this.currentEnrollments.length > 0 && this.currentEnrollments[0].course) {
      this.currentCourse = this.currentEnrollments[0].course;
    } else {
      this.currentCourse = null;
    }

    if (window.GamificationEngine) {
      const gamRes = await window.GamificationEngine.initForSession(profile, this.currentCourse);
      this.currentProfile = gamRes.profile;

      if (gamRes.notice === 'freeze_used' && window.GamificationUI) {
        window.GamificationUI.showToast({
          iconName: 'shield',
          title: 'Escudo de constancia activado',
          subtitle: `Protegió tu racha de ${gamRes.noticeData.streak} semanas. Te quedan ${gamRes.noticeData.remainingFreezes} escudo(s).`,
          tone: 'blue'
        });
      } else if (gamRes.notice === 'rescue_started' && window.GamificationUI) {
        window.GamificationUI.showToast({
          iconName: 'alert',
          title: 'Ventana de recuperación activa',
          subtitle: `Tenés ${gamRes.noticeData.hours}h para resolver ${gamRes.noticeData.requiredSteps} pasos sin errores y conservar tu racha de ${gamRes.noticeData.brokenFrom} sem.`,
          tone: 'amber',
          duration: 7000
        });
      } else if (gamRes.notice === 'rescue_expired' && window.GamificationUI) {
        window.GamificationUI.showToast({
          iconName: 'alert',
          title: 'Ventana de recuperación vencida',
          subtitle: 'Iniciá una nueva racha cumpliendo el objetivo semanal.',
          tone: 'rose'
        });
      }
    }

    this.actualizarControlesHeader(true);
    this.renderNavigation('home');
    if (window.GamificationUI) {
      window.GamificationUI.actualizarHUD();
    }
  },

  actualizarControlesHeader(logueado) {
    const logoutMobile = document.getElementById('btn-logout-mobile');
    const pill = document.getElementById('header-gamification-pill');

    if (!logueado || !this.currentProfile) {
      this.setFocusMode(true);
      if (logoutMobile) logoutMobile.classList.add('hidden');
      if (pill) pill.classList.add('hidden');
      return;
    }

    this.setFocusMode(false);
    if (logoutMobile) {
      logoutMobile.classList.remove('hidden');
      logoutMobile.classList.add('inline-flex');
    }
    if (pill) {
      pill.classList.remove('hidden');
      pill.classList.add('inline-flex');
    }

    const nameEl = document.getElementById('sidebar-user-name');
    const badgeEl = document.getElementById('sidebar-role-badge');
    if (nameEl) {
      nameEl.innerText = this.currentProfile.full_name || this.currentProfile.email || 'Usuario';
    }
    if (badgeEl) {
      const role = this.currentProfile.role || 'student';
      const label = this.getRoleLabel(role);
      const count = (this.currentEnrollments || []).length;
      if (role === 'student' && count > 0) {
        badgeEl.innerText = `${label} · ${count} ${count === 1 ? 'comisión' : 'comisiones'}`;
      } else if (role === 'teacher') {
        const mats = (this.currentProfile.enabled_subjects || []).length;
        badgeEl.innerText = `${label} · ${mats} ${mats === 1 ? 'materia' : 'materias'}`;
      } else {
        badgeEl.innerText = label;
      }
    }
  },

  renderNavigation(activeTab = this.activeNavTab || 'home') {
    this.activeNavTab = activeTab;
    const sidebarNav = document.getElementById('sidebar-nav');
    const bottomNav = document.getElementById('app-bottom-nav');

    if (!this.currentProfile) {
      if (sidebarNav) sidebarNav.innerHTML = '';
      if (bottomNav) bottomNav.innerHTML = '';
      return;
    }

    const items = [
      {
        id: 'home',
        label: 'Inicio',
        mobileLabel: 'Inicio',
        icon: 'home',
        onclick: 'volverAMaterias()'
      },
      {
        id: 'subjects',
        label: 'Mis materias',
        mobileLabel: 'Materias',
        icon: 'book',
        onclick: "AuthUI.irASeccionMaterias()"
      },
      {
        id: 'constancy',
        label: 'Constancia y comisiones',
        mobileLabel: 'Constancia',
        icon: 'chart',
        onclick: "GamificationUI.abrirVistaGamificacion('resumen')"
      }
    ];

    if (this.esAdmin()) {
      items.push({
        id: 'admin',
        label: 'Administración',
        mobileLabel: 'Admin',
        icon: 'sliders',
        onclick: "AdminUI.abrirPanelAdmin('users')"
      });
    } else if (this.esDocente()) {
      items.push({
        id: 'admin',
        label: 'Gestión docente',
        mobileLabel: 'Comisiones',
        icon: 'users',
        onclick: "AdminUI.abrirPanelAdmin('courses')"
      });
    }

    if (sidebarNav) {
      sidebarNav.innerHTML = items
        .map((item) => {
          const isActive = item.id === activeTab;
          return `
            <button
              type="button"
              onclick="${item.onclick}"
              class="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors text-left ${
                isActive
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-semibold border border-emerald-500/20'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white border border-transparent'
              }"
            >
              ${this._icon(item.icon, 'w-4 h-4 shrink-0')}
              <span class="truncate">${window.escapeHtml(item.label)}</span>
            </button>
          `;
        })
        .join('');
    }

    if (bottomNav) {
      bottomNav.style.gridTemplateColumns = `repeat(${items.length}, minmax(0, 1fr))`;
      bottomNav.innerHTML = items
        .map((item) => {
          const isActive = item.id === activeTab;
          return `
            <button
              type="button"
              onclick="${item.onclick}"
              class="relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium min-w-0 h-full px-1 transition-colors ${
                isActive
                  ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }"
            >
              ${isActive ? '<span class="absolute top-0 w-8 h-0.5 rounded-full bg-emerald-500"></span>' : ''}
              ${this._icon(item.icon, 'w-5 h-5 shrink-0')}
              <span class="truncate max-w-full">${window.escapeHtml(item.mobileLabel)}</span>
            </button>
          `;
        })
        .join('');
    }
  },

  irASeccionMaterias() {
    this.renderNavigation('subjects');
    if (typeof window.volverAMaterias === 'function') {
      window.volverAMaterias({ navTab: 'subjects', scrollToGrid: true });
    }
  },

  cambiarTabAuth(tab) {
    this.authTab = tab === 'register' ? 'register' : 'login';
    this.renderAuthView();
  },

  renderAuthView(notice = null) {
    this.ocultarTodasLasVistas();
    this.setFocusMode(true);
    const container = document.getElementById('vista-auth');
    if (!container) return;
    container.classList.remove('hidden');

    const isDemo = window.DataService.getMode() === 'demo';
    const isDark = document.documentElement.classList.contains('dark');
    const logoSrc = isDark ? 'logo-hz-dark.png' : 'logo-hz-white.png';
    const esc = window.escapeHtml;

    container.innerHTML = `
      <div class="min-h-0 lg:min-h-[82vh] flex flex-col justify-center py-4 sm:py-6 space-y-5 lg:space-y-0">
        <!-- Marca compacta visible arriba del formulario en móvil -->
        <div class="flex lg:hidden flex-wrap items-center justify-between gap-2">
          <img src="${logoSrc}" alt="Qbik Cátedra" class="h-8 w-auto object-contain" />
          <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
            isDemo
              ? 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
          }">
            ${this._icon(isDemo ? 'alert' : 'check', 'w-3.5 h-3.5')}
            <span>${isDemo ? 'Modo Demo' : 'UNLaM'}</span>
          </span>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          <!-- Columna izquierda en desktop (debajo en móvil): Identidad institucional y propuesta pedagógica -->
          <div class="order-2 lg:order-1 lg:col-span-7 space-y-5">
            <div class="hidden lg:flex flex-wrap items-center gap-3">
              <img src="${logoSrc}" alt="Qbik Cátedra" class="h-10 w-auto object-contain" />
              <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                isDemo
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
                  : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              }">
                ${this._icon(isDemo ? 'alert' : 'check', 'w-3.5 h-3.5')}
                <span>${isDemo ? 'Entorno Demo Local' : 'Cátedra Electrónica · UNLaM'}</span>
              </span>
            </div>

            <div class="space-y-3">
              <h1 class="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight leading-tight">
                Práctica guiada de Ingeniería Electrónica, organizada por cátedra y comisión.
              </h1>
              <p class="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
                Cada unidad combina una tarjeta teórica previa con ejercicios paso a paso y verificación numérica. Avanzá en el orden propuesto por tu cátedra y repasá los contenidos ya aprobados cuando lo necesites.
              </p>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div class="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div class="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-2.5">
                  ${this._icon('book', 'w-4 h-4')}
                </div>
                <div class="text-sm font-semibold text-slate-900 dark:text-white">Teoría antes de practicar</div>
                <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  Síntesis conceptual y fórmulas clave antes de abordar cada problema.
                </p>
              </div>
              <div class="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div class="w-8 h-8 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center mb-2.5">
                  ${this._icon('check', 'w-4 h-4')}
                </div>
                <div class="text-sm font-semibold text-slate-900 dark:text-white">Recorrido estratégico</div>
                <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  Orden progresivo definido por el docente con acceso libre a lo ya aprobado.
                </p>
              </div>
              <div class="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div class="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-2.5">
                  ${this._icon('flame', 'w-4 h-4')}
                </div>
                <div class="text-sm font-semibold text-slate-900 dark:text-white">Constancia semanal</div>
                <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  Seguimiento de metas semanales por comisión y modo offline instalable.
                </p>
              </div>
            </div>

            ${isDemo ? `
              <div class="p-4 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Acceso rápido para evaluación (Modo Demo)
                  </span>
                  <span class="text-xs font-mono text-slate-500">3 roles disponibles</span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onclick="AuthUI.loginDemoRapido('alumno@qbik.com.ar', 'alumno123')"
                    class="text-left p-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 dark:hover:border-emerald-500 transition-colors group"
                  >
                    <div class="flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                      <span class="flex items-center gap-1.5">${this._icon('graduationCap', 'w-3.5 h-3.5')} Alumno</span>
                      ${this._icon('arrowRight', 'w-3.5 h-3.5')}
                    </div>
                    <div class="text-[11px] font-mono text-slate-500 mt-1 truncate">alumno@qbik.com.ar</div>
                    <div class="text-[11px] text-slate-500 mt-0.5">2 comisiones activas</div>
                  </button>

                  <button
                    type="button"
                    onclick="AuthUI.loginDemoRapido('docente@qbik.com.ar', 'docente123')"
                    class="text-left p-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-sky-500 dark:hover:border-sky-500 transition-colors group"
                  >
                    <div class="flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400">
                      <span class="flex items-center gap-1.5">${this._icon('users', 'w-3.5 h-3.5')} Docente</span>
                      ${this._icon('arrowRight', 'w-3.5 h-3.5')}
                    </div>
                    <div class="text-[11px] font-mono text-slate-500 mt-1 truncate">docente@qbik.com.ar</div>
                    <div class="text-[11px] text-slate-500 mt-0.5">Cátedra Teoría de Circuitos III</div>
                  </button>

                  <button
                    type="button"
                    onclick="AuthUI.loginDemoRapido('admin@qbik.com.ar', 'admin123')"
                    class="text-left p-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-500 transition-colors group"
                  >
                    <div class="flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                      <span class="flex items-center gap-1.5">${this._icon('sliders', 'w-3.5 h-3.5')} Admin</span>
                      ${this._icon('arrowRight', 'w-3.5 h-3.5')}
                    </div>
                    <div class="text-[11px] font-mono text-slate-500 mt-1 truncate">admin@qbik.com.ar</div>
                    <div class="text-[11px] text-slate-500 mt-0.5">Control total del sistema</div>
                  </button>
                </div>
                <p class="text-[11px] text-slate-500 dark:text-slate-400">
                  Códigos de comisión de prueba: <code class="font-mono text-slate-700 dark:text-slate-300">E1-TN26</code>, <code class="font-mono text-slate-700 dark:text-slate-300">TC3-26</code>, <code class="font-mono text-slate-700 dark:text-slate-300">EA1-TM26</code>, <code class="font-mono text-slate-700 dark:text-slate-300">E2-26</code>
                </p>
              </div>
            ` : ''}
          </div>

          <!-- Columna derecha en desktop (primero en móvil): Formulario de ingreso o registro -->
          <div class="order-1 lg:order-2 lg:col-span-5">
            <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm">
              <div class="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 mb-5 text-xs">
                <button
                  type="button"
                  onclick="AuthUI.cambiarTabAuth('login')"
                  class="py-2 rounded-lg font-semibold transition-colors ${
                    this.authTab === 'login'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }"
                >
                  Iniciar sesión
                </button>
                <button
                  type="button"
                  onclick="AuthUI.cambiarTabAuth('register')"
                  class="py-2 rounded-lg font-semibold transition-colors ${
                    this.authTab === 'register'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }"
                >
                  Crear cuenta
                </button>
              </div>

              ${notice ? `
                <div class="mb-4 p-3 rounded-xl text-xs border ${
                  notice.tone === 'emerald'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-300'
                }">
                  ${esc(notice.text)}
                </div>
              ` : ''}

              <div id="auth-error-box" class="hidden mb-4 p-3 rounded-xl text-xs bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300"></div>

              ${this.authTab === 'login' ? `
                <form onsubmit="AuthUI.handleLoginSubmit(event)" class="space-y-4">
                  <div>
                    <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Correo electrónico</label>
                    <input
                      type="email"
                      id="auth-login-email"
                      required
                      autocomplete="email"
                      placeholder="nombre@unlam.edu.ar"
                      class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Contraseña</label>
                    <input
                      type="password"
                      id="auth-login-password"
                      required
                      autocomplete="current-password"
                      placeholder="••••••••"
                      class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    id="btn-auth-submit"
                    class="w-full q-btn q-btn-primary py-2.5 text-sm justify-center"
                  >
                    Ingresar a la plataforma
                  </button>
                </form>
              ` : `
                <form onsubmit="AuthUI.handleRegisterSubmit(event)" class="space-y-3.5">
                  <div>
                    <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Nombre y apellido</label>
                    <input
                      type="text"
                      id="auth-reg-name"
                      required
                      autocomplete="name"
                      placeholder="Ej: Ana García"
                      class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-emerald-500 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Correo electrónico</label>
                    <input
                      type="email"
                      id="auth-reg-email"
                      required
                      autocomplete="email"
                      placeholder="ana.garcia@unlam.edu.ar"
                      class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-emerald-500 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Contraseña (mín. 6 caracteres)</label>
                    <input
                      type="password"
                      id="auth-reg-password"
                      required
                      minlength="6"
                      autocomplete="new-password"
                      placeholder="••••••••"
                      class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-emerald-500 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Código de comisión <span class="text-slate-400">(opcional)</span>
                    </label>
                    <input
                      type="text"
                      id="auth-reg-code"
                      placeholder="Ej: E1-TN26"
                      class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-emerald-500 rounded-xl px-3.5 py-2 text-sm font-mono uppercase text-slate-900 dark:text-white focus:outline-none"
                    />
                    <p class="text-[11px] text-slate-500 mt-1">
                      Si cursás varias materias, podés sumar más códigos luego desde tu panel de inicio.
                    </p>
                  </div>
                  <button
                    type="submit"
                    id="btn-auth-submit"
                    class="w-full q-btn q-btn-success py-2.5 text-sm justify-center"
                  >
                    Crear cuenta
                  </button>
                </form>
              `}
            </div>
          </div>
        </div>
      </div>
    `;
  },

  _mostrarErrorAuth(msg) {
    const box = document.getElementById('auth-error-box');
    if (box) {
      box.innerText = msg;
      box.classList.remove('hidden');
    }
  },

  async loginDemoRapido(email, password) {
    await this._ejecutarLogin(email, password);
  },

  async handleLoginSubmit(event) {
    event.preventDefault();
    const email = document.getElementById('auth-login-email')?.value || '';
    const password = document.getElementById('auth-login-password')?.value || '';
    await this._ejecutarLogin(email, password);
  },

  async _ejecutarLogin(email, password) {
    const btn = document.getElementById('btn-auth-submit');
    if (btn) {
      btn.disabled = true;
      btn.innerText = 'Ingresando...';
    }
    try {
      const { user, profile } = await window.DataService.signIn(email, password);
      await this._establecerSesion(user, profile);
      if (typeof window.procesarRutaHash === 'function') {
        window.procesarRutaHash();
      } else if (typeof window.volverAMaterias === 'function') {
        window.volverAMaterias();
      }
    } catch (err) {
      this._mostrarErrorAuth(err.message || 'No se pudo iniciar sesión.');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerText = 'Ingresar a la plataforma';
      }
    }
  },

  async handleRegisterSubmit(event) {
    event.preventDefault();
    const fullName = document.getElementById('auth-reg-name')?.value || '';
    const email = document.getElementById('auth-reg-email')?.value || '';
    const password = document.getElementById('auth-reg-password')?.value || '';
    const inviteCode = document.getElementById('auth-reg-code')?.value || '';

    const btn = document.getElementById('btn-auth-submit');
    if (btn) {
      btn.disabled = true;
      btn.innerText = 'Creando cuenta...';
    }

    try {
      const res = await window.DataService.signUp({ email, password, fullName, inviteCode });
      if (res.needsEmailConfirm) {
        this.authTab = 'login';
        this.renderAuthView({
          tone: 'emerald',
          text: 'Cuenta creada. Revisá tu casilla de correo para confirmar tu email antes de iniciar sesión.'
        });
        return;
      }

      await this._establecerSesion(res.user, res.profile);
      if (typeof window.volverAMaterias === 'function') {
        window.volverAMaterias();
      }
    } catch (err) {
      this._mostrarErrorAuth(err.message || 'No se pudo completar el registro.');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerText = 'Crear cuenta';
      }
    }
  },

  async logout() {
    await window.DataService.signOut();
    this.currentUser = null;
    this.currentProfile = null;
    this.currentCourse = null;
    this.currentEnrollments = [];
    this.actualizarControlesHeader(false);
    if (window.location.hash) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    this.renderAuthView();
  },

  abrirModalCodigoCurso() {
    const modal = document.getElementById('modal-codigo-curso');
    const input = document.getElementById('input-modal-codigo-curso');
    const err = document.getElementById('error-modal-codigo-curso');
    if (err) err.classList.add('hidden');
    if (input) input.value = '';
    if (modal) modal.classList.remove('hidden');
    setTimeout(() => input && input.focus(), 50);
  },

  cerrarModalCodigoCurso() {
    const modal = document.getElementById('modal-codigo-curso');
    if (modal) modal.classList.add('hidden');
  },

  async submitModalCodigoCurso(event) {
    event.preventDefault();
    const input = document.getElementById('input-modal-codigo-curso');
    const errBox = document.getElementById('error-modal-codigo-curso');
    if (!input || !this.currentProfile) return;

    try {
      const { profile, course } = await window.DataService.redeemInviteCode(
        this.currentProfile.id,
        input.value
      );
      this.currentProfile = profile;
      this.currentCourse = course;
      if (typeof window.DataService.getMyEnrollments === 'function') {
        this.currentEnrollments = await window.DataService.getMyEnrollments(profile.id);
      }
      this.actualizarControlesHeader(true);
      this.cerrarModalCodigoCurso();

      if (window.GamificationUI) {
        window.GamificationUI.showToast({
          iconName: 'graduationCap',
          title: `Inscripción confirmada: ${course.name}`,
          subtitle: 'Las unidades de la materia ya están disponibles en tu inicio.',
          tone: 'emerald'
        });
        window.GamificationUI.actualizarHUD();
      }
      if (typeof window.renderizarGridMaterias === 'function') {
        window.renderizarGridMaterias();
      }
    } catch (e) {
      if (errBox) {
        errBox.innerText = e.message || 'Código inválido.';
        errBox.classList.remove('hidden');
      }
    }
  }
};
