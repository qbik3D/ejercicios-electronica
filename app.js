/**
 * LÓGICA DE LA APLICACIÓN MULTI-MATERIA - CÁTEDRA INTERACTIVA
 * Soporta Electrónica I, Teoría de Circuitos III y nuevas materias de forma modular.
 */

// Estado global de la aplicación
const AppState = {
  vistaActual: 'auth', // 'auth' | 'materias' | 'plan-unidad' | 'tarjeta-teorica' | 'ejercicios' | 'gamificacion' | 'admin'
  materiaSeleccionada: 'electronica-1',
  temaSeleccionado: 'cc',
  tabMateria: 'plan', // 'plan' | 'apuntes'
  apunteTodasUnidades: false,
  textoBusqueda: '',
  teoriaAbierta: false,
  tarjetaTeoricaActual: null,
  ejercicioActualId: null,
  pasoActualIndex: 0,
  unidadesColapsadas: {}, // { [unidadId]: boolean }
  pistasReveladasPorPaso: {}, // { [ejercicioId_pasoId]: numeroPistasMostradas }
  solucionReveladaPorPaso: {}, // { [ejercicioId_pasoId]: boolean } - Solo en memoria para la sesión activa
  intentosPorPaso: {}, // { [ejercicioId_pasoId]: cantidadErrores }
  solucionConsultadaAntesPorPaso: {}, // { [ejercicioId_pasoId]: boolean }
  feedbackPasoActual: null, // { tone: 'success'|'error'|'warn', html: string }
  ultimoRewardEjercicio: null,
  progresoUsuario: {}, // { [ejercicioId]: { resuelto: bool, pasosCompletados: [pasoId, ...] } }
  listaEjerciciosMovilAbierta: false
};

function _uiIcon(name, cls = 'w-4 h-4') {
  return window.Icons && typeof window.Icons.svg === 'function'
    ? window.Icons.svg(name, cls)
    : '';
}

// Obtener la configuración de la materia activa
function getMateriaConfig() {
  if (typeof MATERIAS_CONFIG !== 'undefined' && MATERIAS_CONFIG[AppState.materiaSeleccionada]) {
    return MATERIAS_CONFIG[AppState.materiaSeleccionada];
  }
  return {
    id: 'electronica-1',
    codigo: '3703',
    nombre: 'Electrónica I',
    subtitulo: 'Resolución guiada paso a paso y con pistas progresivas',
    icono: '⚡',
    unidades: []
  };
}

// Obtener el banco de ejercicios de la materia activa
function getBancoEjerciciosActual() {
  if (typeof BANCO_MATERIAS !== 'undefined' && Array.isArray(BANCO_MATERIAS[AppState.materiaSeleccionada])) {
    return BANCO_MATERIAS[AppState.materiaSeleccionada];
  }
  if (typeof BANCO_EJERCICIOS !== 'undefined') {
    return BANCO_EJERCICIOS;
  }
  return [];
}

// Cargar progreso específico por usuario y materia (nube Supabase / demo + caché local)
async function cargarProgreso() {
  try {
    localStorage.removeItem('electronica1_soluciones');
    AppState.solucionReveladaPorPaso = {};

    const materiaKey = AppState.materiaSeleccionada;
    const userId = window.AuthUI && window.AuthUI.currentProfile ? window.AuthUI.currentProfile.id : 'anon';

    if (window.DataService && typeof window.DataService.loadSubjectProgress === 'function') {
      const { progressData, hintsData } = await window.DataService.loadSubjectProgress(userId, materiaKey);
      AppState.progresoUsuario = progressData || {};
      AppState.pistasReveladasPorPaso = hintsData || {};
      return;
    }

    const data = localStorage.getItem(`qbik_progreso_${userId}_${materiaKey}`);
    AppState.progresoUsuario = data ? JSON.parse(data) : {};

    const pistas = localStorage.getItem(`qbik_pistas_${userId}_${materiaKey}`);
    AppState.pistasReveladasPorPaso = pistas ? JSON.parse(pistas) : {};
  } catch (e) {
    console.error("Error al cargar progreso:", e);
  }
}

// Guardar progreso específico por usuario y materia
function guardarProgreso() {
  try {
    const materiaKey = AppState.materiaSeleccionada;
    const userId = window.AuthUI && window.AuthUI.currentProfile ? window.AuthUI.currentProfile.id : 'anon';

    if (window.DataService && typeof window.DataService.saveSubjectProgress === 'function') {
      window.DataService.saveSubjectProgress(
        userId,
        materiaKey,
        AppState.progresoUsuario,
        AppState.pistasReveladasPorPaso
      );
      return;
    }

    localStorage.setItem(`qbik_progreso_${userId}_${materiaKey}`, JSON.stringify(AppState.progresoUsuario));
    localStorage.setItem(`qbik_pistas_${userId}_${materiaKey}`, JSON.stringify(AppState.pistasReveladasPorPaso));
  } catch (e) {
    console.error("Error al guardar progreso:", e);
  }
}

// Helper para renderizar KaTeX de forma directa y a prueba de fallos
function renderLatex(formula, displayMode = false) {
  if (!formula) return '';
  const formulaLimpia = formula.trim().replace(/^\$+|\$+$/g, '');
  try {
    if (typeof katex !== 'undefined') {
      return katex.renderToString(formulaLimpia, { displayMode, throwOnError: false });
    }
  } catch (e) {
    console.warn("KaTeX render error:", e);
  }
  return formulaLimpia;
}

// Alternar visibilidad del marco teórico
function toggleTeoria() {
  AppState.teoriaAbierta = !AppState.teoriaAbierta;
  const panel = document.getElementById('panel-teoria');
  const btn = document.getElementById('btn-toggle-teoria-badge');
  if (panel) {
    if (AppState.teoriaAbierta) {
      panel.classList.remove('hidden');
      if (btn) btn.innerText = 'Ocultar ▲';
    } else {
      panel.classList.add('hidden');
      if (btn) btn.innerText = 'Ver conceptos ▼';
    }
  }
}

