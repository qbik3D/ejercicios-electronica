/**
 * PANEL DE ADMINISTRACIÓN Y GESTIÓN DOCENTE - QBIK CÁTEDRA UNLaM v4.1
 * - Rol 'admin': gestión completa de usuarios/roles, asignaturas, comisiones y parámetros globales.
 * - Rol 'teacher': gestión exclusiva de comisiones de sus materias asignadas (enabled_subjects) y alumnos inscriptos.
 */

window.AdminUI = {
  activeTab: 'users', // admin: 'users'|'courses'|'settings' ; teacher: 'courses'|'students'
  _users: [],
  _courses: [],
  _settings: null,
  _studentsByCourse: {},
  _selectedCourseForStudents: null,
  _searchText: '',
  _filterCourse: 'all', // 'all' | 'pending' | <courseId>
  _editingUserId: null,
  _editingCourseId: null,
  _showCourseForm: false,

  _icon(name, cls = 'w-4 h-4') {
    return window.Icons && typeof window.Icons.svg === 'function'
      ? window.Icons.svg(name, cls)
      : '';
  },

  _esAdmin() {
    return !!(window.AuthUI && window.AuthUI.esAdmin());
  },

  _esDocente() {
    return !!(window.AuthUI && window.AuthUI.esDocente());
  },

  async abrirPanelAdmin(tab = null) {
    const profile = window.AuthUI && window.AuthUI.currentProfile;
    if (!profile || (profile.role !== 'admin' && profile.role !== 'teacher')) {
      if (window.GamificationUI) {
        window.GamificationUI.showToast({
          iconName: 'lock',
          title: 'Acceso restringido',
          subtitle: 'Solo administradores y docentes habilitados pueden acceder a esta sección.',
          tone: 'rose'
        });
      }
      return;
    }

    const isAdmin = profile.role === 'admin';
    if (tab) {
      this.activeTab = tab;
    } else {
      this.activeTab = isAdmin ? 'users' : 'courses';
    }
    if (!isAdmin && !['courses', 'students'].includes(this.activeTab)) {
      this.activeTab = 'courses';
    }

    if (window.AppState) window.AppState.vistaActual = 'admin';
    window.AuthUI.ocultarTodasLasVistas();
    window.AuthUI.setFocusMode(false);
    window.AuthUI.renderNavigation('admin');

    const vista = document.getElementById('vista-admin');
    if (vista) vista.classList.remove('hidden');

    if (window.location.hash !== '#admin') {
      window.location.hash = 'admin';
    }

    await this.recargarDatosAdmin();
    this.renderPanelAdmin();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  async recargarDatosAdmin() {
    const profile = window.AuthUI && window.AuthUI.currentProfile;
    if (!profile) return;

    if (profile.role === 'admin') {
      const [users, courses, settings] = await Promise.all([
        window.DataService.adminListUsers(),
        window.DataService.adminListCourses(),
        window.DataService.getAppSettings()
      ]);
      this._users = users;
      this._courses = courses;
      this._settings = settings;
    } else if (profile.role === 'teacher') {
      const [courses, settings] = await Promise.all([
        window.DataService.teacherListManagedCourses(profile),
        window.DataService.getAppSettings()
      ]);
      this._users = [];
      this._courses = courses;
      this._settings = settings;
      if (!this._selectedCourseForStudents || !courses.some((c) => c.id === this._selectedCourseForStudents)) {
        this._selectedCourseForStudents = courses[0] ? courses[0].id : null;
      }
      if (this._selectedCourseForStudents) {
        await this.cargarAlumnosDeComision(this._selectedCourseForStudents);
      }
    }
  },

  async cargarAlumnosDeComision(courseId) {
    if (!courseId) return;
    try {
      const list = await window.DataService.teacherListCourseStudents(courseId);
      this._studentsByCourse[courseId] = list || [];
    } catch (e) {
      this._studentsByCourse[courseId] = [];
      if (window.GamificationUI) {
        window.GamificationUI.showToast({
          iconName: 'alert',
          title: 'No se pudieron cargar los alumnos',
          subtitle: e.message || '',
          tone: 'rose'
        });
      }
    }
  },

  async cambiarTab(tab) {
    this.activeTab = tab;
    this._editingUserId = null;
    this._editingCourseId = null;
    this._showCourseForm = false;
    if (tab === 'students' && this._selectedCourseForStudents) {
      await this.cargarAlumnosDeComision(this._selectedCourseForStudents);
    }
    this.renderPanelAdmin();
  },

  async verAlumnosDeComision(courseId) {
    this._selectedCourseForStudents = courseId;
    this.activeTab = 'students';
    await this.cargarAlumnosDeComision(courseId);
    this.renderPanelAdmin();
  },

  async seleccionarComisionAlumnos(courseId) {
    this._selectedCourseForStudents = courseId;
    await this.cargarAlumnosDeComision(courseId);
    this.renderPanelAdmin();
  },

  setFiltroTexto(text) {
    this._searchText = (text || '').trim().toLowerCase();
    this.renderPanelAdmin();
  },

  setFiltroCurso(val) {
    this._filterCourse = val;
    this.renderPanelAdmin();
  },

  abrirModalUsuario(userId) {
    this._editingUserId = userId;
    this.renderPanelAdmin();
  },

  cerrarModalUsuario() {
    this._editingUserId = null;
    this.renderPanelAdmin();
  },

  abrirFormCurso(courseId = null) {
    this._editingCourseId = courseId;
    this._showCourseForm = true;
    this.renderPanelAdmin();
  },

  cerrarFormCurso() {
    this._editingCourseId = null;
    this._showCourseForm = false;
    this.renderPanelAdmin();
  },

  copiarCodigo(code) {
    if (!code) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    if (window.GamificationUI) {
      window.GamificationUI.showToast({
        iconName: 'copy',
        title: `Código ${code} copiado`,
        subtitle: 'Compartilo con los estudiantes de la comisión.',
        tone: 'blue'
      });
    }
  },

  renderPanelAdmin() {
    const container = document.getElementById('vista-admin');
    const profile = window.AuthUI && window.AuthUI.currentProfile;
    if (!container || !profile) return;

    const esc = window.escapeHtml;
    const isAdmin = profile.role === 'admin';
    const pendingCount = isAdmin
      ? this._users.filter((u) => u.role === 'student' && (!u.approved || !(u.enabled_subjects || []).length)).length
      : 0;

    const tabs = isAdmin
      ? [
          { id: 'users', label: `Usuarios y roles (${this._users.length})`, icon: 'users' },
          { id: 'courses', label: `Comisiones (${this._courses.length})`, icon: 'graduationCap' },
          { id: 'settings', label: 'Parámetros globales', icon: 'sliders' }
        ]
      : [
          { id: 'courses', label: `Mis comisiones (${this._courses.length})`, icon: 'graduationCap' },
          { id: 'students', label: 'Mis alumnos', icon: 'users' }
        ];

    const materiasCfg = typeof MATERIAS_CONFIG !== 'undefined' ? MATERIAS_CONFIG : (window.MATERIAS_CONFIG || {});
    const assignedSubjectNames = (profile.enabled_subjects || [])
      .map((sid) => (materiasCfg[sid] ? materiasCfg[sid].nombre : sid));

    let tabHtml = '';
    if (isAdmin && this.activeTab === 'users') {
      tabHtml = this._renderUsersTab(esc);
    } else if (this.activeTab === 'courses') {
      tabHtml = this._renderCoursesTab(profile, isAdmin, esc);
    } else if (this.activeTab === 'students') {
      tabHtml = this._renderStudentsTab(profile, isAdmin, esc);
    } else if (isAdmin && this.activeTab === 'settings') {
      tabHtml = this._renderSettingsTab(esc);
    }

    container.innerHTML = `
      <div class="space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 class="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              ${isAdmin ? 'Panel de administración de cátedra' : 'Gestión docente de comisiones'}
            </h1>
            <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
              ${
                isAdmin
                  ? 'Asigná roles (alumno, docente, admin), habilitá materias, creá comisiones y configurá reglas semanales.'
                  : `Administrá comisiones, códigos de invitación, orden teórico-práctico y nómina de alumnos${assignedSubjectNames.length ? ` en: ${esc(assignedSubjectNames.join(', '))}.` : '.'}`
              }
            </p>
          </div>
          ${pendingCount > 0 ? `
            <span class="px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-xs font-medium text-amber-700 dark:text-amber-300 self-start sm:self-auto">
              ${pendingCount} usuario(s) pendiente(s) de asignación
            </span>
          ` : ''}
        </div>

        <div class="flex overflow-x-auto no-scrollbar gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-3 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
          ${tabs.map((t) => {
            const active = this.activeTab === t.id;
            return `
              <button
                type="button"
                onclick="AdminUI.cambiarTab('${t.id}')"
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

        ${tabHtml}
        ${isAdmin && this._editingUserId ? this._renderModalUsuario(esc) : ''}
      </div>
    `;
  },

  _renderUsersTab(esc) {
    const courseMap = {};
    this._courses.forEach((c) => {
      courseMap[c.id] = c;
    });

    const filtered = this._users.filter((u) => {
      if (this._filterCourse === 'pending') {
        const isPending = !u.approved || !(u.enabled_subjects || []).length;
        if (!isPending) return false;
      } else if (this._filterCourse !== 'all') {
        if (u.course_id !== this._filterCourse) return false;
      }

      if (this._searchText) {
        const hay = `${u.full_name || ''} ${u.email || ''} ${u.role || ''}`.toLowerCase();
        if (!hay.includes(this._searchText)) return false;
      }
      return true;
    });

    const rolePill = (role) => {
      if (role === 'admin') {
        return '<span class="px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-500/10 border border-indigo-500/25 text-indigo-700 dark:text-indigo-300">Admin</span>';
      }
      if (role === 'teacher') {
        return '<span class="px-2 py-0.5 rounded-full text-[11px] font-medium bg-sky-500/10 border border-sky-500/25 text-sky-700 dark:text-sky-300">Docente</span>';
      }
      return '<span class="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">Alumno</span>';
    };

    return `
      <div class="space-y-4">
        <div class="flex flex-col sm:flex-row gap-3">
          <div class="relative flex-1">
            <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">${this._icon('search', 'w-4 h-4')}</span>
            <input
              type="text"
              value="${esc(this._searchText)}"
              oninput="AdminUI.setFiltroTexto(this.value)"
              placeholder="Buscar por nombre, correo o rol..."
              class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl pl-9 pr-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <select
            onchange="AdminUI.setFiltroCurso(this.value)"
            class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-800 dark:text-slate-200 focus:outline-none"
          >
            <option value="all" ${this._filterCourse === 'all' ? 'selected' : ''}>Todos los usuarios (${this._users.length})</option>
            <option value="pending" ${this._filterCourse === 'pending' ? 'selected' : ''}>Pendientes de aprobación / materias</option>
            ${this._courses.map((c) => `
              <option value="${esc(c.id)}" ${this._filterCourse === c.id ? 'selected' : ''}>${esc(c.name)} (${esc(c.code)})</option>
            `).join('')}
          </select>
        </div>

        <!-- Tarjetas móviles (< md) -->
        <div class="md:hidden space-y-3">
          ${filtered.length ? filtered.map((u) => {
            const c = u.course_id ? courseMap[u.course_id] : null;
            const materiasCount = (u.enabled_subjects || []).length;
            const isPending = !u.approved && u.role === 'student';
            return `
              <div class="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <div class="font-semibold text-sm text-slate-900 dark:text-white flex flex-wrap items-center gap-1.5">
                      <span class="truncate">${esc(u.full_name || 'Sin nombre')}</span>
                      ${isPending ? '<span class="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px]">Pendiente</span>' : ''}
                    </div>
                    <div class="text-[11px] font-mono text-slate-500 truncate">${esc(u.email)}</div>
                  </div>
                  <div class="shrink-0">${rolePill(u.role)}</div>
                </div>

                <div class="text-xs text-slate-600 dark:text-slate-400 space-y-1.5">
                  <div>
                    <span class="text-slate-400">Comisión:</span>
                    ${c ? `${esc(c.name)} <span class="font-mono text-slate-400">(${esc(c.code)})</span>` : '<span>Sin comisión base</span>'}
                  </div>
                  <div class="flex flex-wrap items-center gap-1">
                    <span class="text-slate-400 mr-1">Materias:</span>
                    ${u.role === 'admin'
                      ? '<span class="text-indigo-600 dark:text-indigo-400 font-medium">Todas (Admin)</span>'
                      : (materiasCount > 0
                          ? (u.enabled_subjects || []).map((sid) => {
                              const cfg = typeof MATERIAS_CONFIG !== 'undefined' ? MATERIAS_CONFIG : (window.MATERIAS_CONFIG || {});
                              const m = cfg[sid];
                              return `<span class="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono text-slate-700 dark:text-slate-300">${esc(m ? m.codigo : sid)}</span>`;
                            }).join('')
                          : '<span class="text-amber-600 dark:text-amber-400">Ninguna</span>'
                        )
                    }
                  </div>
                  <div class="font-mono text-[11px] text-slate-500">
                    Constancia: ${u.streak_current || 0}s · ${u.xp_total || 0} XP
                  </div>
                </div>

                <div class="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  ${isPending ? `
                    <button
                      type="button"
                      onclick="AdminUI.aprobarRapidoUsuario('${u.id}')"
                      class="flex-1 q-btn q-btn-success py-1.5 px-3 text-xs justify-center"
                    >
                      Aprobar
                    </button>
                  ` : ''}
                  <button
                    type="button"
                    onclick="AdminUI.abrirModalUsuario('${u.id}')"
                    class="flex-1 q-btn q-btn-secondary py-1.5 px-3 text-xs justify-center"
                  >
                    Editar rol y materias
                  </button>
                </div>
              </div>
            `;
          }).join('') : `
            <div class="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
              No se encontraron usuarios con ese criterio.
            </div>
          `}
        </div>

        <!-- Tabla escritorio (>= md) -->
        <div class="hidden md:block overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900">
          <table class="w-full text-left text-xs">
            <thead class="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th class="px-4 py-3 font-medium">Usuario</th>
                <th class="px-4 py-3 font-medium">Rol</th>
                <th class="px-4 py-3 font-medium">Comisión base</th>
                <th class="px-4 py-3 font-medium">Materias asignadas</th>
                <th class="px-4 py-3 font-medium text-right">Constancia</th>
                <th class="px-4 py-3 font-medium text-right">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              ${filtered.length ? filtered.map((u) => {
                const c = u.course_id ? courseMap[u.course_id] : null;
                const materiasCount = (u.enabled_subjects || []).length;
                const isPending = !u.approved && u.role === 'student';
                return `
                  <tr class="hover:bg-slate-50/70 dark:hover:bg-slate-950/50">
                    <td class="px-4 py-3">
                      <div class="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span>${esc(u.full_name || 'Sin nombre')}</span>
                        ${isPending ? '<span class="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px]">Pendiente</span>' : ''}
                      </div>
                      <div class="text-[11px] font-mono text-slate-500">${esc(u.email)}</div>
                    </td>
                    <td class="px-4 py-3">${rolePill(u.role)}</td>
                    <td class="px-4 py-3 text-slate-700 dark:text-slate-300">
                      ${c ? `${esc(c.name)} <span class="font-mono text-slate-400">(${esc(c.code)})</span>` : '<span class="text-slate-400">Sin comisión base</span>'}
                    </td>
                    <td class="px-4 py-3">
                      ${u.role === 'admin'
                        ? '<span class="text-indigo-600 dark:text-indigo-400 font-medium">Todas (Admin)</span>'
                        : (materiasCount > 0
                            ? `<div class="flex flex-wrap gap-1">${(u.enabled_subjects || []).map((sid) => {
                                const cfg = typeof MATERIAS_CONFIG !== 'undefined' ? MATERIAS_CONFIG : (window.MATERIAS_CONFIG || {});
                                const m = cfg[sid];
                                return `<span class="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono text-slate-700 dark:text-slate-300">${esc(m ? m.codigo : sid)}</span>`;
                              }).join('')}</div>`
                            : '<span class="text-amber-600 dark:text-amber-400">Ninguna</span>'
                          )
                      }
                    </td>
                    <td class="px-4 py-3 text-right font-mono text-slate-700 dark:text-slate-300">
                      ${u.streak_current || 0}s · ${u.xp_total || 0} XP
                    </td>
                    <td class="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                      ${isPending ? `
                        <button
                          type="button"
                          onclick="AdminUI.aprobarRapidoUsuario('${u.id}')"
                          class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium"
                        >
                          Aprobar
                        </button>
                      ` : ''}
                      <button
                        type="button"
                        onclick="AdminUI.abrirModalUsuario('${u.id}')"
                        class="q-btn q-btn-secondary py-1 px-2.5 text-[11px]"
                      >
                        Editar rol y materias
                      </button>
                    </td>
                  </tr>
                `;
              }).join('') : `
                <tr>
                  <td colspan="6" class="px-4 py-8 text-center text-slate-500">
                    No se encontraron usuarios con ese criterio.
                  </td>
                </tr>
              `}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  _renderModalUsuario(esc) {
    const user = this._users.find((u) => u.id === this._editingUserId);
    if (!user) return '';

    const materiasCfg = typeof MATERIAS_CONFIG !== 'undefined' ? MATERIAS_CONFIG : (window.MATERIAS_CONFIG || null);
    const todasMaterias = materiasCfg ? Object.values(materiasCfg) : [];
    const currentSet = new Set(user.enabled_subjects || []);

    return `
      <div class="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
        <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 shadow-2xl space-y-4">
          <div class="flex items-start justify-between gap-3">
            <div>
              <h3 class="text-base font-bold text-slate-900 dark:text-white">${esc(user.full_name || user.email)}</h3>
              <p class="text-xs font-mono text-slate-500">${esc(user.email)}</p>
            </div>
            <button type="button" onclick="AdminUI.cerrarModalUsuario()" class="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1">
              ${this._icon('close', 'w-5 h-5')}
            </button>
          </div>

          <form onsubmit="AdminUI.guardarEdicionUsuario(event, '${user.id}')" class="space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Rol institucional</label>
                <select
                  id="admin-user-role"
                  class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white"
                >
                  <option value="student" ${user.role === 'student' ? 'selected' : ''}>Alumno</option>
                  <option value="teacher" ${user.role === 'teacher' ? 'selected' : ''}>Docente (gestiona comisiones)</option>
                  <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Administrador</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Comisión principal</label>
                <select
                  id="admin-user-course"
                  class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white"
                >
                  <option value="">Sin comisión fija</option>
                  ${this._courses.map((c) => `
                    <option value="${esc(c.id)}" ${user.course_id === c.id ? 'selected' : ''}>${esc(c.name)} (${esc(c.code)})</option>
                  `).join('')}
                </select>
              </div>
            </div>

            <div>
              <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Materias habilitadas (para docentes define qué cátedras administra)
              </label>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${todasMaterias.map((m) => `
                  <label class="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      name="admin-user-subjects"
                      value="${esc(m.id)}"
                      ${currentSet.has(m.id) ? 'checked' : ''}
                      class="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span class="font-medium text-slate-800 dark:text-slate-200">${esc(m.nombre)}</span>
                  </label>
                `).join('')}
              </div>
            </div>

            <div class="pt-1">
              <label class="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  id="admin-user-approved"
                  ${user.approved !== false ? 'checked' : ''}
                  class="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span class="font-medium text-slate-800 dark:text-slate-200">Cuenta aprobada</span>
              </label>
            </div>

            <div class="flex justify-end gap-2 pt-2">
              <button type="button" onclick="AdminUI.cerrarModalUsuario()" class="q-btn q-btn-secondary text-xs">
                Cancelar
              </button>
              <button type="submit" class="q-btn q-btn-primary text-xs">
                Guardar cambios
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  async aprobarRapidoUsuario(userId) {
    try {
      const user = this._users.find((u) => u.id === userId);
      const firstSubj = user && Array.isArray(user.enabled_subjects) && user.enabled_subjects.length
        ? user.enabled_subjects
        : ['electronica-1'];
      await window.DataService.adminUpdateUser(userId, {
        approved: true,
        enabled_subjects: firstSubj
      });
      await this.recargarDatosAdmin();
      this.renderPanelAdmin();
      if (window.GamificationUI) {
        window.GamificationUI.showToast({
          iconName: 'check',
          title: 'Usuario aprobado',
          subtitle: 'Ya puede acceder a la plataforma.',
          tone: 'emerald'
        });
      }
    } catch (e) {
      if (window.GamificationUI) {
        window.GamificationUI.showToast({ iconName: 'alert', title: 'Error', subtitle: e.message, tone: 'rose' });
      }
    }
  },

  async guardarEdicionUsuario(event, userId) {
    event.preventDefault();
    const role = document.getElementById('admin-user-role')?.value || 'student';
    const courseVal = document.getElementById('admin-user-course')?.value || '';
    const approved = !!document.getElementById('admin-user-approved')?.checked;
    const checkboxes = document.querySelectorAll('input[name="admin-user-subjects"]:checked');
    const enabled_subjects = Array.from(checkboxes).map((cb) => cb.value);

    try {
      await window.DataService.adminUpdateUser(userId, {
        role,
        course_id: courseVal || null,
        approved,
        enabled_subjects
      });
      this._editingUserId = null;
      await this.recargarDatosAdmin();
      this.renderPanelAdmin();
      if (window.GamificationUI) {
        window.GamificationUI.showToast({
          iconName: 'check',
          title: 'Perfil actualizado',
          subtitle: 'Los permisos y materias se guardaron correctamente.',
          tone: 'emerald'
        });
      }
    } catch (e) {
      if (window.GamificationUI) {
        window.GamificationUI.showToast({ iconName: 'alert', title: 'Error al guardar', subtitle: e.message, tone: 'rose' });
      }
    }
  },

  _renderCoursesTab(profile, isAdmin, esc) {
    const materiasCfg = typeof MATERIAS_CONFIG !== 'undefined' ? MATERIAS_CONFIG : (window.MATERIAS_CONFIG || {});
    const allowedSubjects = isAdmin
      ? Object.values(materiasCfg)
      : (profile.enabled_subjects || [])
          .map((sid) => materiasCfg[sid])
          .filter(Boolean);

    const teachers = isAdmin
      ? this._users.filter((u) => u.role === 'teacher' || u.role === 'admin')
      : [profile];

    const editingCourse = this._editingCourseId
      ? this._courses.find((c) => c.id === this._editingCourseId)
      : null;

    if (!isAdmin && allowedSubjects.length === 0) {
      return `
        <div class="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2">
          <div class="text-sm font-semibold text-slate-900 dark:text-white">Sin materias asignadas aún</div>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Un administrador debe asignarte tus asignaturas para que puedas crear y gestionar tus comisiones.
          </p>
        </div>
      `;
    }

    return `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-sm font-semibold text-slate-900 dark:text-white">
              ${isAdmin ? 'Todas las comisiones activas' : 'Comisiones de tus asignaturas'}
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Cada comisión tiene su código de inscripción y regla de avance secuencial (Teoría previa → Práctica).
            </p>
          </div>
          <button
            type="button"
            onclick="AdminUI.abrirFormCurso(null)"
            class="q-btn q-btn-primary text-xs"
          >
            ${this._icon('plus', 'w-3.5 h-3.5')}
            <span>Nueva comisión</span>
          </button>
        </div>

        ${this._showCourseForm ? `
          <form onsubmit="AdminUI.guardarComision(event)" class="p-5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-500/35 space-y-4">
            <div class="flex items-center justify-between">
              <h3 class="text-sm font-bold text-slate-900 dark:text-white">
                ${editingCourse ? `Editar comisión: ${esc(editingCourse.name)}` : 'Crear nueva comisión'}
              </h3>
              <button type="button" onclick="AdminUI.cerrarFormCurso()" class="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white">
                Cancelar
              </button>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Materia</label>
                <select
                  id="course-form-subject"
                  required
                  class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white"
                >
                  ${allowedSubjects.map((m) => `
                    <option value="${esc(m.id)}" ${editingCourse && (editingCourse.subject_id || (editingCourse.default_subjects || [])[0]) === m.id ? 'selected' : ''}>
                      ${esc(m.nombre)} (${esc(m.codigo)})
                    </option>
                  `).join('')}
                </select>
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Nombre de la comisión</label>
                <input
                  type="text"
                  id="course-form-name"
                  required
                  value="${editingCourse ? esc(editingCourse.name) : ''}"
                  placeholder="Ej: Electrónica I - Turno Noche"
                  class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Código de invitación</label>
                <input
                  type="text"
                  id="course-form-code"
                  required
                  value="${editingCourse ? esc(editingCourse.code) : ''}"
                  placeholder="Ej: E1-TN26"
                  class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm font-mono uppercase text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Meta semanal (pasos)</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  id="course-form-goal"
                  value="${editingCourse ? editingCourse.weekly_goal_steps || 10 : 10}"
                  class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
              ${isAdmin ? `
                <div>
                  <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Docente a cargo</label>
                  <select
                    id="course-form-teacher"
                    class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="">Sin asignar</option>
                    ${teachers.map((t) => `
                      <option value="${esc(t.id)}" ${editingCourse && editingCourse.teacher_id === t.id ? 'selected' : ''}>
                        ${esc(t.full_name || t.email)} (${t.role === 'admin' ? 'Admin' : 'Docente'})
                      </option>
                    `).join('')}
                  </select>
                </div>
              ` : ''}
              <div>
                <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Descripción (opcional)</label>
                <input
                  type="text"
                  id="course-form-desc"
                  value="${editingCourse ? esc(editingCourse.description || '') : ''}"
                  placeholder="Ej: Cuatrimestre 2C 2026"
                  class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div class="flex flex-wrap items-center gap-4">
                <label class="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    id="course-form-strict"
                    ${!editingCourse || editingCourse.strict_order !== false ? 'checked' : ''}
                    class="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Orden secuencial obligatorio (Teoría previa → Práctica)</span>
                </label>
                <label class="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    id="course-form-active"
                    ${!editingCourse || editingCourse.active !== false ? 'checked' : ''}
                    class="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Comisión activa</span>
                </label>
              </div>
              <button type="submit" class="q-btn q-btn-primary text-xs">
                ${editingCourse ? 'Guardar comisión' : 'Crear comisión'}
              </button>
            </div>
          </form>
        ` : ''}

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${this._courses.length ? this._courses.map((c) => {
            const subjId = c.subject_id || (c.default_subjects || [])[0];
            const cfgMap = typeof MATERIAS_CONFIG !== 'undefined' ? MATERIAS_CONFIG : (window.MATERIAS_CONFIG || {});
            const subj = subjId ? cfgMap[subjId] : null;
            const strict = c.strict_order !== false;
            return `
              <div class="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2 text-xs">
                      ${subj ? `<span class="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-medium text-slate-700 dark:text-slate-300">${esc(subj.nombre)}</span>` : ''}
                      <span class="px-2 py-0.5 rounded font-mono text-[11px] ${
                        c.active !== false
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                      }">
                        ${c.active !== false ? 'Activa' : 'Pausada'}
                      </span>
                    </div>
                    <h3 class="text-base font-bold text-slate-900 dark:text-white mt-1.5 truncate">${esc(c.name)}</h3>
                    ${c.description ? `<p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">${esc(c.description)}</p>` : ''}
                  </div>
                  <button
                    type="button"
                    onclick="AdminUI.copiarCodigo('${esc(c.code)}')"
                    title="Copiar código de invitación"
                    class="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 hover:border-emerald-500 transition-colors shrink-0"
                  >
                    <span>${esc(c.code)}</span>
                    ${this._icon('copy', 'w-3.5 h-3.5')}
                  </button>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <span class="text-slate-600 dark:text-slate-400">
                    Meta semanal: <strong class="font-mono text-slate-900 dark:text-white">${c.weekly_goal_steps || 10}</strong> pasos
                  </span>
                  <button
                    type="button"
                    onclick="AdminUI.toggleOrdenSecuencial('${c.id}', ${strict ? 'false' : 'true'})"
                    class="px-2.5 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                      strict
                        ? 'bg-sky-500/10 border-sky-500/30 text-sky-700 dark:text-sky-300'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }"
                  >
                    ${this._icon(strict ? 'lock' : 'check', 'w-3 h-3')}
                    <span>${strict ? 'Orden secuencial activo' : 'Navegación libre'}</span>
                  </button>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onclick="AdminUI.verAlumnosDeComision('${c.id}')"
                    class="q-btn q-btn-secondary py-1.5 px-3 text-xs"
                  >
                    ${this._icon('users', 'w-3.5 h-3.5')}
                    <span>Ver alumnos</span>
                  </button>
                  <div class="flex items-center gap-1.5">
                    <button
                      type="button"
                      onclick="AdminUI.abrirFormCurso('${c.id}')"
                      class="q-btn q-btn-secondary py-1.5 px-3 text-xs"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onclick="AdminUI.eliminarComision('${c.id}', '${esc(c.name)}')"
                      class="q-btn q-btn-danger py-1.5 px-2.5 text-xs"
                      title="Eliminar comisión"
                    >
                      ${this._icon('trash', 'w-3.5 h-3.5')}
                    </button>
                  </div>
                </div>
              </div>
            `;
          }).join('') : `
            <div class="md:col-span-2 p-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
              Todavía no hay comisiones creadas para tus materias. Creá una con el botón "Nueva comisión".
            </div>
          `}
        </div>
      </div>
    `;
  },

  async guardarComision(event) {
    event.preventDefault();
    const profile = window.AuthUI && window.AuthUI.currentProfile;
    if (!profile) return;

    const subject_id = document.getElementById('course-form-subject')?.value || null;
    const name = document.getElementById('course-form-name')?.value || '';
    const code = document.getElementById('course-form-code')?.value || '';
    const weekly_goal_steps = parseInt(document.getElementById('course-form-goal')?.value || '10', 10);
    const description = document.getElementById('course-form-desc')?.value || '';
    const strict_order = !!document.getElementById('course-form-strict')?.checked;
    const active = !!document.getElementById('course-form-active')?.checked;
    const teacherEl = document.getElementById('course-form-teacher');
    const teacher_id = teacherEl ? (teacherEl.value || null) : undefined;

    const payload = {
      name,
      code,
      description,
      subject_id,
      default_subjects: subject_id ? [subject_id] : [],
      weekly_goal_steps,
      strict_order,
      active
    };
    if (teacher_id !== undefined) payload.teacher_id = teacher_id;

    try {
      if (this._editingCourseId) {
        if (profile.role === 'admin') {
          await window.DataService.adminUpdateCourse(this._editingCourseId, payload);
        } else {
          await window.DataService.teacherUpdateCourse(profile, this._editingCourseId, payload);
        }
      } else {
        if (profile.role === 'admin') {
          await window.DataService.adminCreateCourse(payload);
        } else {
          await window.DataService.teacherCreateCourse(profile, payload);
        }
      }
      this._editingCourseId = null;
      this._showCourseForm = false;
      await this.recargarDatosAdmin();
      this.renderPanelAdmin();
      if (window.GamificationUI) {
        window.GamificationUI.showToast({
          iconName: 'check',
          title: 'Comisión guardada',
          subtitle: 'La configuración de la comisión ya está activa.',
          tone: 'emerald'
        });
      }
    } catch (e) {
      if (window.GamificationUI) {
        window.GamificationUI.showToast({ iconName: 'alert', title: 'Error', subtitle: e.message, tone: 'rose' });
      }
    }
  },

  async toggleOrdenSecuencial(courseId, nextStrict) {
    const profile = window.AuthUI && window.AuthUI.currentProfile;
    if (!profile) return;
    try {
      if (profile.role === 'admin') {
        await window.DataService.adminUpdateCourse(courseId, { strict_order: !!nextStrict });
      } else {
        await window.DataService.teacherUpdateCourse(profile, courseId, { strict_order: !!nextStrict });
      }
      await this.recargarDatosAdmin();
      this.renderPanelAdmin();
    } catch (e) {
      if (window.GamificationUI) {
        window.GamificationUI.showToast({ iconName: 'alert', title: 'Error', subtitle: e.message, tone: 'rose' });
      }
    }
  },

  async eliminarComision(courseId, courseName) {
    const profile = window.AuthUI && window.AuthUI.currentProfile;
    if (!profile) return;
    if (!confirm(`¿Seguro que deseás eliminar la comisión "${courseName}"?`)) return;

    try {
      if (profile.role === 'admin') {
        await window.DataService.adminDeleteCourse(courseId);
      } else {
        await window.DataService.teacherDeleteCourse(profile, courseId);
      }
      await this.recargarDatosAdmin();
      this.renderPanelAdmin();
      if (window.GamificationUI) {
        window.GamificationUI.showToast({
          iconName: 'trash',
          title: 'Comisión eliminada',
          tone: 'blue'
        });
      }
    } catch (e) {
      if (window.GamificationUI) {
        window.GamificationUI.showToast({ iconName: 'alert', title: 'Error', subtitle: e.message, tone: 'rose' });
      }
    }
  },

  _renderStudentsTab(profile, isAdmin, esc) {
    if (!this._courses.length) {
      return `
        <div class="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
          Creá o seleccioná al menos una comisión en "Mis comisiones" para gestionar estudiantes.
        </div>
      `;
    }

    const activeCourseId = this._selectedCourseForStudents || this._courses[0].id;
    const activeCourse = this._courses.find((c) => c.id === activeCourseId) || this._courses[0];
    const students = this._studentsByCourse[activeCourse.id] || [];

    return `
      <div class="space-y-4">
        <div class="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div class="flex-1 min-w-[220px]">
            <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Comisión seleccionada</label>
            <select
              onchange="AdminUI.seleccionarComisionAlumnos(this.value)"
              class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              ${this._courses.map((c) => `
                <option value="${esc(c.id)}" ${c.id === activeCourse.id ? 'selected' : ''}>${esc(c.name)} (${esc(c.code)})</option>
              `).join('')}
            </select>
          </div>

          <form onsubmit="AdminUI.inscribirAlumnoPorEmail(event, '${activeCourse.id}')" class="flex-1 flex flex-col sm:flex-row gap-2">
            <div class="flex-1">
              <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Inscribir alumno por correo</label>
              <input
                type="email"
                id="teacher-enroll-email"
                required
                placeholder="alumno@unlam.edu.ar"
                class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <button type="submit" class="q-btn q-btn-primary text-xs sm:self-end py-2">
              ${this._icon('plus', 'w-3.5 h-3.5')}
              <span>Inscribir</span>
            </button>
          </form>
        </div>

        <!-- Tarjetas móviles (< sm) -->
        <div class="sm:hidden space-y-3">
          ${students.length ? students.map((s) => `
            <div class="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <div class="font-semibold text-sm text-slate-900 dark:text-white truncate">${esc(s.full_name || 'Sin nombre')}</div>
                <div class="text-[11px] font-mono text-slate-500 truncate">${esc(s.email)}</div>
                <div class="text-[11px] font-mono text-slate-600 dark:text-slate-400 mt-1">
                  ${s.xp_total || 0} XP · ${s.streak_current || 0} sem
                </div>
              </div>
              <button
                type="button"
                onclick="AdminUI.quitarAlumnoDeComision('${activeCourse.id}', '${s.user_id}', '${esc(s.full_name || s.email)}')"
                class="q-btn q-btn-danger py-1.5 px-3 text-xs shrink-0"
              >
                Quitar
              </button>
            </div>
          `).join('') : `
            <div class="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
              Todavía no hay estudiantes inscriptos en ${esc(activeCourse.name)}. Compartí el código <code class="font-mono font-semibold">${esc(activeCourse.code)}</code> o inscribilos por correo.
            </div>
          `}
        </div>

        <!-- Tabla escritorio (>= sm) -->
        <div class="hidden sm:block overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900">
          <table class="w-full text-left text-xs">
            <thead class="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th class="px-4 py-3 font-medium">Estudiante</th>
                <th class="px-4 py-3 font-medium text-right">XP total</th>
                <th class="px-4 py-3 font-medium text-right">Racha semanal</th>
                <th class="px-4 py-3 font-medium text-right">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              ${students.length ? students.map((s) => `
                <tr>
                  <td class="px-4 py-3">
                    <div class="font-semibold text-slate-900 dark:text-white">${esc(s.full_name || 'Sin nombre')}</div>
                    <div class="text-[11px] font-mono text-slate-500">${esc(s.email)}</div>
                  </td>
                  <td class="px-4 py-3 text-right font-mono text-slate-700 dark:text-slate-300">${s.xp_total || 0} XP</td>
                  <td class="px-4 py-3 text-right font-mono">${s.streak_current || 0} sem</td>
                  <td class="px-4 py-3 text-right">
                    <button
                      type="button"
                      onclick="AdminUI.quitarAlumnoDeComision('${activeCourse.id}', '${s.user_id}', '${esc(s.full_name || s.email)}')"
                      class="q-btn q-btn-danger py-1 px-2.5 text-[11px]"
                    >
                      Quitar
                    </button>
                  </td>
                </tr>
              `).join('') : `
                <tr>
                  <td colspan="4" class="px-4 py-8 text-center text-slate-500">
                    Todavía no hay estudiantes inscriptos en ${esc(activeCourse.name)}. Compartí el código <code class="font-mono font-semibold">${esc(activeCourse.code)}</code> o inscribilos por correo.
                  </td>
                </tr>
              `}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  async inscribirAlumnoPorEmail(event, courseId) {
    event.preventDefault();
    const input = document.getElementById('teacher-enroll-email');
    if (!input) return;
    try {
      await window.DataService.teacherEnrollStudentByEmail(courseId, input.value);
      input.value = '';
      await this.cargarAlumnosDeComision(courseId);
      this.renderPanelAdmin();
      if (window.GamificationUI) {
        window.GamificationUI.showToast({
          iconName: 'check',
          title: 'Estudiante inscripto',
          subtitle: 'Ya tiene acceso a las unidades de esta comisión.',
          tone: 'emerald'
        });
      }
    } catch (e) {
      if (window.GamificationUI) {
        window.GamificationUI.showToast({ iconName: 'alert', title: 'No se pudo inscribir', subtitle: e.message, tone: 'rose' });
      }
    }
  },

  async quitarAlumnoDeComision(courseId, userId, nombre) {
    if (!confirm(`¿Quitar a "${nombre}" de esta comisión?`)) return;
    try {
      await window.DataService.teacherRemoveStudentFromCourse(courseId, userId);
      await this.cargarAlumnosDeComision(courseId);
      this.renderPanelAdmin();
      if (window.GamificationUI) {
        window.GamificationUI.showToast({
          iconName: 'check',
          title: 'Estudiante desvinculado de la comisión',
          tone: 'blue'
        });
      }
    } catch (e) {
      if (window.GamificationUI) {
        window.GamificationUI.showToast({ iconName: 'alert', title: 'Error', subtitle: e.message, tone: 'rose' });
      }
    }
  },

  _renderSettingsTab(esc) {
    const s = this._settings || {};
    const challenges = window.GamificationEngine ? Object.values(window.GamificationEngine.WEEKLY_CHALLENGES) : [];
    return `
      <form onsubmit="AdminUI.guardarParametrosGlobales(event)" class="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5 max-w-2xl">
        <div>
          <h3 class="text-sm font-bold text-slate-900 dark:text-white">Parámetros semanales y constancia</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Reglas por defecto que aplican a toda la plataforma cuando una comisión no define un valor propio.
          </p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Meta semanal por defecto (pasos)</label>
            <input type="number" min="1" max="100" id="set-weekly-goal" value="${s.weeklyGoalSteps || 10}" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Desafío semanal activo</label>
            <select id="set-challenge" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white">
              ${challenges.map((c) => `
                <option value="${esc(c.id)}" ${s.activeChallengeId === c.id ? 'selected' : ''}>${esc(c.titulo)}</option>
              `).join('')}
            </select>
          </div>
          <div>
            <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Costo del escudo (Voltios)</label>
            <input type="number" min="10" max="500" id="set-freeze-cost" value="${s.freezeCost || 80}" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Costo prórroga de rescate (Voltios)</label>
            <input type="number" min="10" max="500" id="set-rescue-extend-cost" value="${s.rescueExtendCost || 60}" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Costo impulso x2 XP (Voltios)</label>
            <input type="number" min="10" max="500" id="set-double-xp-cost" value="${s.doubleXpCost || 50}" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Ventana de recuperación (horas)</label>
            <input type="number" min="12" max="96" id="set-rescue-hours" value="${s.rescueWindowHours || 48}" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Pasos perfectos para recuperar racha</label>
            <input type="number" min="1" max="15" id="set-rescue-steps" value="${s.rescueStepsRequired || 3}" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white" />
          </div>
        </div>

        <button type="submit" class="q-btn q-btn-primary text-xs">
          Guardar parámetros globales
        </button>
      </form>
    `;
  },

  async guardarParametrosGlobales(event) {
    event.preventDefault();
    const payload = {
      weeklyGoalSteps: parseInt(document.getElementById('set-weekly-goal')?.value || '10', 10),
      activeChallengeId: document.getElementById('set-challenge')?.value || 'precision-5',
      freezeCost: parseInt(document.getElementById('set-freeze-cost')?.value || '80', 10),
      rescueExtendCost: parseInt(document.getElementById('set-rescue-extend-cost')?.value || '60', 10),
      doubleXpCost: parseInt(document.getElementById('set-double-xp-cost')?.value || '50', 10),
      rescueWindowHours: parseInt(document.getElementById('set-rescue-hours')?.value || '48', 10),
      rescueStepsRequired: parseInt(document.getElementById('set-rescue-steps')?.value || '3', 10)
    };
    try {
      this._settings = await window.DataService.adminUpdateSettings(payload);
      if (window.GamificationEngine) {
        window.GamificationEngine.currentSettings = this._settings;
      }
      if (window.GamificationUI) {
        window.GamificationUI.actualizarHUD();
        window.GamificationUI.showToast({
          iconName: 'check',
          title: 'Parámetros actualizados',
          tone: 'emerald'
        });
      }
    } catch (e) {
      if (window.GamificationUI) {
        window.GamificationUI.showToast({ iconName: 'alert', title: 'Error', subtitle: e.message, tone: 'rose' });
      }
    }
  }
};
