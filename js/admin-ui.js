/**
 * PANEL DE ADMINISTRACIÓN - QBIK CÁTEDRA INTERACTIVA
 * Permite gestionar Alumnos, asignar Cursos/Materias habilitadas, Códigos y Gamificación.
 */

window.AdminUI = {
  activeTab: 'users', // 'users' | 'courses' | 'settings'
  _users: [],
  _courses: [],
  _settings: null,
  _searchText: '',
  _filterCourse: 'all', // 'all' | 'pending' | <courseId>
  _editingUserId: null,
  _editingCourseId: null,

  async abrirPanelAdmin(tab = 'users') {
    const profile = window.AuthUI && window.AuthUI.currentProfile;
    if (!profile || profile.role !== 'admin') {
      if (window.GamificationUI) {
        window.GamificationUI.showToast({
          icon: '🔒',
          title: 'Acceso restringido',
          subtitle: 'Solo los administradores pueden acceder a este panel.',
          tone: 'rose'
        });
      }
      return;
    }

    this.activeTab = tab;
    window.AuthUI.ocultarTodasLasVistas();
    const vista = document.getElementById('vista-admin');
    if (vista) vista.classList.remove('hidden');

    if (window.location.hash !== '#admin') {
      window.location.hash = 'admin';
    }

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

    await this.recargarDatosAdmin();
    this.renderPanelAdmin();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  async recargarDatosAdmin() {
    const [users, courses, settings] = await Promise.all([
      window.DataService.adminListUsers(),
      window.DataService.adminListCourses(),
      window.DataService.getAppSettings()
    ]);
    this._users = users;
    this._courses = courses;
    this._settings = settings;
  },

  cambiarTab(tab) {
    this.activeTab = tab;
    this._editingUserId = null;
    this._editingCourseId = null;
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

  aplicarMateriasDeCursoEnModal() {
    const selectCourse = document.getElementById('admin-edit-user-course');
    if (!selectCourse) return;
    const course = this._courses.find((c) => c.id === selectCourse.value);
    const defaults = new Set((course && course.default_subjects) || []);
    document.querySelectorAll('input[name="admin-edit-user-subjects"]').forEach((cb) => {
      cb.checked = defaults.has(cb.value);
    });
  },

  async guardarUsuarioModal(event) {
    event.preventDefault();
    if (!this._editingUserId) return;

    const courseVal = document.getElementById('admin-edit-user-course')?.value || null;
    const roleVal = document.getElementById('admin-edit-user-role')?.value || 'student';
    const approvedVal = !!document.getElementById('admin-edit-user-approved')?.checked;
    const freezesVal = Math.max(0, parseInt(document.getElementById('admin-edit-user-freezes')?.value || '0', 10) || 0);

    const enabledSubjects = [];
    document.querySelectorAll('input[name="admin-edit-user-subjects"]:checked').forEach((cb) => {
      enabledSubjects.push(cb.value);
    });

    try {
      const updated = await window.DataService.adminUpdateUser(this._editingUserId, {
        course_id: courseVal || null,
        role: roleVal,
        approved: approvedVal,
        enabled_subjects: enabledSubjects,
        streak_freezes: freezesVal
      });

      // Si el administrador editó su propio perfil, sincronizar sesión actual
      if (window.AuthUI && window.AuthUI.currentProfile && window.AuthUI.currentProfile.id === updated.id) {
        window.AuthUI.currentProfile = updated;
        window.AuthUI.currentCourse = updated.course_id
          ? this._courses.find((c) => c.id === updated.course_id) || null
          : null;
        window.AuthUI.actualizarControlesHeader(true);
        if (window.GamificationUI) window.GamificationUI.actualizarHUD();
      }

      this._editingUserId = null;
      await this.recargarDatosAdmin();
      this.renderPanelAdmin();

      if (window.GamificationUI) {
        window.GamificationUI.showToast({
          icon: '✓',
          title: 'Usuario actualizado',
          subtitle: `Materias y permisos guardados para ${updated.full_name}.`,
          tone: 'emerald'
        });
      }
    } catch (err) {
      alert(err.message || 'Error al guardar usuario.');
    }
  },

  generarCodigoAleatorio() {
    const input = document.getElementById('admin-course-code');
    if (!input) return;
    const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    input.value = `QBIK-${suffix}`;
  },

  editarCurso(courseId) {
    this._editingCourseId = courseId;
    this.renderPanelAdmin();
  },

  cancelarEdicionCurso() {
    this._editingCourseId = null;
    this.renderPanelAdmin();
  },

  async guardarCurso(event) {
    event.preventDefault();
    const name = document.getElementById('admin-course-name')?.value || '';
    const code = document.getElementById('admin-course-code')?.value || '';
    const description = document.getElementById('admin-course-desc')?.value || '';
    const weeklyGoal = parseInt(document.getElementById('admin-course-goal')?.value || '10', 10) || 10;
    const defaultSubjects = [];
    document.querySelectorAll('input[name="admin-course-subjects"]:checked').forEach((cb) => {
      defaultSubjects.push(cb.value);
    });

    try {
      if (this._editingCourseId) {
        await window.DataService.adminUpdateCourse(this._editingCourseId, {
          name,
          code,
          description,
          weekly_goal_steps: weeklyGoal,
          default_subjects: defaultSubjects
        });
      } else {
        await window.DataService.adminCreateCourse({
          name,
          code,
          description,
          weekly_goal_steps: weeklyGoal,
          default_subjects: defaultSubjects,
          active: true
        });
      }

      this._editingCourseId = null;
      await this.recargarDatosAdmin();
      this.renderPanelAdmin();

      if (window.GamificationUI) {
        window.GamificationUI.showToast({
          icon: '🎓',
          title: 'Curso guardado',
          subtitle: 'La configuración del curso y su código ya están activos.',
          tone: 'emerald'
        });
      }
    } catch (err) {
      alert(err.message || 'Error al guardar curso.');
    }
  },

  async eliminarCurso(courseId, courseName) {
    if (!confirm(`¿Eliminar el curso "${courseName}"? Los alumnos quedarán sin curso asignado hasta reasignarlos.`)) {
      return;
    }
    try {
      await window.DataService.adminDeleteCourse(courseId);
      await this.recargarDatosAdmin();
      this.renderPanelAdmin();
    } catch (err) {
      alert(err.message || 'No se pudo eliminar el curso.');
    }
  },

  async sincronizarCursoAAlumnos(courseId) {
    try {
      const count = await window.DataService.adminSyncCourseSubjectsToMembers(courseId, false);
      await this.recargarDatosAdmin();
      this.renderPanelAdmin();
      if (window.GamificationUI) {
        window.GamificationUI.showToast({
          icon: '🔄',
          title: 'Materias sincronizadas',
          subtitle: `Se actualizaron las materias por defecto en ${count} alumno(s) del curso.`,
          tone: 'blue'
        });
      }
    } catch (err) {
      alert(err.message || 'Error sincronizando alumnos.');
    }
  },

  copiarCodigo(code) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    if (window.GamificationUI) {
      window.GamificationUI.showToast({
        icon: '📋',
        title: `Código ${code} copiado`,
        subtitle: 'Compartilo con tus alumnos para que ingresen al curso.',
        tone: 'blue'
      });
    }
  },

  async guardarConfigGamificacion(event) {
    event.preventDefault();
    const payload = {
      weeklyGoalSteps: Math.max(1, parseInt(document.getElementById('admin-cfg-goal')?.value || '10', 10) || 10),
      freezeCost: Math.max(0, parseInt(document.getElementById('admin-cfg-freeze')?.value || '80', 10) || 80),
      rescueExtendCost: Math.max(0, parseInt(document.getElementById('admin-cfg-extend')?.value || '60', 10) || 60),
      doubleXpCost: Math.max(0, parseInt(document.getElementById('admin-cfg-double')?.value || '50', 10) || 50),
      rescueStepsRequired: Math.max(1, parseInt(document.getElementById('admin-cfg-rescue-steps')?.value || '3', 10) || 3),
      rescueWindowHours: Math.max(1, parseInt(document.getElementById('admin-cfg-rescue-hours')?.value || '48', 10) || 48),
      activeChallengeId: document.getElementById('admin-cfg-challenge')?.value || 'precision-5'
    };

    try {
      const saved = await window.DataService.adminUpdateSettings(payload);
      this._settings = saved;
      if (window.GamificationEngine) {
        window.GamificationEngine.currentSettings = saved;
      }
      if (window.GamificationUI) {
        window.GamificationUI.actualizarHUD();
        window.GamificationUI.showToast({
          icon: '⚙️',
          title: 'Configuración guardada',
          subtitle: 'Las reglas globales de racha, tienda y desafíos fueron actualizadas.',
          tone: 'emerald'
        });
      }
      this.renderPanelAdmin();
    } catch (err) {
      alert(err.message || 'No se pudo guardar la configuración.');
    }
  },

  async resetearDemo() {
    if (!confirm('¿Restablecer todos los usuarios, cursos y XP de demostración al estado inicial?')) return;
    window.DataService.resetDemoDb();
    await window.AuthUI.logout();
    window.AuthUI.renderAuthView({
      tone: 'emerald',
      text: 'Base de datos Demo restablecida. Podés ingresar nuevamente con los accesos rápidos.'
    });
  },

  renderPanelAdmin() {
    const container = document.getElementById('vista-admin');
    if (!container) return;

    const esc = window.escapeHtml;
    const isDemo = window.DataService.getMode() === 'demo';
    const subjects = typeof MATERIAS_CONFIG !== 'undefined' ? Object.values(MATERIAS_CONFIG) : [];
    const courseMap = {};
    this._courses.forEach((c) => {
      courseMap[c.id] = c;
    });

    const pendingCount = this._users.filter(
      (u) => u.role !== 'admin' && (!u.enabled_subjects || u.enabled_subjects.length === 0)
    ).length;

    const tabs = [
      { id: 'users', label: `👥 Alumnos y Materias (${this._users.length})` },
      { id: 'courses', label: `🎓 Cursos y Códigos (${this._courses.length})` },
      { id: 'settings', label: '⚙️ Gamificación y Sistema' }
    ];

    // Filtrar usuarios
    const filteredUsers = this._users.filter((u) => {
      if (this._filterCourse === 'pending') {
        const isPending = u.role !== 'admin' && (!u.enabled_subjects || u.enabled_subjects.length === 0);
        if (!isPending) return false;
      } else if (this._filterCourse !== 'all') {
        if (u.course_id !== this._filterCourse) return false;
      }

      if (this._searchText) {
        const hay = `${u.full_name} ${u.email}`.toLowerCase();
        if (!hay.includes(this._searchText)) return false;
      }
      return true;
    });

    const editingUser = this._editingUserId
      ? this._users.find((u) => u.id === this._editingUserId)
      : null;

    const editingCourse = this._editingCourseId
      ? this._courses.find((c) => c.id === this._editingCourseId)
      : null;

    const settings = this._settings || {};
    const challenges = (window.GamificationEngine && window.GamificationEngine.WEEKLY_CHALLENGES) || {};

    container.innerHTML = `
      <div class="space-y-6">
        <!-- Encabezado Admin -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div class="flex items-center gap-2 text-xs font-mono text-slate-500 mb-1">
              <button onclick="volverAMaterias()" class="hover:text-blue-600 dark:hover:text-blue-400">← Volver a Materias</button>
              <span>/</span>
              <span>Administración</span>
            </div>
            <h2 class="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <span>⚙️</span>
              <span>Panel de Administración de Cátedra</span>
            </h2>
          </div>

          <div class="flex items-center gap-2 text-xs font-mono">
            ${pendingCount > 0 ? `
              <button
                onclick="AdminUI.setFiltroCurso('pending'); AdminUI.cambiarTab('users');"
                class="px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-semibold"
              >
                ⚠️ ${pendingCount} sin materias
              </button>
            ` : ''}
            <span class="px-3 py-1.5 rounded-xl border ${
              isDemo
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
            }">
              ${isDemo ? '🧪 Modo Demo' : '☁️ Supabase Activo'}
            </span>
          </div>
        </div>

        <!-- Tabs -->
        <div class="flex flex-wrap gap-2">
          ${tabs.map((t) => `
            <button
              onclick="AdminUI.cambiarTab('${t.id}')"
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

        <!-- TAB 1: ALUMNOS Y MATERIAS -->
        ${this.activeTab === 'users' ? `
          <div class="space-y-4">
            <div class="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                placeholder="Buscar alumno por nombre o email..."
                value="${esc(this._searchText)}"
                oninput="AdminUI.setFiltroTexto(this.value)"
                class="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
              />
              <select
                onchange="AdminUI.setFiltroCurso(this.value)"
                class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-200 focus:border-blue-500 focus:outline-none"
              >
                <option value="all" ${this._filterCourse === 'all' ? 'selected' : ''}>Todos los usuarios</option>
                <option value="pending" ${this._filterCourse === 'pending' ? 'selected' : ''}>Sin materias asignadas (${pendingCount})</option>
                ${this._courses.map((c) => `
                  <option value="${esc(c.id)}" ${this._filterCourse === c.id ? 'selected' : ''}>
                    Curso: ${esc(c.name)}
                  </option>
                `).join('')}
              </select>
            </div>

            <div class="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
              <table class="w-full text-left text-xs">
                <thead class="bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 font-mono border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th class="px-4 py-3">Usuario</th>
                    <th class="px-4 py-3">Curso Asignado</th>
                    <th class="px-4 py-3">Materias Habilitadas</th>
                    <th class="px-4 py-3 text-right">Actividad</th>
                    <th class="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 dark:divide-slate-800/70">
                  ${filteredUsers.length ? filteredUsers.map((u) => {
                    const c = u.course_id ? courseMap[u.course_id] : null;
                    const userSubjects = u.enabled_subjects || [];
                    return `
                      <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-900/40">
                        <td class="px-4 py-3">
                          <div class="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                            <span>${esc(u.full_name)}</span>
                            ${u.role === 'admin' ? '<span class="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-mono text-[10px]">Admin</span>' : ''}
                          </div>
                          <div class="text-[11px] font-mono text-slate-500">${esc(u.email)}</div>
                        </td>
                        <td class="px-4 py-3">
                          ${c ? `
                            <span class="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono text-[11px]">
                              ${esc(c.name)}
                            </span>
                          ` : '<span class="text-slate-400 font-mono text-[11px]">Sin curso</span>'}
                        </td>
                        <td class="px-4 py-3">
                          <div class="flex flex-wrap gap-1">
                            ${u.role === 'admin' ? `
                              <span class="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-mono text-[10px]">Acceso total (Admin)</span>
                            ` : userSubjects.length > 0 ? userSubjects.map((sid) => {
                              const m = typeof MATERIAS_CONFIG !== 'undefined' ? MATERIAS_CONFIG[sid] : null;
                              return `<span class="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 font-mono text-[10px]">${m ? esc(m.nombre) : esc(sid)}</span>`;
                            }).join('') : `
                              <span class="px-2 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 font-mono text-[10px]">Sin materias habilitadas</span>
                            `}
                          </div>
                        </td>
                        <td class="px-4 py-3 text-right font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          <div>🔥 ${u.streak_current || 0} · ${u.xp_total || 0} XP</div>
                          <div class="text-[10px] text-slate-500">🛡️ ${u.streak_freezes || 0} · ⚡ ${u.voltios || 0}</div>
                        </td>
                        <td class="px-4 py-3 text-right">
                          <button
                            onclick="AdminUI.abrirModalUsuario('${esc(u.id)}')"
                            class="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-mono text-[11px] font-semibold transition-colors"
                          >
                            Asignar
                          </button>
                        </td>
                      </tr>
                    `;
                  }).join('') : `
                    <tr>
                      <td colspan="5" class="px-4 py-8 text-center text-slate-500">No se encontraron usuarios con ese filtro.</td>
                    </tr>
                  `}
                </tbody>
              </table>
            </div>
          </div>
        ` : ''}

        <!-- TAB 2: CURSOS Y CÓDIGOS -->
        ${this.activeTab === 'courses' ? `
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div class="lg:col-span-5">
              <div class="p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-4">
                <h3 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  ${editingCourse ? `Editar Curso: ${esc(editingCourse.name)}` : 'Crear Nuevo Curso / Comisión'}
                </h3>
                <form onsubmit="AdminUI.guardarCurso(event)" class="space-y-3">
                  <div>
                    <label class="block text-xs font-mono text-slate-500 mb-1">Nombre del curso</label>
                    <input
                      type="text"
                      id="admin-course-name"
                      required
                      value="${editingCourse ? esc(editingCourse.name) : ''}"
                      placeholder="Ej: Electrónica I - 2027"
                      class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div class="grid grid-cols-2 gap-2.5">
                    <div>
                      <label class="block text-xs font-mono text-slate-500 mb-1">Código de invitación</label>
                      <div class="flex gap-1">
                        <input
                          type="text"
                          id="admin-course-code"
                          required
                          value="${editingCourse ? esc(editingCourse.code) : ''}"
                          placeholder="E1-27"
                          class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-2 text-xs font-mono uppercase text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onclick="AdminUI.generarCodigoAleatorio()"
                          title="Generar código"
                          class="px-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-mono hover:bg-slate-100 dark:hover:bg-slate-800"
                        >🎲</button>
                      </div>
                    </div>
                    <div>
                      <label class="block text-xs font-mono text-slate-500 mb-1">Meta semanal (pasos)</label>
                      <input
                        type="number"
                        id="admin-course-goal"
                        min="1"
                        max="100"
                        value="${editingCourse ? editingCourse.weekly_goal_steps : (settings.weeklyGoalSteps || 10)}"
                        class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label class="block text-xs font-mono text-slate-500 mb-1">Descripción</label>
                    <input
                      type="text"
                      id="admin-course-desc"
                      value="${editingCourse ? esc(editingCourse.description) : ''}"
                      placeholder="Turno, cátedra o cuatrimestre"
                      class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label class="block text-xs font-mono text-slate-500 mb-1.5">Materias habilitadas por defecto</label>
                    <div class="space-y-1.5">
                      ${subjects.map((m) => {
                        const checked = editingCourse && Array.isArray(editingCourse.default_subjects)
                          ? editingCourse.default_subjects.includes(m.id)
                          : false;
                        return `
                          <label class="flex items-center gap-2 text-xs text-slate-800 dark:text-slate-200 cursor-pointer">
                            <input type="checkbox" name="admin-course-subjects" value="${esc(m.id)}" ${checked ? 'checked' : ''} class="rounded text-blue-600" />
                            <span>${m.icono} ${esc(m.nombre)}</span>
                            <span class="font-mono text-[10px] text-slate-500">[${esc(m.codigo)}]</span>
                          </label>
                        `;
                      }).join('')}
                    </div>
                  </div>

                  <div class="flex gap-2 pt-2">
                    <button type="submit" class="flex-1 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-mono font-semibold">
                      ${editingCourse ? 'Guardar Cambios' : 'Crear Curso'}
                    </button>
                    ${editingCourse ? `
                      <button type="button" onclick="AdminUI.cancelarEdicionCurso()" class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-mono">
                        Cancelar
                      </button>
                    ` : ''}
                  </div>
                </form>
              </div>
            </div>

            <div class="lg:col-span-7 space-y-3">
              ${this._courses.map((c) => {
                const membersCount = this._users.filter((u) => u.course_id === c.id).length;
                return `
                  <div class="p-4 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
                    <div class="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div class="flex items-center gap-2">
                          <h4 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white">${esc(c.name)}</h4>
                          <button
                            onclick="AdminUI.copiarCodigo('${esc(c.code)}')"
                            title="Copiar código"
                            class="px-2 py-0.5 rounded-lg bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/25 font-mono text-[11px] font-bold hover:bg-blue-500/20"
                          >
                            🎟️ ${esc(c.code)}
                          </button>
                        </div>
                        <p class="text-xs text-slate-500 mt-0.5">${esc(c.description || 'Sin descripción')} · ${membersCount} integrante(s) · Meta: ${c.weekly_goal_steps} pasos/sem</p>
                      </div>
                      <div class="flex items-center gap-1.5 text-xs font-mono">
                        <button onclick="AdminUI.editarCurso('${esc(c.id)}')" class="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">Editar</button>
                        <button onclick="AdminUI.eliminarCurso('${esc(c.id)}', '${esc(c.name)}')" class="px-2.5 py-1 rounded-lg border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10">Eliminar</button>
                      </div>
                    </div>

                    <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/70">
                      <div class="flex flex-wrap gap-1">
                        ${(c.default_subjects || []).length ? c.default_subjects.map((sid) => {
                          const m = typeof MATERIAS_CONFIG !== 'undefined' ? MATERIAS_CONFIG[sid] : null;
                          return `<span class="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono text-[10px]">${m ? `${m.icono} ${esc(m.nombre)}` : esc(sid)}</span>`;
                        }).join('') : '<span class="text-[11px] font-mono text-slate-400">Sin materias por defecto</span>'}
                      </div>
                      <button
                        onclick="AdminUI.sincronizarCursoAAlumnos('${esc(c.id)}')"
                        class="text-[11px] font-mono text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        🔄 Aplicar materias a integrantes
                      </button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        ` : ''}

        <!-- TAB 3: CONFIGURACIÓN GLOBAL -->
        ${this.activeTab === 'settings' ? `
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div class="lg:col-span-7">
              <form onsubmit="AdminUI.guardarConfigGamificacion(event)" class="p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-4">
                <h3 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white">Parámetros Globales de Gamificación</h3>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                  <div>
                    <label class="block font-mono text-slate-500 mb-1">Meta semanal por defecto (pasos)</label>
                    <input type="number" id="admin-cfg-goal" min="1" max="100" value="${settings.weeklyGoalSteps || 10}" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 font-mono text-slate-900 dark:text-white" />
                  </div>
                  <div>
                    <label class="block font-mono text-slate-500 mb-1">Desafío semanal activo</label>
                    <select id="admin-cfg-challenge" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 font-mono text-slate-900 dark:text-white">
                      ${Object.values(challenges).map((ch) => `
                        <option value="${esc(ch.id)}" ${settings.activeChallengeId === ch.id ? 'selected' : ''}>
                          ${ch.icono} ${esc(ch.titulo)}
                        </option>
                      `).join('')}
                    </select>
                  </div>
                  <div>
                    <label class="block font-mono text-slate-500 mb-1">Costo Escudo de Congelamiento (⚡)</label>
                    <input type="number" id="admin-cfg-freeze" min="0" value="${settings.freezeCost || 80}" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 font-mono text-slate-900 dark:text-white" />
                  </div>
                  <div>
                    <label class="block font-mono text-slate-500 mb-1">Costo Impulso x2 XP (⚡)</label>
                    <input type="number" id="admin-cfg-double" min="0" value="${settings.doubleXpCost || 50}" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 font-mono text-slate-900 dark:text-white" />
                  </div>
                  <div>
                    <label class="block font-mono text-slate-500 mb-1">Costo Prórroga Rescate +24h (⚡)</label>
                    <input type="number" id="admin-cfg-extend" min="0" value="${settings.rescueExtendCost || 60}" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 font-mono text-slate-900 dark:text-white" />
                  </div>
                  <div class="grid grid-cols-2 gap-2">
                    <div>
                      <label class="block font-mono text-slate-500 mb-1">Pasos p/ Rescate</label>
                      <input type="number" id="admin-cfg-rescue-steps" min="1" max="10" value="${settings.rescueStepsRequired || 3}" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 font-mono text-slate-900 dark:text-white" />
                    </div>
                    <div>
                      <label class="block font-mono text-slate-500 mb-1">Ventana (horas)</label>
                      <input type="number" id="admin-cfg-rescue-hours" min="6" max="168" value="${settings.rescueWindowHours || 48}" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 font-mono text-slate-900 dark:text-white" />
                    </div>
                  </div>
                </div>

                <button type="submit" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-mono font-semibold">
                  Guardar Reglas Globales
                </button>
              </form>
            </div>

            <div class="lg:col-span-5 space-y-4">
              <div class="p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                <h3 class="text-sm font-bold text-slate-900 dark:text-white">Estado del Backend y PWA</h3>
                <p class="text-slate-600 dark:text-slate-400 leading-relaxed">
                  ${isDemo
                    ? 'Actualmente estás en <strong>Modo Demo Local</strong>. Cuando cargues tu URL y Anon Key de Supabase en <code>js/supabase-config.js</code> y ejecutes <code>supabase/schema.sql</code>, toda la app pasará automáticamente a usar PostgreSQL y Auth multiusuario real.'
                    : 'Conectado en tiempo real a tu proyecto <strong>Supabase</strong> con PostgreSQL, Auth y RLS activos.'}
                </p>
                ${isDemo ? `
                  <button
                    onclick="AdminUI.resetearDemo()"
                    class="px-3.5 py-2 rounded-xl border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 font-mono font-semibold"
                  >
                    🔄 Restablecer Datos de Demo
                  </button>
                ` : ''}
              </div>
            </div>
          </div>
        ` : ''}

        <!-- MODAL DE EDICIÓN DE USUARIO Y ASIGNACIÓN DE MATERIAS -->
        ${editingUser ? `
          <div class="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
              <div class="flex items-start justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h3 class="text-base font-bold text-slate-900 dark:text-white">${esc(editingUser.full_name)}</h3>
                  <div class="text-xs font-mono text-slate-500">${esc(editingUser.email)}</div>
                </div>
                <button onclick="AdminUI.cerrarModalUsuario()" class="text-slate-400 hover:text-slate-700 dark:hover:text-white font-mono">✕</button>
              </div>

              <form onsubmit="AdminUI.guardarUsuarioModal(event)" class="space-y-4 text-xs">
                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label class="block font-mono text-slate-500 mb-1">Rol</label>
                    <select id="admin-edit-user-role" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-2 font-mono text-slate-900 dark:text-white">
                      <option value="student" ${editingUser.role === 'student' ? 'selected' : ''}>Alumno</option>
                      <option value="admin" ${editingUser.role === 'admin' ? 'selected' : ''}>Administrador</option>
                    </select>
                  </div>
                  <div>
                    <label class="block font-mono text-slate-500 mb-1">Escudos 🛡️ (0-5)</label>
                    <input type="number" id="admin-edit-user-freezes" min="0" max="5" value="${editingUser.streak_freezes || 0}" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-2 font-mono text-slate-900 dark:text-white" />
                  </div>
                </div>

                <div>
                  <div class="flex items-center justify-between mb-1">
                    <label class="font-mono text-slate-500">Curso / Comisión</label>
                    <button
                      type="button"
                      onclick="AdminUI.aplicarMateriasDeCursoEnModal()"
                      class="text-[11px] font-mono text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Cargar materias del curso
                    </button>
                  </div>
                  <select id="admin-edit-user-course" class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 font-mono text-slate-900 dark:text-white">
                    <option value="">-- Sin curso --</option>
                    ${this._courses.map((c) => `
                      <option value="${esc(c.id)}" ${editingUser.course_id === c.id ? 'selected' : ''}>
                        ${esc(c.name)} (${esc(c.code)})
                      </option>
                    `).join('')}
                  </select>
                </div>

                <div>
                  <label class="block font-mono text-slate-500 mb-2">Materias habilitadas para este usuario</label>
                  <div class="space-y-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    ${subjects.map((m) => {
                      const has = Array.isArray(editingUser.enabled_subjects) && editingUser.enabled_subjects.includes(m.id);
                      return `
                        <label class="flex items-center justify-between gap-2 cursor-pointer">
                          <span class="flex items-center gap-2 text-slate-800 dark:text-slate-200">
                            <input type="checkbox" name="admin-edit-user-subjects" value="${esc(m.id)}" ${has ? 'checked' : ''} class="rounded text-blue-600" />
                            <span>${m.icono} ${esc(m.nombre)}</span>
                          </span>
                          <span class="font-mono text-[10px] text-slate-500">[${esc(m.codigo)}]</span>
                        </label>
                      `;
                    }).join('')}
                  </div>
                </div>

                <label class="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input type="checkbox" id="admin-edit-user-approved" ${editingUser.approved ? 'checked' : ''} class="rounded text-emerald-600" />
                  <span>Cuenta aprobada / activa</span>
                </label>

                <div class="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button type="button" onclick="AdminUI.cerrarModalUsuario()" class="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 font-mono">Cancelar</button>
                  <button type="submit" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-mono font-semibold">Guardar Asignación</button>
                </div>
              </form>
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }
};