// Renderizador seguro para fórmulas KaTeX dentro de textos
function formatearTextoConLatex(texto) {
  if (!texto) return '';

  // 1. Proteger bloques SVG intactos para que no sean alterados por KaTeX, markdown o saltos <br/>
  const bloquesSvg = [];
  let resultado = texto.replace(/<svg[\s\S]*?<\/svg>/gi, (match) => {
    bloquesSvg.push(match);
    return `___PRESERVED_SVG_BLOCK_${bloquesSvg.length - 1}___`;
  });

  // 2. Procesa bloques $$ ... $$
  resultado = resultado.replace(/\$\$([\s\S]*?)\$\$/g, (match, formula) => {
    return `<div class="katex-display my-2 overflow-x-auto">${renderLatex(formula, true)}</div>`;
  });

  // 3. Procesa bloques $ ... $
  resultado = resultado.replace(/\$([^\$\n]+?)\$/g, (match, formula) => {
    return renderLatex(formula, false);
  });

  // 4. Headers markdown
  resultado = resultado.replace(/^#### (.*?)$/gm, '<h5 class="text-sm font-bold text-indigo-300 mt-3 mb-1">$1</h5>');
  resultado = resultado.replace(/^### (.*?)$/gm, '<h4 class="text-base font-bold text-indigo-200 mt-4 mb-2 border-b border-indigo-900/50 pb-1">$1</h4>');

  // 5. Markdown básico: negrita, cursiva, listas
  resultado = resultado.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  resultado = resultado.replace(/\*([^\*\n]+?)\*/g, '<em>$1</em>');

  // 6. Saltos de párrafo: No insertar <br/><br/> entre etiquetas de bloque HTML
  const tieneHtmlBloque = /<\/?(p|div|section|article|table|h[1-6]|ul|ol|li|blockquote|header|footer|nav)[\s>]/i.test(texto);
  if (!tieneHtmlBloque) {
    resultado = resultado.replace(/\n\n/g, '<br/><br/>');
    resultado = resultado.replace(/\n- /g, '<br/>• ');
  } else {
    resultado = resultado.replace(/(?<!>)\n\n(?!<)/g, '<br/><br/>');
  }

  // 7. Restaurar bloques SVG intactos
  resultado = resultado.replace(/___PRESERVED_SVG_BLOCK_(\d+)___/g, (match, idx) => {
    return bloquesSvg[parseInt(idx, 10)] || match;
  });

  return resultado;
}

// Control de tema Claro / Oscuro
function initTheme() {
  try {
    const saved = localStorage.getItem('qbik-theme');
    const isDark = saved ? saved === 'dark' : true;
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {
    document.documentElement.classList.add('dark');
  }
  actualizarLogosYIconoTema();
}

function toggleTheme() {
  const isCurrentlyDark = document.documentElement.classList.contains('dark');
  if (isCurrentlyDark) {
    document.documentElement.classList.remove('dark');
    localStorage.setItem('qbik-theme', 'light');
  } else {
    document.documentElement.classList.add('dark');
    localStorage.setItem('qbik-theme', 'dark');
  }
  actualizarLogosYIconoTema();
}

function actualizarLogosYIconoTema() {
  const isDark = document.documentElement.classList.contains('dark');

  const iconSvg = _uiIcon(isDark ? 'sun' : 'moon', 'w-4 h-4');
  const iconSpan = document.getElementById('theme-toggle-icon');
  if (iconSpan) iconSpan.innerHTML = iconSvg;

  const sidebarIcon = document.getElementById('sidebar-theme-icon');
  if (sidebarIcon) sidebarIcon.innerHTML = iconSvg;

  const sidebarLabel = document.getElementById('sidebar-theme-label');
  if (sidebarLabel) sidebarLabel.innerText = isDark ? 'Modo claro' : 'Modo oscuro';

  const sidebarLogoutIcon = document.getElementById('sidebar-logout-icon');
  if (sidebarLogoutIcon) sidebarLogoutIcon.innerHTML = _uiIcon('logout', 'w-4 h-4');

  const mobileLogoutIcon = document.getElementById('mobile-logout-icon');
  if (mobileLogoutIcon) mobileLogoutIcon.innerHTML = _uiIcon('logout', 'w-4 h-4');

  const btnToggle = document.getElementById('btn-theme-toggle');
  if (btnToggle) {
    btnToggle.title = isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
  }

  // Logos de Qbik: logo-hz-dark.png (fondo oscuro) vs logo-hz-white.png (fondo claro)
  const headerLogo = document.getElementById('header-logo-img');
  const footerLogo = document.getElementById('footer-logo-img');
  const sidebarLogo = document.getElementById('sidebar-logo-img');
  const logoSrc = isDark ? 'logo-hz-dark.png' : 'logo-hz-white.png';

  if (headerLogo) headerLogo.src = logoSrc;
  if (footerLogo) footerLogo.src = logoSrc;
  if (sidebarLogo) sidebarLogo.src = logoSrc;
}

// Inicialización de la aplicación
document.addEventListener('DOMContentLoaded', async () => {
  initTheme();

  // Asegurar registro de materias
  if (typeof BANCO_MATERIAS !== 'undefined') {
    if (typeof BANCO_EJERCICIOS !== 'undefined') {
      BANCO_MATERIAS['electronica-1'] = BANCO_EJERCICIOS;
    }
    if (typeof EJERCICIOS_CIRCUITOS_3 !== 'undefined') {
      BANCO_MATERIAS['circuitos-3'] = EJERCICIOS_CIRCUITOS_3;
    }
    if (typeof EJERCICIOS_EA1 !== 'undefined') {
      BANCO_MATERIAS['electronica-aplicada-1'] = EJERCICIOS_EA1;
    }
    if (typeof EJERCICIOS_E2 !== 'undefined') {
      BANCO_MATERIAS['electronica-2'] = EJERCICIOS_E2;
    }
  }

  configurarEventosUI();

  if (window.PwaManager) {
    window.PwaManager.init();
  }

  // Verificar sesión activa (si no hay sesión, AuthUI muestra login/registro)
  const session = window.AuthUI ? await window.AuthUI.initSession() : null;
  if (!session) {
    window.addEventListener('hashchange', procesarRutaHash);
    return;
  }

  // Pre-cargar progreso remoto para las materias habilitadas si estamos en Supabase online
  if (window.DataService && window.DataService.isSupabaseMode() && navigator.onLine) {
    const enabled = window.AuthUI ? window.AuthUI.getMateriasHabilitadasIds() : [];
    Promise.allSettled(
      enabled.map((sid) => window.DataService.loadSubjectProgress(session.profile.id, sid))
    ).then(() => {
      if (AppState.vistaActual === 'materias') renderizarGridMaterias();
    });
  }

  // Escuchar navegación del navegador (adelante / atrás)
  window.addEventListener('hashchange', procesarRutaHash);

  // Escuchar redimensionamiento para resetear drawer móvil al pasar a desktop
  window.addEventListener('resize', () => {
    if (window.innerWidth >= 1024 && AppState.listaEjerciciosMovilAbierta) {
      toggleListaEjerciciosMovil(false);
    }
  });

  // Procesar ruta inicial según hash
  procesarRutaHash();
});

// Procesar el hash de la URL para navegación profunda
function procesarRutaHash() {
  if (!window.AuthUI || !window.AuthUI.currentProfile) {
    if (window.AuthUI) window.AuthUI.renderAuthView();
    return;
  }

  const hash = window.location.hash || '';
  if (hash === '#gamificacion') {
    if (window.GamificationUI) {
      window.GamificationUI.abrirVistaGamificacion();
      return;
    }
  }
  if (hash === '#admin') {
    if (window.AdminUI && window.AuthUI.puedeGestionarComisiones()) {
      window.AdminUI.abrirPanelAdmin();
      return;
    }
  }
  if (hash.startsWith('#materia=')) {
    const raw = hash.replace('#materia=', '').trim();
    const params = new URLSearchParams(raw.replace(/^([^&]+)/, 'id=$1'));
    const materiaId = params.get('id');
    const unidadId = params.get('unidad') || null;
    const tab = params.get('tab') === 'apuntes' ? 'apuntes' : 'plan';
    if (typeof MATERIAS_CONFIG !== 'undefined' && MATERIAS_CONFIG[materiaId]) {
      if (
        AppState.materiaSeleccionada === materiaId &&
        AppState.vistaActual === 'plan-unidad' &&
        AppState.temaSeleccionado === (unidadId || AppState.temaSeleccionado) &&
        AppState.tabMateria === tab
      ) {
        return;
      }
      abrirMateria(materiaId, unidadId, tab);
      return;
    }
  }
  volverAMaterias();
}

// Renderizar el Inicio / Portal UNLaM: "Continuar donde dejaste" + Materias habilitadas + Franja de constancia
function renderizarGridMaterias() {
  const container = document.getElementById('grid-materias-cards');
  const emptyContainer = document.getElementById('portal-sin-materias');
  const cursoBadge = document.getElementById('portal-curso-badge');
  const continueHero = document.getElementById('home-continue-hero');
  if (!container || typeof MATERIAS_CONFIG === 'undefined') return;

  const profile = window.AuthUI && window.AuthUI.currentProfile;
  const course = window.AuthUI && window.AuthUI.currentCourse;
  const enrollments = (window.AuthUI && window.AuthUI.currentEnrollments) || [];
  const esc = window.escapeHtml || ((s) => String(s || ''));

  if (cursoBadge) {
    if (profile && profile.role === 'admin') {
      cursoBadge.innerHTML = `${_uiIcon('sliders', 'w-3.5 h-3.5')} <span>Vista Administrador · Todas las materias</span>`;
      cursoBadge.classList.remove('hidden');
    } else if (profile && profile.role === 'teacher') {
      const count = (profile.enabled_subjects || []).length;
      cursoBadge.innerHTML = `${_uiIcon('users', 'w-3.5 h-3.5')} <span>Docente · ${count} ${count === 1 ? 'cátedra asignada' : 'cátedras asignadas'}</span>`;
      cursoBadge.classList.remove('hidden');
    } else if (enrollments.length > 0) {
      const names = enrollments
        .map((e) => (e.course ? `${e.course.name} (${e.course.code})` : null))
        .filter(Boolean);
      cursoBadge.innerHTML = `${_uiIcon('graduationCap', 'w-3.5 h-3.5')} <span>${esc(names.slice(0, 2).join(' · '))}${names.length > 2 ? ` +${names.length - 2}` : ''}</span>`;
      cursoBadge.classList.remove('hidden');
    } else if (course) {
      cursoBadge.innerHTML = `${_uiIcon('graduationCap', 'w-3.5 h-3.5')} <span>${esc(course.name)} (${esc(course.code)})</span>`;
      cursoBadge.classList.remove('hidden');
    } else {
      cursoBadge.classList.add('hidden');
    }
  }

  if (window.GamificationUI) {
    window.GamificationUI.actualizarHUD();
  }

  const habilitadasIds = window.AuthUI ? window.AuthUI.getMateriasHabilitadasIds() : [];
  const materias = habilitadasIds
    .map((id) => MATERIAS_CONFIG[id])
    .filter(Boolean);

  if (continueHero) {
    const rec = (window.SequenceEngine && profile && materias.length)
      ? window.SequenceEngine.getRecommendedNextForHome(profile, habilitadasIds)
      : null;

    if (rec && rec.nextItem && rec.nextUnidad) {
      const mat = rec.materia;
      const item = rec.nextItem;
      const unidad = rec.nextUnidad;
      const comision = window.AuthUI ? window.AuthUI.getComisionDeMateria(mat.id) : null;
      const isTheory = item.kind === 'theory';
      const titlePlain = esc(String(item.title || '').replace(/\$/g, ''));

      continueHero.classList.remove('hidden');
      continueHero.innerHTML = `
        <div class="p-4 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-5">
          <div class="space-y-2 min-w-0">
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <span class="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 font-medium">
                Continuar recorrido
              </span>
              <span class="text-slate-500 dark:text-slate-400 font-medium">${esc(mat.nombre)}</span>
              ${comision ? `<span class="font-mono text-[11px] text-slate-400">· ${esc(comision.code)}</span>` : ''}
            </div>
            <h2 class="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              Unidad ${unidad.numero}: ${esc(unidad.titulo)}
            </h2>
            <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              ${isTheory ? 'Lectura previa recomendada:' : 'Siguiente ejercicio en secuencia:'}
              <strong class="text-slate-800 dark:text-slate-200">${esc(item.codeLabel)} — ${titlePlain}</strong>
            </p>
          </div>
          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0 w-full lg:w-auto">
            <button
              type="button"
              onclick="abrirMateria('${mat.id}', '${unidad.id}')"
              class="q-btn q-btn-secondary text-xs w-full sm:w-auto justify-center"
            >
              Ver plan de unidad
            </button>
            <button
              type="button"
              onclick="abrirItemSecuencia('${mat.id}', '${unidad.id}', '${item.id}')"
              class="q-btn q-btn-primary text-xs sm:text-sm w-full sm:w-auto justify-center"
            >
              ${_uiIcon(isTheory ? 'book' : 'play', 'w-4 h-4')}
              <span>${isTheory ? 'Leer tarjeta teórica' : 'Comenzar ejercicio'}</span>
            </button>
          </div>
        </div>
      `;
    } else {
      continueHero.classList.add('hidden');
      continueHero.innerHTML = '';
    }
  }

  if (materias.length === 0) {
    container.innerHTML = '';
    container.classList.add('hidden');
    if (emptyContainer) {
      emptyContainer.classList.remove('hidden');
      emptyContainer.innerHTML = `
        <div class="p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center max-w-xl mx-auto space-y-4">
          <div class="w-12 h-12 mx-auto rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            ${_uiIcon('graduationCap', 'w-6 h-6')}
          </div>
          <div>
            <h3 class="text-base sm:text-lg font-bold text-slate-900 dark:text-white">Todavía no tenés materias habilitadas</h3>
            <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
              Ingresá el código de tu comisión provisto por el docente para inscribirte automáticamente, o aguardá la asignación del administrador.
            </p>
          </div>
          <div class="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onclick="AuthUI.abrirModalCodigoCurso()"
              class="q-btn q-btn-primary text-xs"
            >
              ${_uiIcon('ticket', 'w-4 h-4')}
              <span>Ingresar código de comisión</span>
            </button>
            <button
              type="button"
              onclick="GamificationUI.abrirVistaGamificacion('cursos')"
              class="q-btn q-btn-secondary text-xs"
            >
              Ver comisiones
            </button>
          </div>
        </div>
      `;
    }
    return;
  }

  container.classList.remove('hidden');
  if (emptyContainer) {
    emptyContainer.classList.add('hidden');
    emptyContainer.innerHTML = '';
  }

  const userId = profile ? profile.id : 'anon';

  container.innerHTML = materias.map((materia) => {
    const stats = window.SequenceEngine
      ? window.SequenceEngine.getSubjectSummaryStats(userId, materia.id)
      : { totalExercises: 0, doneExercises: 0, pct: 0, nextUnidad: null };
    const comision = window.AuthUI ? window.AuthUI.getComisionDeMateria(materia.id) : null;
    const unidadesCount = materia.unidades ? materia.unidades.length : 0;

    return `
      <div
        class="border border-slate-200 dark:border-slate-800 hover:border-emerald-500/50 bg-white dark:bg-slate-900 rounded-xl p-4 sm:p-5 shadow-xs transition-colors flex flex-col justify-between cursor-pointer group"
        onclick="abrirMateria('${materia.id}')"
      >
        <div>
          <div class="flex items-center justify-between gap-2 text-xs mb-2.5">
            <div class="flex items-center gap-2 min-w-0">
              <span class="font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">${esc(materia.codigo)}</span>
              ${comision ? `<span class="font-mono text-[11px] text-emerald-700 dark:text-emerald-400 truncate">${esc(comision.code)}</span>` : ''}
              ${materia.advertencia ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25 font-medium">En revisión</span>` : ''}
            </div>
            <span class="font-mono text-slate-500 dark:text-slate-400 shrink-0">${stats.doneExercises}/${stats.totalExercises} ej.</span>
          </div>

          <h3 class="text-base sm:text-lg font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors flex items-center gap-2 mb-1.5">
            <span class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
              ${_uiIcon('book', 'w-4 h-4')}
            </span>
            <span class="truncate">${esc(materia.nombre)}</span>
          </h3>

          <p class="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
            ${esc(materia.descripcion)}
          </p>
          ${materia.advertencia ? `
            <div class="mt-2.5 text-[11px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5">
              ${_uiIcon('alert', 'w-3.5 h-3.5 shrink-0')}
              <span>${esc(materia.advertencia)}</span>
            </div>
          ` : ''}
        </div>

        <div class="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <div class="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div class="h-full rounded-full bg-emerald-500 transition-all" style="width: ${stats.pct}%"></div>
          </div>
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-mono text-slate-500 dark:text-slate-400">${unidadesCount} un. · ${stats.pct}%</span>
            <div class="flex items-center gap-3">
              <button
                type="button"
                onclick="event.stopPropagation(); abrirTeoriaDeMateria('${materia.id}');"
                class="text-xs text-slate-500 hover:text-sky-600 dark:text-slate-400 dark:hover:text-sky-400 font-medium transition-colors inline-flex items-center gap-1"
              >
                ${_uiIcon('file', 'w-3.5 h-3.5')}
                <span>Apuntes</span>
              </button>
              <button
                type="button"
                onclick="event.stopPropagation(); abrirMateria('${materia.id}')"
                class="text-xs text-slate-800 group-hover:text-emerald-600 dark:text-slate-200 dark:group-hover:text-emerald-400 font-semibold inline-flex items-center gap-1 transition-colors"
              >
                <span>Abrir recorrido</span>
                ${_uiIcon('arrowRight', 'w-3.5 h-3.5')}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function _syncMateriaHash() {
  const suffix = AppState.tabMateria === 'apuntes' ? '&tab=apuntes' : '';
  const targetHash = `materia=${AppState.materiaSeleccionada}&unidad=${AppState.temaSeleccionado}${suffix}`;
  if (window.location.hash !== `#${targetHash}`) {
    window.location.hash = targetHash;
  }
}

// Abrir la vista unificada de la materia (Plan de unidad | Apuntes)
async function abrirMateria(materiaId, unidadIdOpcional = null, tabOpcional = 'plan') {
  if (!window.AuthUI || !window.AuthUI.currentProfile) {
    if (window.AuthUI) window.AuthUI.renderAuthView();
    return;
  }
  if (!window.AuthUI.tieneAccesoAMateria(materiaId)) {
    if (window.GamificationUI) {
      window.GamificationUI.showToast({
        iconName: 'lock',
        title: 'Materia no habilitada',
        subtitle: 'Ingresá el código de tu comisión o consultá con tu docente/administrador.',
        tone: 'rose'
      });
    }
    volverAMaterias();
    return;
  }

  if (typeof MATERIAS_CONFIG === 'undefined' || !MATERIAS_CONFIG[materiaId]) return;

  AppState.vistaActual = 'plan-unidad';
  AppState.materiaSeleccionada = materiaId;
  AppState.tabMateria = tabOpcional === 'apuntes' ? 'apuntes' : 'plan';
  AppState.apunteTodasUnidades = false;
  localStorage.setItem('electronica_materia_activa', materiaId);

  const materia = getMateriaConfig();
  const unidades = materia.unidades || [];
  const unidadValida = unidadIdOpcional && unidades.some((u) => u.id === unidadIdOpcional)
    ? unidadIdOpcional
    : (unidades[0] ? unidades[0].id : 'todos');
  AppState.temaSeleccionado = unidadValida;
  AppState.solucionReveladaPorPaso = {};
  AppState.intentosPorPaso = {};
  AppState.solucionConsultadaAntesPorPaso = {};
  AppState.feedbackPasoActual = null;
  AppState.ultimoRewardEjercicio = null;

  await cargarProgreso();

  // Si no se especificó unidad, intentar abrir la del último acceso guardado
  if (!unidadIdOpcional && AppState.progresoUsuario.__ultimoAcceso && AppState.progresoUsuario.__ultimoAcceso.unidadId) {
    const lastU = AppState.progresoUsuario.__ultimoAcceso.unidadId;
    if (unidades.some((u) => u.id === lastU)) {
      AppState.temaSeleccionado = lastU;
    }
  }

  _syncMateriaHash();

  window.AuthUI.ocultarTodasLasVistas();
  window.AuthUI.setFocusMode(false);
  window.AuthUI.renderNavigation('subjects');

  const vistaPlan = document.getElementById('vista-plan-unidad');
  if (vistaPlan) vistaPlan.classList.remove('hidden');

  actualizarUIHeaderMateria();
  renderizarPlanUnidad();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function seleccionarUnidadEnPlan(unidadId) {
  AppState.temaSeleccionado = unidadId;
  AppState.apunteTodasUnidades = false;
  _syncMateriaHash();
  renderizarPlanUnidad();
}

function seleccionarTodasUnidadesApuntes() {
  AppState.tabMateria = 'apuntes';
  AppState.apunteTodasUnidades = true;
  _syncMateriaHash();
  renderizarPlanUnidad();
}

function cambiarTabMateria(tab) {
  AppState.tabMateria = tab === 'apuntes' ? 'apuntes' : 'plan';
  if (AppState.tabMateria === 'plan') {
    AppState.apunteTodasUnidades = false;
  }
  _syncMateriaHash();
  renderizarPlanUnidad();
}

function _tituloUnidadLimpio(u) {
  const raw = String((u && u.titulo) || '').trim();
  return raw.replace(/^Unidad\s*\d+\s*[:·-]\s*/i, '').trim() || raw;
}

function _renderizarContenidoApuntes(materia, unidadActiva) {
  const esc = window.escapeHtml || ((s) => String(s || ''));
  const manual = (typeof MANUALES_TEORIA !== 'undefined' && MANUALES_TEORIA[materia.id])
    ? MANUALES_TEORIA[materia.id]
    : null;
  const banco = getBancoEjerciciosActual();
  const mostrarTodas = !!AppState.apunteTodasUnidades;

  let htmlBody = '';
  let sectionsForNav = [];

  if (manual && Array.isArray(manual.unidades) && manual.unidades.length > 0) {
    const manualUnidades = mostrarTodas
      ? manual.unidades
      : manual.unidades.filter((u) => u.id === unidadActiva.id);

    manualUnidades.forEach((mu) => {
      (mu.secciones || []).forEach((s) => {
        sectionsForNav.push({ id: `seccion-${s.id}`, titulo: s.titulo });
      });

      htmlBody += `
        <section id="apunte-unidad-${mu.id}" class="space-y-4">
          ${mostrarTodas ? `
            <div class="pt-2 pb-1 border-b border-slate-200 dark:border-slate-800">
              <div class="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">Unidad ${mu.numero}</div>
              <h3 class="text-lg font-bold text-slate-900 dark:text-white tracking-tight mt-0.5">${esc(mu.titulo)}</h3>
            </div>
          ` : ''}

          ${(mu.secciones || []).map((sec) => {
            const parsed = window.SequenceEngine
              ? window.SequenceEngine._parseSectionHeader(sec.titulo, mu.numero)
              : { codeLabel: `Apunte ${mu.numero}`, cleanTitle: sec.titulo };
            return `
              <article id="seccion-${sec.id}" class="p-4 sm:p-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4 print-avoid-break min-w-0 overflow-hidden">
                <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div class="space-y-1">
                    <span class="inline-block px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 dark:text-sky-300 text-xs font-medium">
                      ${esc(parsed.codeLabel)}
                    </span>
                    <h4 class="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                      ${esc(parsed.cleanTitle)}
                    </h4>
                  </div>
                </div>
                <div class="teoria-rich-content text-sm text-slate-700 dark:text-slate-300 leading-relaxed space-y-3">
                  ${formatearTextoConLatex(sec.contenido)}
                </div>
              </article>
            `;
          }).join('')}
        </section>
      `;
    });
  } else {
    // Respaldo coherente para materias sin manual dedicado (ej. EA1, E2)
    const unidadesObj = mostrarTodas ? (materia.unidades || []) : [unidadActiva];
    unidadesObj.forEach((u) => {
      const seq = window.SequenceEngine
        ? window.SequenceEngine.buildUnitSequence(materia.id, u.id).filter((it) => it.kind === 'theory')
        : [];
      if (!seq.length) {
        const ejs = banco.filter((e) => e.categoria === u.id && e.teoria);
        ejs.forEach((e, idx) => {
          seq.push({
            id: e.id,
            codeLabel: `Apunte ${u.numero}.${idx + 1}`,
            title: e.titulo,
            contentHtml: e.teoria,
            circuitoSvg: e.circuitoSvg
          });
        });
      }
      seq.forEach((it) => {
        sectionsForNav.push({ id: `seccion-${it.id}`, titulo: `${it.codeLabel} · ${it.title}` });
      });

      htmlBody += `
        <section id="apunte-unidad-${u.id}" class="space-y-4">
          ${seq.length ? seq.map((it) => `
            <article id="seccion-${it.id}" class="p-4 sm:p-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4 print-avoid-break min-w-0 overflow-hidden">
              <div class="pb-3 border-b border-slate-100 dark:border-slate-800 space-y-1">
                <span class="inline-block px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 dark:text-sky-300 text-xs font-medium">
                  ${esc(it.codeLabel)}
                </span>
                <h4 class="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                  ${formatearTextoConLatex(it.title || '')}
                </h4>
              </div>
              <div class="teoria-rich-content text-sm text-slate-700 dark:text-slate-300 leading-relaxed space-y-3">
                ${formatearTextoConLatex(it.contentHtml || '')}
              </div>
            </article>
          `).join('') : `
            <div class="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500">
              Esta unidad no tiene apuntes teóricos cargados todavía.
            </div>
          `}
        </section>
      `;
    });
  }

  return `
    <div class="space-y-5">
      <!-- Barra de contexto e impresión PDF -->
      <div class="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-2 text-xs font-medium text-sky-700 dark:text-sky-400">
              ${_uiIcon('file', 'w-3.5 h-3.5')}
              <span>${mostrarTodas ? `Apuntes completos · ${esc(materia.nombre)}` : `Apuntes de cátedra · Unidad ${unidadActiva.numero}`}</span>
            </div>
            <h2 class="text-lg font-bold text-slate-900 dark:text-white mt-1">
              ${mostrarTodas ? 'Desarrollo teórico de toda la asignatura' : esc(unidadActiva.tituloCompleto || unidadActiva.titulo)}
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              ${sectionsForNav.length} ${sectionsForNav.length === 1 ? 'sección teórica' : 'secciones teóricas'} disponibles para lectura e impresión.
            </p>
          </div>
          <button
            type="button"
            onclick="imprimirCompendioPDF()"
            class="q-btn q-btn-secondary text-xs shrink-0 self-start sm:self-center print:hidden"
          >
            ${_uiIcon('printer', 'w-4 h-4')}
            <span>Imprimir / Guardar PDF</span>
          </button>
        </div>

        ${sectionsForNav.length > 1 ? `
          <div class="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-1.5 print:hidden">
            ${sectionsForNav.map((nav) => `
              <button
                type="button"
                onclick="document.getElementById('${nav.id}')?.scrollIntoView({ behavior: 'smooth', block: 'start' })"
                class="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-sky-500/60 text-xs text-slate-700 dark:text-slate-300 transition-colors text-left"
              >
                ${esc(String(nav.titulo || '').replace(/\$/g, ''))}
              </button>
            `).join('')}
          </div>
        ` : ''}
      </div>

      ${htmlBody}
    </div>
  `;
}

function renderizarPlanUnidad() {
  const container = document.getElementById('vista-plan-unidad');
  if (!container) return;

  const materia = getMateriaConfig();
  const unidades = materia.unidades || [];
  const unidadActiva = unidades.find((u) => u.id === AppState.temaSeleccionado) || unidades[0];
  const esc = window.escapeHtml || ((s) => String(s || ''));
  const comision = window.AuthUI ? window.AuthUI.getComisionDeMateria(materia.id) : null;
  const isStrict = window.SequenceEngine ? window.SequenceEngine.isStrictOrderForSubject(materia.id) : true;
  const esApuntes = AppState.tabMateria === 'apuntes';

  if (!unidadActiva) {
    container.innerHTML = `<div class="p-8 text-center text-slate-500 text-sm">Esta materia todavía no tiene unidades publicadas.</div>`;
    return;
  }

  let bodyContentHtml = '';
  if (esApuntes) {
    bodyContentHtml = _renderizarContenidoApuntes(materia, unidadActiva);
  } else {
    const sequence = window.SequenceEngine
      ? window.SequenceEngine.getUnitSequenceWithStatus(materia.id, unidadActiva.id, AppState.progresoUsuario)
      : [];

    const totalItems = sequence.length;
    const doneItems = sequence.filter((it) => it.status === 'done').length;
    const unitPct = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;

    bodyContentHtml = `
      <!-- Cabecera de unidad seleccionada -->
      <div class="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <span class="font-mono font-semibold text-emerald-700 dark:text-emerald-400">Unidad ${unidadActiva.numero}</span>
              <span class="text-slate-300 dark:text-slate-700">·</span>
              <span class="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                ${_uiIcon(isStrict ? 'lock' : 'check', 'w-3.5 h-3.5')}
                <span>${isStrict ? 'Avance secuencial guiado (podés repasar lo ya completado)' : 'Navegación libre habilitada'}</span>
              </span>
            </div>
            <h2 class="text-lg font-bold text-slate-900 dark:text-white mt-1">
              ${esc(unidadActiva.tituloCompleto || unidadActiva.titulo)}
            </h2>
            ${unidadActiva.descripcion ? `<p class="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">${esc(unidadActiva.descripcion)}</p>` : ''}
          </div>
          <div class="text-left sm:text-right shrink-0">
            <div class="text-sm font-mono font-bold text-slate-900 dark:text-white">${doneItems}/${totalItems}</div>
            <div class="text-[11px] text-slate-500">elementos completados</div>
          </div>
        </div>
        <div class="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div class="h-full rounded-full bg-emerald-500 transition-all" style="width:${unitPct}%"></div>
        </div>
      </div>

      <!-- Secuencia intercalada: Apunte teórico -> Ejercicio -->
      <div class="space-y-3">
        ${sequence.length ? sequence.map((item, idx) => {
          const isTheory = item.kind === 'theory';
          const isDone = item.status === 'done';
          const isCurrent = item.status === 'current';
          const isLocked = item.status === 'locked';
          const titleFormatted = formatearTextoConLatex(item.title || '');

          let borderCls = 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900';
          if (isCurrent) {
            borderCls = 'border-emerald-500/60 bg-white dark:bg-slate-900 ring-1 ring-emerald-500/20';
          } else if (isLocked) {
            borderCls = 'border-slate-200/80 dark:border-slate-800/70 bg-slate-50 dark:bg-slate-900/45 opacity-75';
          }

          let iconBox = '';
          if (isDone) {
            iconBox = `<span class="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">${_uiIcon('check', 'w-4 h-4')}</span>`;
          } else if (isLocked) {
            iconBox = `<span class="w-9 h-9 rounded-xl bg-slate-200/70 dark:bg-slate-800 text-slate-400 flex items-center justify-center shrink-0">${_uiIcon('lock', 'w-4 h-4')}</span>`;
          } else if (isTheory) {
            iconBox = `<span class="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">${_uiIcon('book', 'w-4 h-4')}</span>`;
          } else {
            iconBox = `<span class="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">${_uiIcon('play', 'w-4 h-4')}</span>`;
          }

          return `
            <div
              ${!isLocked ? `onclick="abrirItemSecuencia('${materia.id}', '${unidadActiva.id}', '${item.id}')"` : ''}
              class="p-4 sm:p-5 rounded-xl border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${borderCls} ${!isLocked ? 'cursor-pointer hover:border-emerald-500/70' : 'cursor-not-allowed'}"
            >
              <div class="flex items-start gap-3.5 min-w-0">
                ${iconBox}
                <div class="min-w-0 space-y-1">
                  <div class="flex flex-wrap items-center gap-2 text-xs">
                    <span class="font-mono text-slate-400">${idx + 1}.</span>
                    <span class="px-2 py-0.5 rounded-md font-medium ${
                      isTheory
                        ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }">
                      ${esc(item.codeLabel)}
                    </span>
                    ${isCurrent ? '<span class="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-medium text-[11px]">Siguiente paso</span>' : ''}
                    ${isDone ? '<span class="text-emerald-600 dark:text-emerald-400 font-medium text-[11px]">Completado · Acceso abierto</span>' : ''}
                    ${!isTheory && item.dificultad ? `<span class="text-slate-400 font-mono text-[11px]">${esc(item.dificultad)} · ${item.totalPasos} pasos</span>` : ''}
                  </div>

                  <h3 class="text-sm sm:text-base font-semibold text-slate-900 dark:text-white leading-snug">
                    ${titleFormatted}
                  </h3>

                  ${isLocked && item.requiresLabel ? `
                    <p class="text-xs text-slate-500 dark:text-slate-400">
                      Completá "${esc(item.requiresLabel)}" para habilitar este contenido.
                    </p>
                  ` : (item.subtitle ? `
                    <p class="text-xs text-slate-500 dark:text-slate-400">${esc(item.subtitle)}</p>
                  ` : '')}
                </div>
              </div>

              <div class="shrink-0 self-stretch sm:self-center">
                ${isLocked ? `
                  <span class="inline-flex items-center justify-center gap-1.5 text-xs text-slate-400 font-medium px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800/80 w-full sm:w-auto">
                    ${_uiIcon('lock', 'w-3.5 h-3.5')}
                    <span>Bloqueado</span>
                  </span>
                ` : `
                  <span class="q-btn ${isCurrent ? 'q-btn-primary' : 'q-btn-secondary'} text-xs py-2 px-3.5 w-full sm:w-auto justify-center">
                    <span>${isDone ? 'Repasar' : (isTheory ? 'Leer apunte' : 'Resolver')}</span>
                    ${_uiIcon('arrowRight', 'w-3.5 h-3.5')}
                  </span>
                `}
              </div>
            </div>
          `;
        }).join('') : `
          <div class="p-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500">
            Esta unidad todavía no tiene elementos cargados.
          </div>
        `}
      </div>
    `;
  }

  container.innerHTML = `
    <div class="space-y-6">
      <!-- Breadcrumb, título y toggle persistente -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div class="space-y-1">
          <div class="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <button type="button" onclick="volverAMaterias()" class="hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1 transition-colors">
              ${_uiIcon('back', 'w-3.5 h-3.5')}
              <span>Inicio</span>
            </button>
            <span>/</span>
            <span class="font-mono">${esc(materia.codigo)}</span>
            ${comision ? `<span>·</span><span class="text-emerald-700 dark:text-emerald-400 font-medium">${esc(comision.name)}</span>` : ''}
          </div>
          <h1 class="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            ${esc(materia.nombre)}
          </h1>
        </div>

        <div class="w-full sm:w-auto grid grid-cols-2 sm:inline-flex rounded-xl p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs self-start">
          <button
            type="button"
            aria-pressed="${!esApuntes}"
            onclick="cambiarTabMateria('plan')"
            class="px-3 py-2 sm:py-1.5 rounded-lg transition-colors text-center ${
              !esApuntes
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
            }"
          >
            Plan de unidad
          </button>
          <button
            type="button"
            aria-pressed="${esApuntes}"
            onclick="cambiarTabMateria('apuntes')"
            class="px-3 py-2 sm:py-1.5 rounded-lg transition-colors text-center ${
              esApuntes
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
            }"
          >
            Apuntes
          </button>
        </div>
      </div>

      <!-- Selector persistente de unidades -->
      <div class="flex overflow-x-auto no-scrollbar gap-2 pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap print:hidden">
        ${unidades.map((u) => {
          const active = (!AppState.apunteTodasUnidades || !esApuntes) && u.id === unidadActiva.id;
          return `
            <button
              type="button"
              onclick="seleccionarUnidadEnPlan('${u.id}')"
              class="shrink-0 whitespace-nowrap px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
                active
                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
              }"
            >
              Unidad ${u.numero} · ${esc(_tituloUnidadLimpio(u))}
            </button>
          `;
        }).join('')}
        ${esApuntes ? `
          <button
            type="button"
            onclick="seleccionarTodasUnidadesApuntes()"
            class="shrink-0 whitespace-nowrap px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
              AppState.apunteTodasUnidades
                ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
            }"
          >
            Todas las unidades
          </button>
        ` : ''}
      </div>

      ${bodyContentHtml}
    </div>
  `;

  try {
    if (typeof window.renderMathInElement === 'function') {
      window.renderMathInElement(container, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false }
        ],
        throwOnError: false
      });
    }
  } catch (e) {
    console.warn("renderMathInElement error:", e);
  }
}

