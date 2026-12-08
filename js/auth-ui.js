/**
 * INTERFAZ DE AUTENTICACIÓN, SESIÓN Y CONTROL DE ACCESO - QBIK CÁTEDRA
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
  authTab: 'login',
  _loading: false,

  ocultarTodasLasVistas() {
    const ids = [
      'vista-auth',
      'vista-seleccion-materias',
      'vista-materia-ejercicios',
      'vista-compendio-teoria',
      'vista-gamificacion',
      'vista-admin'
    ];
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.add('hidden');
    });
  },

  tieneAccesoAMateria(materiaId) {
    if (!this.currentProfile) return false;
    if (this.currentProfile.role === 'admin') return true;
    return (
      Array.isArray(this.currentProfile.enabled_subjects) &&
      this.currentProfile.enabled_subjects.includes(materiaId)
    );
  },

  async initSession() {
    const session = await window.DataService.getSession();
    if (!session || !session.profile) {
      this.currentUser = null;
      this.currentProfile = null;
      this.currentCourse = null;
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
    this.currentCourse = profile.course_id
      ? await window.DataService.getCourseById(profile.course_id)
      : null;

    if (window.GamificationEngine) {
      const gamRes = await window.GamificationEngine.initForSession(profile, this.currentCourse);
      this.currentProfile = gamRes.profile;

      if (gamRes.notice === 'freeze_used' && window.GamificationUI) {
        window.GamificationUI.showToast({
          icon: '🛡️',
          title: '¡Escudo de Congelamiento activado!',
          subtitle: `Protegió tu racha de ${gamRes.noticeData.streak} semanas. Te quedan ${gamRes.noticeData.remainingFreezes} escudo(s).`,
          tone: 'blue'
        });
      } else if (gamRes.notice === 'rescue_started' && window.GamificationUI) {
        window.GamificationUI.showToast({
          icon: '🆘',
          title: '¡Misión de Rescate iniciada!',
          subtitle: `Tenés ${gamRes.noticeData.hours}h para resolver ${gamRes.noticeData.requiredSteps} pasos perfectos y salvar tu racha de ${gamRes.noticeData.brokenFrom} sem.`,
          tone: 'amber',
          duration: 7000
        });
      } else if (gamRes.notice === 'rescue_expired' && window.GamificationUI) {
        window.GamificationUI.showToast({
          icon: '⌛',
          title: 'Ventana de rescate expirada',
          subtitle: 'Empezá una nueva racha resolviendo tus objetivos de esta semana.',
          tone: 'rose'
        });
      }
    }

    this.actualizarControlesHeader(true);
    if (window.GamificationUI) {
      window.GamificationUI.actualizarHUD();
    }
  },

  actualizarControlesHeader(logueado) {
    const controls = document.getElementById('header-user-controls');
    const btnAdmin = document.getElementById('btn-nav-admin');
    const userNameEl = document.getElementById('header-user-name');

    if (!logueado || !this.currentProfile) {
      if (controls) {
        controls.classList.add('hidden');
        controls.classList.remove('flex');
      }
      if (btnAdmin) {
        btnAdmin.classList.add('hidden');
        btnAdmin.classList.remove('flex');
      }
      return;
    }

    if (controls) {
      controls.classList.remove('hidden');
      controls.classList.add('flex');
    }
    if (userNameEl) {
      userNameEl.innerText = this.currentProfile.full_name || this.currentProfile.email;
    }
    if (btnAdmin) {
      if (this.currentProfile.role === 'admin') {
        btnAdmin.classList.remove('hidden');
        btnAdmin.classList.add('flex');
      } else {
        btnAdmin.classList.add('hidden');
        btnAdmin.classList.remove('flex');
      }
    }
  },

  cambiarTabAuth(tab) {
    this.authTab = tab === 'register' ? 'register' : 'login';
    this.renderAuthView();
  },

  renderAuthView(notice = null) {
    this.ocultarTodasLasVistas();
    const container = document.getElementById('vista-auth');
    if (!container) return;
    container.classList.remove('hidden');

    // Limpiar controles contextuales de materia en el header
    const idsOcultar = [
      'header-btn-volver-materias',
      'header-info-materia',
      'btn-repaso-teoria',
      'btn-reiniciar-progreso',
      'header-stats-container'
    ];
    idsOcultar.forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.classList.add('hidden');
        el.classList.remove('flex');
      }
    });
    const tagline = document.getElementById('header-portal-tagline');
    if (tagline) {
      tagline.classList.remove('hidden');
      tagline.classList.add('sm:flex');
    }

    const isDemo = window.DataService.getMode() === 'demo';
    const esc = window.escapeHtml;

    container.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <!-- Columna izquierda: Presentación y Demo rápida -->
        <div class="lg:col-span-7 space-y-5">
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono border ${
            isDemo
              ? 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
          }">
            <span>${isDemo ? '🧪' : '☁️'}</span>
            <span>${isDemo ? 'Modo Demo Local Activo (sin configurar servidor aún)' : 'Conectado a Supabase en Tiempo Real'}</span>
          </div>

          <h2 class="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight leading-tight">
            Entrenamiento guiado de Ingeniería Electrónica, ahora por cursos y desafíos semanales.
          </h2>

          <p class="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Resolvé problemas paso a paso con verificación matemática, consultá el compendio teórico en formato imprimible y sumá XP junto a tu curso manteniendo tu racha semanal.
          </p>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div class="p-3.5 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
              <div class="text-lg mb-1">🔥</div>
              <div class="text-xs font-bold text-slate-900 dark:text-white">Rachas Semanales</div>
              <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Cumplí tu meta semanal, usá Escudos de Congelamiento o superá el Rescate de 48h.</p>
            </div>
            <div class="p-3.5 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
              <div class="text-lg mb-1">🏆</div>
              <div class="text-xs font-bold text-slate-900 dark:text-white">Copa entre Cursos</div>
              <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Ranking justo por promedio de XP semanal entre comisiones.</p>
            </div>
            <div class="p-3.5 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
              <div class="text-lg mb-1">📲</div>
              <div class="text-xs font-bold text-slate-900 dark:text-white">App Instalable (PWA)</div>
              <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Instalala en Android, iOS o PC y practicá incluso sin internet.</p>
            </div>
          </div>

          ${isDemo ? `
            <div class="p-4 rounded-2xl bg-slate-100/90 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-3">
              <div class="flex items-center justify-between">
                <span class="text-xs font-mono font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Acceso rápido para probar (Modo Demo)
                </span>
                <span class="text-[11px] text-slate-500 font-mono">1 clic</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onclick="AuthUI.loginDemoRapido('alumno@qbik.com.ar', 'alumno123')"
                  class="text-left p-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-500 transition-colors group"
                >
                  <div class="flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400">
                    <span>👨‍🎓 Entrar como Alumno</span>
                    <span>→</span>
                  </div>
                  <div class="text-[11px] font-mono text-slate-500 mt-1">alumno@qbik.com.ar</div>
                  <div class="text-[11px] text-slate-500 mt-0.5">Racha 3 sem · Elec I + TC3</div>
                </button>

                <button
                  type="button"
                  onclick="AuthUI.loginDemoRapido('admin@qbik.com.ar', 'admin123')"
                  class="text-left p-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-500 transition-colors group"
                >
                  <div class="flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                    <span>⚙️ Entrar como Admin</span>
                    <span>→</span>
                  </div>
                  <div class="text-[11px] font-mono text-slate-500 mt-1">admin@qbik.com.ar</div>
                  <div class="text-[11px] text-slate-500 mt-0.5">Panel Admin + Todas las materias</div>
                </button>
              </div>
              <p class="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                Códigos de curso disponibles al registrarse: <strong>TC3-26</strong>, <strong>E1-TN26</strong>, <strong>EA1-TM26</strong>
              </p>
            </div>
          ` : ''}
        </div>

        <!-- Columna derecha: Card Login / Registro -->
        <div class="lg:col-span-5">
          <div class="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xl">
            <div class="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 mb-5 text-xs font-mono">
              <button
                type="button"
                onclick="AuthUI.cambiarTabAuth('login')"
                class="py-2 rounded-lg font-semibold transition-colors ${
                  this.authTab === 'login'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }"
              >
                Iniciar Sesión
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
                Crear Cuenta
              </button>
            </div>

            ${notice ? `
              <div class="mb-4 p-3 rounded-xl text-xs font-mono border ${
                notice.tone === 'emerald'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-300'
              }">
                ${esc(notice.text)}
              </div>
            ` : ''}

            <div id="auth-error-box" class="hidden mb-4 p-3 rounded-xl text-xs font-mono bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300"></div>

            ${this.authTab === 'login' ? `
              <form onsubmit="AuthUI.handleLoginSubmit(event)" class="space-y-4">
                <div>
                  <label class="block text-xs font-mono text-slate-600 dark:text-slate-400 mb-1.5">Correo electrónico</label>
                  <input
                    type="email"
                    id="auth-login-email"
                    required
                    autocomplete="email"
                    placeholder="nombre@ejemplo.com"
                    class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-blue-500 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label class="block text-xs font-mono text-slate-600 dark:text-slate-400 mb-1.5">Contraseña</label>
                  <input
                    type="password"
                    id="auth-login-password"
                    required
                    autocomplete="current-password"
                    placeholder="••••••••"
                    class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-blue-500 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  id="btn-auth-submit"
                  class="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm transition-colors shadow-sm"
                >
                  Ingresar a la Plataforma
                </button>
              </form>
            ` : `
              <form onsubmit="AuthUI.handleRegisterSubmit(event)" class="space-y-3.5">
                <div>
                  <label class="block text-xs font-mono text-slate-600 dark:text-slate-400 mb-1">Nombre y Apellido</label>
                  <input
                    type="text"
                    id="auth-reg-name"
                    required
                    autocomplete="name"
                    placeholder="Ej: Ana García"
                    class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-blue-500 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label class="block text-xs font-mono text-slate-600 dark:text-slate-400 mb-1">Correo electrónico</label>
                  <input
                    type="email"
                    id="auth-reg-email"
                    required
                    autocomplete="email"
                    placeholder="ana.garcia@ejemplo.com"
                    class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-blue-500 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label class="block text-xs font-mono text-slate-600 dark:text-slate-400 mb-1">Contraseña (mín. 6 caracteres)</label>
                  <input
                    type="password"
                    id="auth-reg-password"
                    required
                    minlength="6"
                    autocomplete="new-password"
                    placeholder="••••••••"
                    class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-blue-500 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label class="block text-xs font-mono text-slate-600 dark:text-slate-400 mb-1">
                    Código de Curso <span class="text-slate-400">(opcional)</span>
                  </label>
                  <input
                    type="text"
                    id="auth-reg-code"
                    placeholder="Ej: TC3-26"
                    class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-blue-500 rounded-xl px-3.5 py-2 text-sm font-mono uppercase text-slate-900 dark:text-white focus:outline-none"
                  />
                  <p class="text-[11px] text-slate-500 mt-1">
                    Si no tenés código todavía, un administrador podrá asignarte tu curso y materias luego del registro.
                  </p>
                </div>
                <button
                  type="submit"
                  id="btn-auth-submit"
                  class="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-colors shadow-sm"
                >
                  Crear mi Cuenta
                </button>
              </form>
            `}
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
        btn.innerText = 'Ingresar a la Plataforma';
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
        btn.innerText = 'Crear mi Cuenta';
      }
    }
  },

  async logout() {
    await window.DataService.signOut();
    this.currentUser = null;
    this.currentProfile = null;
    this.currentCourse = null;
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
      this.cerrarModalCodigoCurso();

      if (window.GamificationUI) {
        window.GamificationUI.showToast({
          icon: '🎓',
          title: `Te uniste a ${course.name}`,
          subtitle: 'Se habilitaron automáticamente las materias de este curso.',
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