function volverAlPlanDeUnidad() {
  if (!window.AuthUI || !window.AuthUI.currentProfile) {
    if (window.AuthUI) window.AuthUI.renderAuthView();
    return;
  }
  AppState.vistaActual = 'plan-unidad';
  AppState.tarjetaTeoricaActual = null;
  toggleListaEjerciciosMovil(false);

  window.AuthUI.ocultarTodasLasVistas();
  window.AuthUI.setFocusMode(false);
  window.AuthUI.renderNavigation('subjects');

  const vistaPlan = document.getElementById('vista-plan-unidad');
  if (vistaPlan) vistaPlan.classList.remove('hidden');

  _syncMateriaHash();
  renderizarPlanUnidad();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function abrirItemSecuencia(materiaId, unidadId, itemId) {
  if (!window.AuthUI || !window.AuthUI.currentProfile) return;
  if (AppState.materiaSeleccionada !== materiaId) {
    AppState.materiaSeleccionada = materiaId;
    await cargarProgreso();
  }
  AppState.temaSeleccionado = unidadId;

  const sequence = window.SequenceEngine
    ? window.SequenceEngine.getUnitSequenceWithStatus(materiaId, unidadId, AppState.progresoUsuario)
    : [];
  const item = sequence.find((it) => it.id === itemId);
  if (!item) return;

  if (!item.accessible) {
    if (window.GamificationUI) {
      window.GamificationUI.showToast({
        iconName: 'lock',
        title: 'Contenido secuencial bloqueado',
        subtitle: item.requiresLabel
          ? `Completá primero "${item.requiresLabel}".`
          : 'Completá el paso previo del recorrido.',
        tone: 'amber'
      });
    }
    return;
  }

  if (window.SequenceEngine) {
    AppState.progresoUsuario = window.SequenceEngine.saveLastAccess(AppState.progresoUsuario, {
      unidadId,
      itemId: item.id,
      kind: item.kind,
      title: item.title,
      codeLabel: item.codeLabel
    });
    guardarProgreso();
  }

  if (item.kind === 'theory') {
    abrirTarjetaTeorica(item);
    return;
  }

  // Modo Enfoque de Ejercicio
  AppState.vistaActual = 'ejercicios';
  window.AuthUI.ocultarTodasLasVistas();
  window.AuthUI.setFocusMode(true);

  const vistaEj = document.getElementById('vista-materia-ejercicios');
  if (vistaEj) vistaEj.classList.remove('hidden');

  actualizarUIHeaderMateria();
  renderizarFiltrosUnidades();
  seleccionarEjercicio(item.ejercicioId);
  actualizarEstadisticasGenerales();
  if (window.GamificationUI) {
    window.GamificationUI.renderRescueBannerEnEjercicio();
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function abrirTarjetaTeorica(item) {
  const container = document.getElementById('vista-tarjeta-teorica');
  if (!container || !item) return;

  AppState.vistaActual = 'tarjeta-teorica';
  AppState.tarjetaTeoricaActual = item;
  window.AuthUI.ocultarTodasLasVistas();
  window.AuthUI.setFocusMode(true);
  container.classList.remove('hidden');

  const materia = getMateriaConfig();
  const unidad = (materia.unidades || []).find((u) => u.id === AppState.temaSeleccionado) || { numero: 1, titulo: '' };
  const esc = window.escapeHtml || ((s) => String(s || ''));
  const titleHtml = formatearTextoConLatex(item.title || '');
  const contentHtml = formatearTextoConLatex(item.contentHtml || '');

  container.innerHTML = `
    <div class="w-full max-w-3xl mx-auto px-4 sm:px-6 pt-3 sm:pt-5 pb-32 space-y-5 animate-fade-in">
      <!-- Barra superior Focus Mode -->
      <div class="sticky top-0 z-30 -mx-4 px-4 sm:mx-0 sm:px-0 py-2.5 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onclick="volverAlPlanDeUnidad()"
            title="Volver al plan de unidad"
            class="w-9 h-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white shrink-0"
          >
            ${_uiIcon('close', 'w-4 h-4')}
          </button>
          <div class="min-w-0">
            <div class="text-xs text-slate-500 dark:text-slate-400 truncate">
              ${esc(materia.nombre)} · Unidad ${unidad.numero}
            </div>
            <div class="text-xs font-semibold text-sky-700 dark:text-sky-400">
              ${esc(item.codeLabel || 'Teoría previa')}
            </div>
          </div>
        </div>

        <button
          type="button"
          onclick="abrirApuntesEnSeccion('${esc(item.manualSectionId || '')}')"
          class="q-btn q-btn-secondary py-1.5 px-3 text-xs shrink-0"
        >
          ${_uiIcon('file', 'w-3.5 h-3.5')}
          <span class="sm:hidden">Apuntes</span>
          <span class="hidden sm:inline">Ver en apuntes</span>
        </button>
      </div>

      <!-- Tarjeta Teórica -->
      <article class="p-4 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4 min-w-0 overflow-hidden">
        <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-700 dark:text-sky-300 text-xs font-medium">
          ${_uiIcon('book', 'w-3.5 h-3.5')}
          <span>Desarrollo teórico de la unidad</span>
        </div>

        <h1 class="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          ${titleHtml}
        </h1>

        <div class="teoria-rich-content text-sm text-slate-700 dark:text-slate-300 leading-relaxed space-y-3">
          ${contentHtml}
        </div>
      </article>
    </div>

    <!-- Barra inferior fija de confirmación -->
    <div class="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 px-4 pt-3 q-safe-bottom">
      <div class="max-w-3xl mx-auto flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2">
        <button type="button" onclick="volverAlPlanDeUnidad()" class="hidden sm:inline-flex q-btn q-btn-secondary text-xs">
          Volver a la unidad
        </button>
        <button type="button" onclick="completarTarjetaTeorica()" class="q-btn q-btn-primary text-xs sm:text-sm w-full sm:w-auto min-h-[44px] justify-center">
          <span>${
            item.nextItemKind === 'exercise'
              ? 'Marcar como leído y pasar a la práctica'
              : (item.nextItemKind === 'theory'
                ? 'Marcar como leído y continuar'
                : 'Marcar como leído y volver a la unidad')
          }</span>
          ${_uiIcon('arrowRight', 'w-4 h-4')}
        </button>
      </div>
    </div>
  `;

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function completarTarjetaTeorica() {
  const item = AppState.tarjetaTeoricaActual;
  if (!item) {
    volverAlPlanDeUnidad();
    return;
  }

  if (window.SequenceEngine) {
    AppState.progresoUsuario = window.SequenceEngine.markTheoryRead(AppState.progresoUsuario, item.id);
    guardarProgreso();
  }

  if (window.SequenceEngine) {
    const seq = window.SequenceEngine.getUnitSequenceWithStatus(
      AppState.materiaSeleccionada,
      AppState.temaSeleccionado,
      AppState.progresoUsuario
    );
    const updatedItem = seq.find((it) => it.id === item.id);
    const targetId = (updatedItem && updatedItem.nextItemId) || item.nextItemId;
    if (targetId) {
      const nextItem = seq.find((it) => it.id === targetId);
      if (nextItem && nextItem.accessible) {
        abrirItemSecuencia(AppState.materiaSeleccionada, AppState.temaSeleccionado, nextItem.id);
        return;
      }
    }
  }

  volverAlPlanDeUnidad();
}

function repasarTeoriaDesdeEjercicio() {
  const banco = getBancoEjerciciosActual();
  const ej = banco.find((e) => e.id === AppState.ejercicioActualId);
  if (!ej || !window.SequenceEngine) {
    abrirVistaTeoria();
    return;
  }
  const seq = window.SequenceEngine.getUnitSequenceWithStatus(
    AppState.materiaSeleccionada,
    ej.categoria || AppState.temaSeleccionado,
    AppState.progresoUsuario
  );
  const exItem = seq.find((it) => it.kind === 'exercise' && it.ejercicioId === ej.id);
  const linkedTheory = (exItem && exItem.linkedTheoryId && seq.find((it) => it.id === exItem.linkedTheoryId))
    || seq.find((it) => it.kind === 'theory' && (it.linkedExerciseId === ej.id || (Array.isArray(it.linkedExerciseIds) && it.linkedExerciseIds.includes(ej.id))));
  if (linkedTheory) {
    abrirTarjetaTeorica(linkedTheory);
    return;
  }
  abrirVistaTeoria();
}

// Abrir directo los apuntes de cátedra de una materia desde el portal
async function abrirTeoriaDeMateria(materiaId) {
  await abrirMateria(materiaId, null, 'apuntes');
}

// Volver al Inicio principal de la plataforma
function volverAMaterias(opts = {}) {
  if (!window.AuthUI || !window.AuthUI.currentProfile) {
    if (window.AuthUI) window.AuthUI.renderAuthView();
    return;
  }

  AppState.vistaActual = 'materias';
  AppState.tarjetaTeoricaActual = null;
  toggleListaEjerciciosMovil(false);

  if (window.location.hash !== '#materias') {
    window.location.hash = 'materias';
  }

  window.AuthUI.ocultarTodasLasVistas();
  window.AuthUI.setFocusMode(false);
  window.AuthUI.renderNavigation(opts && opts.navTab ? opts.navTab : 'home');

  const vistaSeleccion = document.getElementById('vista-seleccion-materias');
  if (vistaSeleccion) vistaSeleccion.classList.remove('hidden');

  document.title = 'Qbik · Cátedra Electrónica UNLaM';
  renderizarGridMaterias();

  if (opts && opts.scrollToGrid) {
    const grid = document.getElementById('grid-materias-cards');
    if (grid) {
      grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Cambiar a la pestaña de Apuntes dentro de la vista unificada de la materia
function abrirVistaTeoria(skipScrollTop = false) {
  if (!window.AuthUI || !window.AuthUI.currentProfile) {
    if (window.AuthUI) window.AuthUI.renderAuthView();
    return;
  }

  AppState.vistaActual = 'plan-unidad';
  AppState.tabMateria = 'apuntes';
  AppState.tarjetaTeoricaActual = null;
  toggleListaEjerciciosMovil(false);

  window.AuthUI.ocultarTodasLasVistas();
  window.AuthUI.setFocusMode(false);
  window.AuthUI.renderNavigation('subjects');

  const vistaPlan = document.getElementById('vista-plan-unidad');
  if (vistaPlan) vistaPlan.classList.remove('hidden');

  _syncMateriaHash();
  renderizarPlanUnidad();
  if (!skipScrollTop) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

// Saltar desde una tarjeta teórica a su sección dentro de la pestaña Apuntes
function abrirApuntesEnSeccion(sectionId) {
  AppState.apunteTodasUnidades = false;
  abrirVistaTeoria(true);
  if (!sectionId) return;
  setTimeout(() => {
    const el = document.getElementById(`seccion-${sectionId}`) || document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      el.classList.add('ring-2', 'ring-sky-500', 'transition-all');
      setTimeout(() => el.classList.remove('ring-2', 'ring-sky-500'), 2500);
    }
  }, 80);
}

// Alias de retrocompatibilidad
function abrirCompendioTeoria() {
  abrirVistaTeoria();
}

// Volver al Plan de unidad dentro de la misma vista unificada
function volverAEjercicios() {
  AppState.tabMateria = 'plan';
  AppState.apunteTodasUnidades = false;
  volverAlPlanDeUnidad();
}

// Lanzar cuadro de diálogo de impresión para generar PDF de los apuntes
function imprimirCompendioPDF() {
  window.print();
}

// Filtrar ejercicios de una unidad específica y permanecer en Plan de unidad
function filtrarUnidad(unidadId) {
  AppState.tabMateria = 'plan';
  AppState.apunteTodasUnidades = false;
  seleccionarUnidadEnPlan(unidadId);
  volverAlPlanDeUnidad();
}

// Navegar directamente a una sección teórica específica de cualquier materia
async function navegarASeccionTeorica(materiaId, seccionOUnidadId) {
  if (!window.AuthUI || !window.AuthUI.currentProfile) {
    if (window.AuthUI) window.AuthUI.renderAuthView();
    return;
  }
  if (!window.AuthUI.tieneAccesoAMateria(materiaId)) {
    if (window.GamificationUI) {
      window.GamificationUI.showToast({
        iconName: 'lock',
        title: 'Materia no habilitada',
        subtitle: 'No tenés acceso a esta asignatura.',
        tone: 'rose'
      });
    }
    return;
  }

  let matchingUnitId = null;
  const manual = typeof MANUALES_TEORIA !== 'undefined' ? MANUALES_TEORIA[materiaId] : null;
  if (manual && Array.isArray(manual.unidades)) {
    const byUnit = manual.unidades.find((u) => u.id === seccionOUnidadId);
    if (byUnit) {
      matchingUnitId = byUnit.id;
    } else {
      const bySec = manual.unidades.find((u) =>
        Array.isArray(u.secciones) && u.secciones.some((s) => s.id === seccionOUnidadId)
      );
      if (bySec) matchingUnitId = bySec.id;
    }
  }

  await abrirMateria(materiaId, matchingUnitId, 'apuntes');
  if (!matchingUnitId) {
    AppState.apunteTodasUnidades = true;
    renderizarPlanUnidad();
  }

  // Scroll suave al elemento objetivo dentro de #vista-plan-unidad
  setTimeout(() => {
    const el = document.getElementById(seccionOUnidadId)
      || document.getElementById(`seccion-${seccionOUnidadId}`)
      || document.getElementById(`apunte-unidad-${seccionOUnidadId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      el.classList.add('ring-2', 'ring-sky-500', 'transition-all');
      setTimeout(() => {
        el.classList.remove('ring-2', 'ring-sky-500');
      }, 3000);
    }
  }, 120);
}

// Compatibilidad
function cambiarMateria(materiaId) {
  abrirMateria(materiaId);
}

// Alternar cajón / drawer del índice de ejercicios (escritorio y móvil)
function toggleListaEjerciciosMovil(forzarEstado) {
  const columna = document.getElementById('columna-lista-ejercicios');
  const backdrop = document.getElementById('backdrop-lista-ejercicios');
  const icono = document.getElementById('icono-desplegable-movil');
  if (!columna) return;

  const nuevoEstado = forzarEstado !== undefined ? forzarEstado : !AppState.listaEjerciciosMovilAbierta;
  AppState.listaEjerciciosMovilAbierta = nuevoEstado;

  if (nuevoEstado) {
    columna.classList.remove('hidden');
    if (backdrop) backdrop.classList.remove('hidden');
    if (icono) icono.innerText = 'Cerrar ▴';
    const inputBuscar = document.getElementById('busqueda-ejercicios');
    if (inputBuscar && window.innerWidth >= 768) {
      setTimeout(() => inputBuscar.focus(), 60);
    }
  } else {
    columna.classList.add('hidden');
    if (backdrop) backdrop.classList.add('hidden');
    if (icono) icono.innerText = 'Índice ▾';
  }
}

// Navegación rápida entre ejercicios anterior/siguiente para móvil y atajos
function navegarEjercicioRelativo(delta) {
  const banco = getBancoEjerciciosActual();
  if (!banco || banco.length === 0) return;

  const ejerciciosDisponibles = AppState.temaSeleccionado === 'todos'
    ? banco
    : banco.filter(e => e.categoria === AppState.temaSeleccionado);

  const lista = ejerciciosDisponibles.length > 0 ? ejerciciosDisponibles : banco;
  const indexActual = lista.findIndex(e => e.id === AppState.ejercicioActualId);

  let siguienteIndex = indexActual + delta;
  if (siguienteIndex < 0) {
    siguienteIndex = lista.length - 1;
  } else if (siguienteIndex >= lista.length) {
    siguienteIndex = 0;
  }

  const siguienteEjercicio = lista[siguienteIndex];
  if (siguienteEjercicio) {
    seleccionarEjercicio(siguienteEjercicio.id);
  }
}

// Actualizar textos e íconos del header según la materia activa
function actualizarUIHeaderMateria() {
  const materia = getMateriaConfig();

  const iconoBox = document.getElementById('materia-icono-box');
  if (iconoBox) {
    iconoBox.innerText = materia.icono;
    iconoBox.className = 'w-7 h-7 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-sm text-slate-300 select-none shrink-0';
  }

  const nombreHeader = document.getElementById('materia-nombre-header');
  if (nombreHeader) {
    nombreHeader.innerText = materia.nombre;
  }

  const subtitulo = document.getElementById('materia-subtitulo');
  if (subtitulo) subtitulo.innerText = materia.subtitulo || materia.descripcion;

  const badgeRevision = document.getElementById('materia-badge-revision');
  if (badgeRevision) {
    if (materia.advertencia) {
      badgeRevision.classList.remove('hidden');
      badgeRevision.title = materia.advertencia;
    } else {
      badgeRevision.classList.add('hidden');
    }
  }

  const badge = document.getElementById('materia-badge');
  if (badge) {
    badge.innerText = `[${materia.codigo}]`;
  }

  document.title = `${materia.nombre} - Ejercicios Guiados Paso a Paso`;
}

// Renderizar dinámicamente los botones de filtrado de unidades según la materia actual
function renderizarFiltrosUnidades() {
  const container = document.getElementById('contenedor-filtros-unidades');
  if (!container) return;

  const materia = getMateriaConfig();
  const unidades = materia.unidades || [];

  let html = '';

  unidades.forEach(u => {
    const esActivo = AppState.temaSeleccionado === u.id;
    html += `
      <button 
        onclick="cambiarTema('${u.id}')"
        data-tema="${u.id}"
        class="px-2.5 py-1 text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap ${
          esActivo 
            ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-white border border-slate-900 dark:border-slate-600 shadow-sm' 
            : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200 border border-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-200 dark:border-slate-800 dark:hover:border-slate-700'
        }"
      >
        <span>${u.icono}</span>
        <span>${u.titulo}</span>
      </button>
    `;
  });

  const todosActivo = AppState.temaSeleccionado === 'todos';
  html += `
    <button 
      onclick="cambiarTema('todos')"
      data-tema="todos"
      class="px-2.5 py-1 text-xs font-medium rounded-lg transition-colors flex items-center gap-1 whitespace-nowrap ${
        todosActivo 
          ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-white border border-slate-900 dark:border-slate-600 shadow-sm' 
          : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200 border border-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-200 dark:border-slate-800 dark:hover:border-slate-700'
      }"
    >
      <span>Todas las unidades</span>
    </button>
  `;

  container.innerHTML = html;
}

// Configurar escuchadores de eventos generales
function configurarEventosUI() {
  // Botón para reiniciar progreso
  const btnReiniciar = document.getElementById('btn-reiniciar-progreso');
  if (btnReiniciar) {
    btnReiniciar.addEventListener('click', () => {
      const materia = getMateriaConfig();
      if (confirm(`¿Deseas reiniciar tu progreso en ${materia.nombre}?`)) {
        AppState.progresoUsuario = {};
        AppState.pistasReveladasPorPaso = {};
        AppState.solucionReveladaPorPaso = {};
        guardarProgreso();
        renderizarListaEjercicios();
        if (AppState.ejercicioActualId) {
          seleccionarEjercicio(AppState.ejercicioActualId);
        }
        actualizarEstadisticasGenerales();
      }
    });
  }

  // Cerrar drawer o modales con Escape
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (AppState.listaEjerciciosMovilAbierta) {
        toggleListaEjerciciosMovil(false);
      }
      const modalFelicitaciones = document.getElementById('modal-felicitaciones');
      if (modalFelicitaciones && !modalFelicitaciones.classList.contains('hidden')) {
        cerrarModalFelicitaciones();
      }
      const modalCodigo = document.getElementById('modal-codigo-curso');
      if (modalCodigo && !modalCodigo.classList.contains('hidden') && window.AuthUI) {
        window.AuthUI.cerrarModalCodigoCurso();
      }
      if (window.AdminUI && window.AdminUI._editingUserId) {
        window.AdminUI.cerrarModalUsuario();
      }
    }
  });
}

// Alternar colapso de una unidad en la lista lateral
function toggleColapsoUnidad(unidadId) {
  AppState.unidadesColapsadas[unidadId] = !AppState.unidadesColapsadas[unidadId];
  renderizarListaEjercicios();
}

// Cambiar filtro de categoría / unidad
function cambiarTema(tema) {
  AppState.temaSeleccionado = tema;

  renderizarFiltrosUnidades();

  const materia = getMateriaConfig();
  const banco = getBancoEjerciciosActual();

  // Si el ejercicio actual no pertenece a la unidad seleccionada (y no es 'todos'), seleccionar el primero de la unidad
  if (tema !== 'todos') {
    const ejercicioActual = banco.find(e => e.id === AppState.ejercicioActualId);
    if (!ejercicioActual || ejercicioActual.categoria !== tema) {
      const primerEjercicioUnidad = banco.find(e => e.categoria === tema);
      if (primerEjercicioUnidad) {
        seleccionarEjercicio(primerEjercicioUnidad.id);
      }
    }
  }

  // Actualizar badge indicador en el panel lateral
  const badge = document.getElementById('unidad-filtro-badge');
  if (badge) {
    const unidadConfig = (materia.unidades || []).find(u => u.id === tema);
    badge.innerText = unidadConfig ? `Unidad ${unidadConfig.numero}` : 'Todas las unidades';
  }

  renderizarListaEjercicios();
}

// Filtrar por término de búsqueda en tiempo real
function filtrarPorTexto(texto) {
  AppState.textoBusqueda = (texto || '').trim().toLowerCase();
  renderizarListaEjercicios();
}

// Renderizar la lista lateral de ejercicios agrupada por Unidades
function renderizarListaEjercicios() {
  const container = document.getElementById('lista-ejercicios');
  if (!container) return;

  const materia = getMateriaConfig();
  const banco = getBancoEjerciciosActual();
  const unidades = materia.unidades || [];

  // Determinar qué unidades mostrar
  const unidadesAMostrar = AppState.temaSeleccionado === 'todos'
    ? unidades
    : unidades.filter((u) => u.id === AppState.temaSeleccionado);

  let htmlTotal = '';
  let totalEjerciciosCoincidentes = 0;

  unidadesAMostrar.forEach((unidad) => {
    const seq = window.SequenceEngine
      ? window.SequenceEngine.getUnitSequenceWithStatus(materia.id, unidad.id, AppState.progresoUsuario)
      : [];
    const exStatusMap = {};
    seq.forEach((it) => {
      if (it.kind === 'exercise') exStatusMap[it.ejercicioId] = it;
    });

    let ejerciciosDeUnidad = banco.filter((ej) => ej.categoria === unidad.id);
    if (AppState.textoBusqueda) {
      const q = AppState.textoBusqueda;
      ejerciciosDeUnidad = ejerciciosDeUnidad.filter((ej) =>
        ej.titulo.toLowerCase().includes(q) ||
        ej.enunciado.toLowerCase().includes(q) ||
        ej.dificultad.toLowerCase().includes(q) ||
        ej.id.toLowerCase().includes(q)
      );
    }

    if (ejerciciosDeUnidad.length === 0 && AppState.textoBusqueda) return;
    totalEjerciciosCoincidentes += ejerciciosDeUnidad.length;

    const totalEjerciciosUnidad = banco.filter((ej) => ej.categoria === unidad.id).length;
    let completadosUnidad = 0;
    banco.filter((ej) => ej.categoria === unidad.id).forEach((ej) => {
      const prog = AppState.progresoUsuario[ej.id];
      if (prog && prog.pasosCompletados && prog.pasosCompletados.length === ej.pasos.length) {
        completadosUnidad++;
      }
    });

    const estaColapsada = !!AppState.unidadesColapsadas[unidad.id];

    htmlTotal += `
      <div class="mb-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div
          onclick="toggleColapsoUnidad('${unidad.id}')"
          class="p-2.5 bg-slate-100 hover:bg-slate-200/70 dark:bg-slate-800/70 dark:hover:bg-slate-800 cursor-pointer flex items-center justify-between border-b border-slate-200 dark:border-slate-800 transition-colors select-none"
        >
          <span class="font-semibold text-xs text-slate-800 dark:text-slate-200">
            Unidad ${unidad.numero} · ${unidad.titulo}
          </span>
          <div class="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono">
            <span>${completadosUnidad}/${totalEjerciciosUnidad}</span>
            ${_uiIcon(estaColapsada ? 'chevronDown' : 'chevronRight', 'w-3.5 h-3.5')}
          </div>
        </div>

        <div class="p-1.5 space-y-1 ${estaColapsada ? 'hidden' : 'block'}">
          ${ejerciciosDeUnidad.map((ej, idx) => {
            const esSeleccionado = ej.id === AppState.ejercicioActualId;
            const datosProgreso = AppState.progresoUsuario[ej.id] || { pasosCompletados: [] };
            const completado = datosProgreso.pasosCompletados.length === ej.pasos.length;
            const pasosHechos = datosProgreso.pasosCompletados.length;
            const totalPasos = ej.pasos.length;
            const seqItem = exStatusMap[ej.id];
            const locked = seqItem ? !seqItem.accessible : false;
            const numeroItem = `${unidad.numero}.${idx + 1}`;

            return `
              <div
                ${!locked ? `onclick="seleccionarEjercicio('${ej.id}')"` : ''}
                class="exercise-item p-2.5 rounded-lg border transition-colors ${
                  locked
                    ? 'opacity-60 cursor-not-allowed bg-slate-100/70 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                    : esSeleccionado
                    ? 'cursor-pointer bg-emerald-500/10 border-emerald-500/40 text-slate-950 dark:text-white font-medium'
                    : 'cursor-pointer bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }"
              >
                <div class="flex items-center justify-between gap-2 mb-0.5">
                  <span class="font-mono text-xs font-semibold ${esSeleccionado ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}">
                    Ej. ${numeroItem}
                  </span>
                  ${locked
                    ? `<span class="text-slate-400">${_uiIcon('lock', 'w-3.5 h-3.5')}</span>`
                    : (completado
                      ? `<span class="text-emerald-600 dark:text-emerald-400">${_uiIcon('check', 'w-3.5 h-3.5')}</span>`
                      : `<span class="text-[10px] text-slate-400 font-mono">${pasosHechos}/${totalPasos}</span>`)
                  }
                </div>
                <h5 class="text-xs text-slate-800 dark:text-slate-200 line-clamp-1 font-normal">
                  ${formatearTextoConLatex(ej.titulo)}
                </h5>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  });

  if (!htmlTotal || totalEjerciciosCoincidentes === 0) {
    container.innerHTML = `<div class="p-6 text-center text-slate-400 text-xs">No se encontraron ejercicios con ese criterio en esta materia.</div>`;
    return;
  }

  container.innerHTML = htmlTotal;
}

// Seleccionar un ejercicio y preparar la vista
function seleccionarEjercicio(id) {
  AppState.ejercicioActualId = id;
  AppState.teoriaAbierta = false;
  AppState.solucionReveladaPorPaso = {};
  AppState.feedbackPasoActual = null;

  const banco = getBancoEjerciciosActual();
  const ejercicio = banco.find(e => e.id === id);
  if (!ejercicio) return;

  const datosProgreso = AppState.progresoUsuario[id] || { pasosCompletados: [] };

  let primerPasoIncompleto = ejercicio.pasos.findIndex(p => !datosProgreso.pasosCompletados.includes(p.id));
  if (primerPasoIncompleto === -1) {
    primerPasoIncompleto = 0;
  }
  AppState.pasoActualIndex = primerPasoIncompleto;
  AppState.unidadesColapsadas[ejercicio.categoria] = false;

  const labelMovil = document.getElementById('label-ejercicio-movil');
  if (labelMovil) {
    const materia = getMateriaConfig();
    const unidad = (materia.unidades || []).find(u => u.id === ejercicio.categoria);
    const numUnidad = unidad ? unidad.numero : '1';
    const indexEnUnidad = (banco.filter(e => e.categoria === ejercicio.categoria).findIndex(e => e.id === ejercicio.id) + 1);
    const tituloPlano = (ejercicio.titulo || '').replace(/<[^>]*>?/gm, '').replace(/\$/g, '');
    labelMovil.innerText = `Ej. ${numUnidad}.${indexEnUnidad} - ${tituloPlano.slice(0, 24)}...`;
  }

  if (AppState.listaEjerciciosMovilAbierta) {
    toggleListaEjerciciosMovil(false);
  }

  renderizarListaEjercicios();
  renderizarDetalleEjercicio();
}

// Renderizar el ejercicio en Focus Mode Split View + Sticky Validation Footer
function renderizarDetalleEjercicio() {
  const banco = getBancoEjerciciosActual();
  const ejercicio = banco.find(e => e.id === AppState.ejercicioActualId);
  const container = document.getElementById('vista-ejercicio');
  if (!ejercicio || !container) return;

  const materia = getMateriaConfig();
  const datosProgreso = AppState.progresoUsuario[ejercicio.id] || { pasosCompletados: [] };
  const totalPasos = ejercicio.pasos.length;
  const pasoActual = ejercicio.pasos[AppState.pasoActualIndex];
  const yaCompletadoEstePaso = datosProgreso.pasosCompletados.includes(pasoActual.id);
  const ejercicioCompletado = datosProgreso.pasosCompletados.length === totalPasos;

  const clavePaso = `${ejercicio.id}_${pasoActual.id}`;
  const pistasUsadas = AppState.pistasReveladasPorPaso[clavePaso] || 0;
  const solucionRevelada = !!AppState.solucionReveladaPorPaso[clavePaso];

  const configUnidad = (materia.unidades || []).find(u => u.id === ejercicio.categoria) || {
    numero: 1,
    titulo: 'Unidad de Estudio'
  };
  const indiceEnUnidad = banco.filter(e => e.categoria === ejercicio.categoria).findIndex(e => e.id === ejercicio.id);
  const numeroEjercicio = `${configUnidad.numero}.${indiceEnUnidad !== -1 ? indiceEnUnidad + 1 : 1}`;
  const datosArray = Array.isArray(ejercicio.datos)
    ? ejercicio.datos
    : Object.entries(ejercicio.datos || {}).map(([clave, valor]) => ({ clave, valor }));

  const esc = window.escapeHtml || ((s) => String(s || ''));
  const fb = AppState.feedbackPasoActual;

  let footerBg = 'bg-white/95 dark:bg-slate-950/95 border-slate-200 dark:border-slate-800';
  let feedbackText = '<span class="text-xs text-slate-500 dark:text-slate-400">Ingresá el resultado numérico del paso y presioná Comprobar.</span>';
  if (fb && fb.tone === 'success') {
    footerBg = 'bg-emerald-50/95 dark:bg-emerald-950/80 border-emerald-500/35';
    feedbackText = `<div class="text-xs sm:text-sm font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-2">${_uiIcon('check', 'w-4 h-4 shrink-0')}<span>${fb.html}</span></div>`;
  } else if (fb && fb.tone === 'error') {
    footerBg = 'bg-rose-50/95 dark:bg-rose-950/80 border-rose-500/35';
    feedbackText = `<div class="text-xs sm:text-sm font-medium text-rose-700 dark:text-rose-300 flex items-center gap-2">${_uiIcon('alert', 'w-4 h-4 shrink-0')}<span>${fb.html}</span></div>`;
  } else if (fb && fb.tone === 'warn') {
    footerBg = 'bg-amber-50/95 dark:bg-amber-950/80 border-amber-500/35';
    feedbackText = `<div class="text-xs sm:text-sm font-medium text-amber-700 dark:text-amber-300 flex items-center gap-2">${_uiIcon('alert', 'w-4 h-4 shrink-0')}<span>${fb.html}</span></div>`;
  } else if (yaCompletadoEstePaso) {
    footerBg = 'bg-emerald-50/90 dark:bg-emerald-950/60 border-emerald-500/30';
    feedbackText = `<div class="text-xs sm:text-sm font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-2">${_uiIcon('check', 'w-4 h-4 shrink-0')}<span>Paso validado correctamente.</span></div>`;
  }

  container.innerHTML = `
    <div class="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-3 sm:pt-5 pb-40 sm:pb-32 space-y-4 sm:space-y-5 animate-fade-in">
      <!-- Barra superior de Focus Mode -->
      <div class="sticky top-0 z-30 -mx-4 px-4 sm:mx-0 sm:px-0 py-2.5 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div class="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 sm:flex-initial">
          <button
            type="button"
            onclick="volverAlPlanDeUnidad()"
            title="Volver al plan de unidad"
            class="w-9 h-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white shrink-0"
          >
            ${_uiIcon('close', 'w-4 h-4')}
          </button>
          <div class="min-w-0">
            <div class="text-xs text-slate-500 dark:text-slate-400 truncate">
              ${esc(materia.nombre)} · Unidad ${configUnidad.numero}
            </div>
            <div class="text-xs font-mono font-semibold text-slate-800 dark:text-slate-200 truncate">
              Problema ${numeroEjercicio} · ${esc(ejercicio.dificultad || '')}
              ${ejercicioCompletado ? '<span class="ml-1.5 text-emerald-600 dark:text-emerald-400">· Resuelto</span>' : ''}
            </div>
          </div>
        </div>

        <!-- Barra segmentada de pasos -->
        <div class="order-3 sm:order-none w-full sm:w-auto sm:flex-1 sm:max-w-xs flex items-center gap-1.5 pt-0.5 sm:pt-0 sm:px-2">
          ${ejercicio.pasos.map((p, idx) => {
            const pasoCompletado = datosProgreso.pasosCompletados.includes(p.id);
            const esActivo = idx === AppState.pasoActualIndex;
            return `
              <button
                type="button"
                onclick="cambiarPaso(${idx})"
                title="Paso ${idx + 1}"
                class="h-2 flex-1 rounded-full transition-colors ${
                  pasoCompletado
                    ? 'bg-emerald-500'
                    : esActivo
                    ? 'bg-sky-500'
                    : 'bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700'
                }"
              ></button>
            `;
          }).join('')}
        </div>

        <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onclick="repasarTeoriaDesdeEjercicio()"
            class="q-btn q-btn-secondary py-1.5 px-2.5 sm:px-3 text-xs"
            title="Repasar teoría"
          >
            ${_uiIcon('book', 'w-3.5 h-3.5')}
            <span class="hidden sm:inline">Repasar teoría</span>
            <span class="sm:hidden">Teoría</span>
          </button>
          <button
            type="button"
            onclick="toggleListaEjerciciosMovil()"
            class="q-btn q-btn-secondary py-1.5 px-2.5 sm:px-3 text-xs"
          >
            <span>Índice</span>
          </button>
        </div>
      </div>

      <!-- Banner de rescate si corresponde -->
      <div id="gamification-rescue-exercise-banner" class="hidden"></div>

      <!-- Split View: Enunciado + Circuito vs Consigna activa -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        <!-- Columna izquierda -->
        <div class="lg:col-span-6 space-y-4 min-w-0">
          <div class="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <h1 class="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              ${formatearTextoConLatex(ejercicio.titulo)}
            </h1>
            <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              ${formatearTextoConLatex(ejercicio.enunciado)}
            </p>
          </div>

          ${ejercicio.circuitoSvg ? `
            <div class="p-3 sm:p-4 rounded-2xl bg-white border border-slate-200 dark:border-slate-800 flex items-center justify-center overflow-x-auto shadow-xs">
              ${ejercicio.circuitoSvg}
            </div>
          ` : ''}

          ${datosArray.length > 0 ? `
            <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div class="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">Datos del circuito</div>
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-mono">
                ${datosArray.map(d => `
                  <div class="px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 min-w-0 break-words">
                    <span class="text-slate-500 dark:text-slate-400">${renderLatex(d.clave)} = </span>
                    <span class="text-slate-900 dark:text-white font-semibold">${formatearTextoConLatex(d.valor)}</span>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>

        <!-- Columna derecha -->
        <div class="lg:col-span-6 space-y-4 min-w-0">
          <div class="p-4 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div class="flex items-center justify-between text-xs font-mono">
              <span class="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                Paso ${AppState.pasoActualIndex + 1} de ${totalPasos}
              </span>
              <div class="flex items-center gap-1">
                ${ejercicio.pasos.map((p, idx) => {
                  const done = datosProgreso.pasosCompletados.includes(p.id);
                  const active = idx === AppState.pasoActualIndex;
                  return `
                    <button
                      type="button"
                      onclick="cambiarPaso(${idx})"
                      class="w-7 h-7 rounded-lg text-xs font-mono transition-colors ${
                        active
                          ? 'bg-emerald-600 text-white font-bold'
                          : done
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      }"
                    >
                      ${idx + 1}
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <h2 class="text-base sm:text-lg font-semibold text-slate-900 dark:text-white leading-snug">
              ${formatearTextoConLatex(pasoActual.pregunta)}
            </h2>

            <div class="space-y-2">
              <label class="block text-xs font-medium text-slate-500 dark:text-slate-400">Tu respuesta numérica</label>
              <div class="relative">
                <input
                  type="text"
                  id="input-respuesta"
                  inputmode="decimal"
                  enterkeyhint="done"
                  autocomplete="off"
                  placeholder="Ej: 12.5"
                  value="${yaCompletadoEstePaso ? (pasoActual.valorEsperado !== undefined ? pasoActual.valorEsperado : pasoActual.solucion) : ''}"
                  ${yaCompletadoEstePaso ? 'disabled' : ''}
                  onkeypress="if(event.key === 'Enter') verificarRespuesta('${pasoActual.id}')"
                  class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-emerald-500 rounded-xl pl-4 pr-16 py-3 text-slate-900 dark:text-white font-mono text-base focus:outline-none transition-colors"
                />
                <span class="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 font-mono text-sm">
                  ${pasoActual.unidad}
                </span>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-4 text-xs pt-1 text-slate-600 dark:text-slate-400">
              ${pistasUsadas < pasoActual.pistas.length && !yaCompletadoEstePaso ? `
                <button
                  type="button"
                  onclick="revelarSiguientePista('${ejercicio.id}', '${pasoActual.id}')"
                  class="text-amber-600 dark:text-amber-400 hover:underline font-medium inline-flex items-center gap-1.5"
                >
                  ${_uiIcon('bulb', 'w-3.5 h-3.5')}
                  <span>Pedir pista (${pistasUsadas + 1}/${pasoActual.pistas.length})</span>
                </button>
              ` : (pasoActual.pistas.length > 0 ? `<span class="text-slate-400 font-mono">${pistasUsadas}/${pasoActual.pistas.length} pistas usadas</span>` : '')}

              <button
                type="button"
                onclick="${solucionRevelada ? `ocultarSolucionPaso('${ejercicio.id}', '${pasoActual.id}')` : `revelarSolucionPaso('${ejercicio.id}', '${pasoActual.id}', ${yaCompletadoEstePaso})`}"
                class="hover:text-slate-950 dark:hover:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
              >
                ${_uiIcon('eye', 'w-3.5 h-3.5')}
                <span>${solucionRevelada ? 'Ocultar desarrollo' : (yaCompletadoEstePaso ? 'Ver desarrollo analítico' : 'Ver resolución guiada')}</span>
              </button>
            </div>

            ${pistasUsadas > 0 ? `
              <div class="space-y-2 pt-1">
                ${pasoActual.pistas.slice(0, pistasUsadas).map((pista, idx) => `
                  <div class="text-xs text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/30 border-l-2 border-amber-500 pl-3 py-2 leading-relaxed rounded-r-lg">
                    <span class="text-amber-700 dark:text-amber-400 font-mono block mb-0.5">Pista ${idx + 1}</span>
                    ${formatearTextoConLatex(pista)}
                  </div>
                `).join('')}
              </div>
            ` : ''}

            ${solucionRevelada ? `
              <div class="text-xs text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-950 border-l-2 border-slate-500 pl-3 py-2.5 leading-relaxed rounded-r-lg">
                <span class="text-slate-500 dark:text-slate-400 font-mono text-[11px] block mb-1">Desarrollo analítico</span>
                ${formatearTextoConLatex(pasoActual.explicacionPaso || pasoActual.explicacion)}
              </div>
            ` : ''}
          </div>
        </div>
      </div>

      <!-- Compatibilidad oculta con feedback-paso -->
      <div id="feedback-paso" class="hidden"></div>
    </div>

    <!-- Sticky Validation Footer -->
    <div class="fixed bottom-0 left-0 right-0 z-40 border-t backdrop-blur px-4 pt-3 q-safe-bottom transition-colors ${footerBg}">
      <div class="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <div class="min-w-0">${feedbackText}</div>
        <div class="flex items-center gap-2.5 shrink-0 w-full sm:w-auto justify-end">
          ${!yaCompletadoEstePaso ? `
            <button
              type="button"
              onclick="verificarRespuesta('${pasoActual.id}')"
              class="q-btn q-btn-primary text-xs sm:text-sm w-full sm:w-auto min-h-[44px] justify-center"
            >
              <span>Comprobar respuesta</span>
            </button>
          ` : `
            <button
              type="button"
              onclick="irAlSiguientePaso()"
              class="q-btn q-btn-success text-xs sm:text-sm w-full sm:w-auto min-h-[44px] justify-center"
            >
              <span>${AppState.pasoActualIndex < totalPasos - 1 ? 'Siguiente paso' : 'Finalizar ejercicio'}</span>
              ${_uiIcon('arrowRight', 'w-4 h-4')}
            </button>
          `}
        </div>
      </div>
    </div>
  `;

  try {
    if (typeof window.renderMathInElement === 'function') {
      window.renderMathInElement(container, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false }
        ],
        throwOnError: false
      });
    }
  } catch (e) {
    console.warn("renderMathInElement error:", e);
  }

  if (window.GamificationUI) {
    window.GamificationUI.renderRescueBannerEnEjercicio();
  }
}

// Cambiar de paso con el stepper
function cambiarPaso(index) {
  AppState.pasoActualIndex = index;
  AppState.feedbackPasoActual = null;
  renderizarDetalleEjercicio();
}

// Revelar la siguiente pista del paso
async function revelarSiguientePista(ejercicioId, pasoId) {
  const clave = `${ejercicioId}_${pasoId}`;
  const pistasActuales = AppState.pistasReveladasPorPaso[clave] || 0;
  AppState.pistasReveladasPorPaso[clave] = pistasActuales + 1;
  guardarProgreso();

  if (window.GamificationEngine && window.AuthUI && window.AuthUI.currentProfile) {
    const res = await window.GamificationEngine.registrarFalloOHelpEnRescate(window.AuthUI.currentProfile);
    if (res.reset) {
      window.AuthUI.currentProfile = res.profile;
      if (window.GamificationUI) {
        window.GamificationUI.actualizarHUD();
        window.GamificationUI.showToast({
          icon: '🆘',
          title: 'Rescate reiniciado a 0',
          subtitle: 'Pediste una pista durante una Misión de Rescate. Seguís teniendo tiempo para completarla.',
          tone: 'amber'
        });
      }
    }
  }

  renderizarDetalleEjercicio();
}

// Revelar la solución directa o justificación en pantalla (sin persistir en localStorage)
async function revelarSolucionPaso(ejercicioId, pasoId, yaCompletado) {
  if (yaCompletado || confirm('¿Deseas ver la explicación y respuesta de este paso? Intenta primero revisar las pistas si aún no las has leído todas.')) {
    const clave = `${ejercicioId}_${pasoId}`;
    AppState.solucionReveladaPorPaso[clave] = true;

    if (!yaCompletado) {
      AppState.solucionConsultadaAntesPorPaso[clave] = true;
      if (window.GamificationEngine && window.AuthUI && window.AuthUI.currentProfile) {
        const res = await window.GamificationEngine.registrarFalloOHelpEnRescate(window.AuthUI.currentProfile);
        if (res.reset) {
          window.AuthUI.currentProfile = res.profile;
          if (window.GamificationUI) {
            window.GamificationUI.actualizarHUD();
            window.GamificationUI.showToast({
              icon: '🆘',
              title: 'Rescate reiniciado a 0',
              subtitle: 'Se consultó la resolución durante la Misión de Rescate.',
              tone: 'amber'
            });
          }
        }
      }
    }

    renderizarDetalleEjercicio();
  }
}

// Ocultar el desarrollo paso a paso
function ocultarSolucionPaso(ejercicioId, pasoId) {
  const clave = `${ejercicioId}_${pasoId}`;
  AppState.solucionReveladaPorPaso[clave] = false;
  renderizarDetalleEjercicio();
}

// Verificación matemática y numérica con tolerancia + Gamificación
async function verificarRespuesta(pasoId) {
  if (AppState._verificandoRespuesta) return;
  const input = document.getElementById('input-respuesta');
  const feedback = document.getElementById('feedback-paso');
  if (!input || !feedback) return;

  const valorTexto = input.value.trim().replace(',', '.');
  const valorIngresado = parseFloat(valorTexto);

  if (isNaN(valorIngresado)) {
    AppState.feedbackPasoActual = {
      tone: 'warn',
      html: 'Ingresá un valor numérico válido (por ejemplo: 12.5 o 0.05).'
    };
    renderizarDetalleEjercicio();
    return;
  }

  const banco = getBancoEjerciciosActual();
  const ejercicio = banco.find(e => e.id === AppState.ejercicioActualId);
  if (!ejercicio) return;
  const paso = ejercicio.pasos.find(p => p.id === pasoId);
  if (!paso) return;

  const esperado = (paso.valorEsperado !== undefined ? paso.valorEsperado : paso.solucion);
  const tolerancia = paso.tolerancia || 0.05; // Por defecto 5% de tolerancia
  const errorAbsoluto = Math.abs(valorIngresado - esperado);
  const margenPermitido = Math.max(Math.abs(esperado * tolerancia), 0.01);
  const clave = `${ejercicio.id}_${pasoId}`;

  if (
    AppState.progresoUsuario[ejercicio.id] &&
    Array.isArray(AppState.progresoUsuario[ejercicio.id].pasosCompletados) &&
    AppState.progresoUsuario[ejercicio.id].pasosCompletados.includes(pasoId)
  ) {
    return;
  }

  AppState._verificandoRespuesta = true;
  try {
    if (errorAbsoluto <= margenPermitido) {
    // ¡RESPUESTA CORRECTA!
    AppState.solucionReveladaPorPaso[clave] = true;

    if (!AppState.progresoUsuario[ejercicio.id]) {
      AppState.progresoUsuario[ejercicio.id] = { pasosCompletados: [] };
    }
    const ejercicioCompletadoAntes =
      AppState.progresoUsuario[ejercicio.id].pasosCompletados.length === ejercicio.pasos.length;

    if (!AppState.progresoUsuario[ejercicio.id].pasosCompletados.includes(pasoId)) {
      AppState.progresoUsuario[ejercicio.id].pasosCompletados.push(pasoId);
    }
    const ejercicioCompletadoAhora =
      AppState.progresoUsuario[ejercicio.id].pasosCompletados.length === ejercicio.pasos.length;

    guardarProgreso();

    // Procesar recompensas en Motor de Gamificación
    let rewardText = '';
    if (window.GamificationEngine && window.AuthUI && window.AuthUI.currentProfile) {
      try {
        const reward = await window.GamificationEngine.registrarPasoResuelto({
          profile: window.AuthUI.currentProfile,
          course: window.AuthUI.currentCourse,
          materiaId: AppState.materiaSeleccionada,
          ejercicio,
          paso,
          erroresEnPaso: AppState.intentosPorPaso[clave] || 0,
          pistasUsadas: AppState.pistasReveladasPorPaso[clave] || 0,
          solucionReveladaAntes: !!AppState.solucionConsultadaAntesPorPaso[clave],
          ejercicioCompletadoAntes,
          ejercicioCompletadoAhora
        });

        if (reward) {
          window.AuthUI.currentProfile = reward.profile;
          if (window.GamificationUI) {
            window.GamificationUI.actualizarHUD();
          }

          if (!reward.alreadyAwarded && reward.xpGained > 0) {
            rewardText = ` · <span class="text-amber-500 dark:text-amber-400 font-bold">+${reward.xpGained} XP</span>` +
              (reward.voltiosGained > 0 ? ` <span class="text-yellow-500">+${reward.voltiosGained}⚡</span>` : '');
          } else if (reward.alreadyAwarded) {
            rewardText = ` · <span class="text-slate-400">Repaso</span>`;
          }

          if (ejercicioCompletadoAhora && !ejercicioCompletadoAntes) {
            AppState.ultimoRewardEjercicio = reward;
          }

          if (window.GamificationUI) {
            if (reward.rescueCompletedNow) {
              window.GamificationUI.showToast({
                icon: '🦅',
                title: '¡Misión de Rescate Superada!',
                subtitle: `Recuperaste intacta tu racha de ${reward.rescueRestoredStreak} semana(s).`,
                tone: 'emerald',
                duration: 6000
              });
            }
            if (reward.streakGoalCompletedNow) {
              window.GamificationUI.showToast({
                icon: '🔥',
                title: '¡Meta semanal cumplida!',
                subtitle: `Tu racha semanal subió a ${reward.profile.streak_current} semana(s) (+100 XP · +30⚡).`,
                tone: 'amber',
                duration: 5500
              });
            }
            if (reward.challengeCompletedNow) {
              window.GamificationUI.showToast({
                icon: '🎯',
                title: '¡Desafío Semanal completado!',
                subtitle: 'Sumaste XP y Voltios extra para vos y tu curso.',
                tone: 'purple',
                duration: 5500
              });
            }
            if (reward.leveledUpTo) {
              window.GamificationUI.showToast({
                icon: reward.leveledUpTo.icono,
                title: `¡Nuevo Rango: ${reward.leveledUpTo.nombre}!`,
                subtitle: 'Tu desempeño en la cátedra sigue creciendo.',
                tone: 'blue',
                duration: 5500
              });
            }
            (reward.unlockedBadges || []).forEach((b) => {
              window.GamificationUI.showToast({
                icon: b.icono,
                title: `Insignia desbloqueada: ${b.nombre}`,
                subtitle: b.descripcion,
                tone: 'emerald',
                duration: 5000
              });
            });
          }
        }
      } catch (e) {
        console.warn('Error en motor de gamificación:', e);
      }
    }

    AppState.feedbackPasoActual = {
      tone: 'success',
      html: formatearTextoConLatex(`Correcto: $${valorIngresado}\\text{ ${paso.unidad}}$`) + rewardText
    };
    renderizarListaEjercicios();
    renderizarDetalleEjercicio();
    actualizarEstadisticasGenerales();

  } else {
    // Respuesta incorrecta: registrar intento y verificar Misión de Rescate
    AppState.intentosPorPaso[clave] = (AppState.intentosPorPaso[clave] || 0) + 1;

    let rescueResetNote = '';
    if (window.GamificationEngine && window.AuthUI && window.AuthUI.currentProfile) {
      const res = await window.GamificationEngine.registrarFalloOHelpEnRescate(window.AuthUI.currentProfile);
      if (res.reset) {
        window.AuthUI.currentProfile = res.profile;
        if (window.GamificationUI) window.GamificationUI.actualizarHUD();
        rescueResetNote = ' (Ventana de recuperación reiniciada a 0).';
      }
    }

    const ratio = valorIngresado / esperado;
    let orientacion = '';

    if (Math.abs(ratio - 1000) < 0.1 || Math.abs(ratio - 0.001) < 0.0001) {
      orientacion = ' Revisá las unidades (factor 1000).';
    } else if (valorIngresado * esperado < 0) {
      orientacion = ' Verificá el signo.';
    }

    AppState.feedbackPasoActual = {
      tone: 'error',
      html: formatearTextoConLatex(`El valor $${valorIngresado}\\text{ ${paso.unidad}}$ no coincide.${orientacion}${rescueResetNote}`)
    };
    renderizarDetalleEjercicio();
    }
  } finally {
    AppState._verificandoRespuesta = false;
  }
}

// Cerrar modal de felicitaciones
function cerrarModalFelicitaciones() {
  const modal = document.getElementById('modal-felicitaciones');
  if (modal) modal.classList.add('hidden');
  AppState.ultimoRewardEjercicio = null;
}

// Avanzar al siguiente ítem de la secuencia (teoría o ejercicio) o volver al plan de unidad
function avanzarDesdeModalFelicitaciones() {
  cerrarModalFelicitaciones();
  if (window.SequenceEngine) {
    const seq = window.SequenceEngine.getUnitSequenceWithStatus(
      AppState.materiaSeleccionada,
      AppState.temaSeleccionado,
      AppState.progresoUsuario
    );
    const currentIdx = seq.findIndex((it) => it.kind === 'exercise' && it.ejercicioId === AppState.ejercicioActualId);
    if (currentIdx !== -1 && currentIdx + 1 < seq.length) {
      const nextItem = seq[currentIdx + 1];
      if (nextItem.accessible) {
        abrirItemSecuencia(AppState.materiaSeleccionada, AppState.temaSeleccionado, nextItem.id);
        return;
      }
    }
  }
  volverAlPlanDeUnidad();
}

// Avanzar al siguiente paso del ejercicio o al siguiente ejercicio si se completó todo
function irAlSiguientePaso() {
  const banco = getBancoEjerciciosActual();
  const ejercicio = banco.find(e => e.id === AppState.ejercicioActualId);
  if (!ejercicio) return;

  if (AppState.pasoActualIndex < ejercicio.pasos.length - 1) {
    AppState.pasoActualIndex++;
    renderizarDetalleEjercicio();
  } else {
    // Se completó el último paso: mostrar modal de felicitación y preparar avance al siguiente ejercicio
    mostrarModalFelicitaciones(ejercicio);
  }
}

// Mostrar modal de felicitaciones al completar todos los pasos
function mostrarModalFelicitaciones(ejercicio) {
  const modal = document.getElementById('modal-felicitaciones');
  const texto = document.getElementById('modal-felicitaciones-texto');
  const xpBox = document.getElementById('modal-felicitaciones-xp');

  if (modal) {
    if (texto && ejercicio) {
      texto.innerText = `¡Excelente trabajo! Has resuelto correctamente todos los pasos de "${(ejercicio.titulo || 'este ejercicio').replace(/\$/g, '')}".`;
    }

    if (xpBox) {
      const reward = AppState.ultimoRewardEjercicio;
      if (reward && reward.breakdown && reward.breakdown.length > 0) {
        const esc = window.escapeHtml || ((s) => s);
        xpBox.classList.remove('hidden');
        xpBox.innerHTML = `
          <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2 text-xs font-mono">
            <div class="flex items-center justify-between font-bold text-slate-800 dark:text-slate-200 pb-1.5 border-b border-slate-200 dark:border-slate-800">
              <span>Recompensa obtenida</span>
              <span class="text-amber-600 dark:text-amber-400">+${reward.xpGained} XP · +${reward.voltiosGained}⚡</span>
            </div>
            <div class="space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
              ${reward.breakdown.map((item) => `
                <div class="flex items-center justify-between gap-2">
                  <span class="truncate font-sans">${esc(item.label)}</span>
                  <span class="shrink-0 text-emerald-600 dark:text-emerald-400">+${item.xp} XP${item.voltios ? ` +${item.voltios}⚡` : ''}</span>
                </div>
              `).join('')}
            </div>
          </div>
        `;
      } else {
        xpBox.classList.add('hidden');
        xpBox.innerHTML = '';
      }
    }

    modal.classList.remove('hidden');
  } else {
    // Respaldo con confirmación nativa si el modal HTML no estuviera presente
    if (confirm("🎉 ¡Felicitaciones! Has completado todos los pasos de este ejercicio.\n\n¿Deseas continuar con el siguiente ejercicio?")) {
      navegarEjercicioRelativo(1);
    }
  }
}

// Actualizar barra y contadores generales de progreso para la materia activa
function actualizarEstadisticasGenerales() {
  const banco = getBancoEjerciciosActual();
  const totalEjercicios = banco.length;
  let ejerciciosCompletos = 0;
  let pasosTotales = 0;
  let pasosCompletadosTotales = 0;

  banco.forEach(ej => {
    pasosTotales += ej.pasos.length;
    const prog = AppState.progresoUsuario[ej.id];
    if (prog && prog.pasosCompletados) {
      pasosCompletadosTotales += prog.pasosCompletados.length;
      if (prog.pasosCompletados.length === ej.pasos.length) {
        ejerciciosCompletos++;
      }
    }
  });

  const porcentajeGlobal = pasosTotales > 0 ? Math.round((pasosCompletadosTotales / pasosTotales) * 100) : 0;

  const elContador = document.getElementById('stats-ejercicios');
  const elBarra = document.getElementById('stats-barra-progreso');
  const elPorcentaje = document.getElementById('stats-porcentaje');

  if (elContador) elContador.innerText = `${ejerciciosCompletos}/${totalEjercicios} ej.`;
  if (elPorcentaje) elPorcentaje.innerText = `${porcentajeGlobal}%`;
  if (elBarra) elBarra.style.width = `${porcentajeGlobal}%`;
}
