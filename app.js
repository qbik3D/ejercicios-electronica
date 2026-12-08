/**
 * LÓGICA DE LA APLICACIÓN MULTI-MATERIA - CÁTEDRA INTERACTIVA
 * Soporta Electrónica I, Teoría de Circuitos III y nuevas materias de forma modular.
 */

// Estado global de la aplicación
const AppState = {
  vistaActual: 'materias', // 'auth' | 'materias' | 'ejercicios' | 'teoria' | 'gamificacion' | 'admin'
  materiaSeleccionada: 'electronica-1',
  temaSeleccionado: 'cc',
  textoBusqueda: '',
  teoriaAbierta: false,
  ejercicioActualId: null,
  pasoActualIndex: 0,
  unidadesColapsadas: {}, // { [unidadId]: boolean }
  pistasReveladasPorPaso: {}, // { [ejercicioId_pasoId]: numeroPistasMostradas }
  solucionReveladaPorPaso: {}, // { [ejercicioId_pasoId]: boolean } - Solo en memoria para la sesión activa
  intentosPorPaso: {}, // { [ejercicioId_pasoId]: cantidadErrores }
  solucionConsultadaAntesPorPaso: {}, // { [ejercicioId_pasoId]: boolean }
  ultimoRewardEjercicio: null,
  progresoUsuario: {}, // { [ejercicioId]: { resuelto: bool, pasosCompletados: [pasoId, ...] } }
  listaEjerciciosMovilAbierta: false
};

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
  
  // Icono del botón
  const iconSpan = document.getElementById('theme-toggle-icon');
  if (iconSpan) {
    iconSpan.innerText = isDark ? '☀️' : '🌙';
  }
  const btnToggle = document.getElementById('btn-theme-toggle');
  if (btnToggle) {
    btnToggle.title = isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
  }

  // Logos de Qbik: logo-hz-dark.png (letras claras para fondo oscuro) vs logo-hz-white.png (letras oscuras para fondo claro)
  const headerLogo = document.getElementById('header-logo-img');
  const footerLogo = document.getElementById('footer-logo-img');
  const logoSrc = isDark ? 'logo-hz-dark.png' : 'logo-hz-white.png';

  if (headerLogo) headerLogo.src = logoSrc;
  if (footerLogo) footerLogo.src = logoSrc;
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
    const enabled = session.profile.role === 'admin'
      ? Object.keys(MATERIAS_CONFIG || {})
      : (session.profile.enabled_subjects || []);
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

  const hash = window.location.hash;
  if (hash === '#gamificacion') {
    if (window.GamificationUI) {
      window.GamificationUI.abrirVistaGamificacion();
      return;
    }
  }
  if (hash === '#admin') {
    if (window.AdminUI && window.AuthUI.currentProfile.role === 'admin') {
      window.AdminUI.abrirPanelAdmin();
      return;
    }
  }
  if (hash.startsWith('#materia=')) {
    const materiaId = hash.replace('#materia=', '').trim();
    if (typeof MATERIAS_CONFIG !== 'undefined' && MATERIAS_CONFIG[materiaId]) {
      if (AppState.materiaSeleccionada === materiaId && AppState.vistaActual === 'teoria') {
        return;
      }
      abrirMateria(materiaId);
      return;
    }
  }
  volverAMaterias();
}

// Renderizar la grilla de recuadros de selección de materias habilitadas
function renderizarGridMaterias() {
  const container = document.getElementById('grid-materias-cards');
  const emptyContainer = document.getElementById('portal-sin-materias');
  const cursoBadge = document.getElementById('portal-curso-badge');
  if (!container || typeof MATERIAS_CONFIG === 'undefined') return;

  const profile = window.AuthUI && window.AuthUI.currentProfile;
  const course = window.AuthUI && window.AuthUI.currentCourse;

  if (cursoBadge) {
    if (course) {
      cursoBadge.innerText = `🎓 ${course.name} (${course.code})`;
      cursoBadge.classList.remove('hidden');
    } else if (profile && profile.role === 'admin') {
      cursoBadge.innerText = '⚙️ Vista Administrador';
      cursoBadge.classList.remove('hidden');
    } else {
      cursoBadge.classList.add('hidden');
    }
  }

  if (window.GamificationUI) {
    window.GamificationUI.renderPortalHud();
  }

  const todasLasMaterias = Object.values(MATERIAS_CONFIG);
  const materias = profile && window.AuthUI
    ? todasLasMaterias.filter((m) => window.AuthUI.tieneAccesoAMateria(m.id))
    : todasLasMaterias;

  if (materias.length === 0) {
    container.innerHTML = '';
    container.classList.add('hidden');
    if (emptyContainer) {
      emptyContainer.classList.remove('hidden');
      emptyContainer.innerHTML = `
        <div class="p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-center max-w-xl mx-auto space-y-4">
          <div class="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-2xl">🎓</div>
          <div>
            <h3 class="text-base sm:text-lg font-bold text-slate-900 dark:text-white">Todavía no tenés materias habilitadas</h3>
            <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
              Un administrador aún debe asignarte tus asignaturas desde el Panel Admin, o bien podés ingresar un <strong>código de curso</strong> provisto por tu docente para habilitarlas al instante.
            </p>
          </div>
          <div class="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              onclick="AuthUI.abrirModalCodigoCurso()"
              class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-mono font-semibold transition-colors"
            >
              🎟️ Ingresar código de curso
            </button>
            <button
              onclick="GamificationUI.abrirVistaGamificacion('cursos')"
              class="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              🏆 Ver Copa entre Cursos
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

  let html = materias.map(materia => {
    const banco = (typeof BANCO_MATERIAS !== 'undefined' && BANCO_MATERIAS[materia.id])
      ? BANCO_MATERIAS[materia.id]
      : (materia.id === 'electronica-1' && typeof BANCO_EJERCICIOS !== 'undefined' ? BANCO_EJERCICIOS : []);

    const totalEjercicios = banco.length;
    let totalPasos = 0;
    let pasosResueltos = 0;
    let ejerciciosResueltos = 0;

    try {
      const data = localStorage.getItem(`qbik_progreso_${userId}_${materia.id}`);
      if (data) {
        const prog = JSON.parse(data);
        banco.forEach(ej => {
          const pasosLen = ej.pasos ? ej.pasos.length : 0;
          totalPasos += pasosLen;
          if (prog[ej.id] && prog[ej.id].pasosCompletados) {
            pasosResueltos += prog[ej.id].pasosCompletados.length;
            if (prog[ej.id].pasosCompletados.length === pasosLen && pasosLen > 0) {
              ejerciciosResueltos++;
            }
          }
        });
      } else {
        banco.forEach(ej => {
          totalPasos += ej.pasos ? ej.pasos.length : 0;
        });
      }
    } catch (e) {
      console.warn("Error leyendo progreso:", e);
    }

    const porcentaje = totalPasos > 0 ? Math.round((pasosResueltos / totalPasos) * 100) : 0;
    const unidadesCount = materia.unidades ? materia.unidades.length : 0;

    return `
      <div 
        class="border border-slate-200 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/40 rounded-xl p-5 shadow-sm dark:shadow-none transition-colors flex flex-col justify-between cursor-pointer group"
        onclick="abrirMateria('${materia.id}')"
      >
        <div>
          <div class="flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400 mb-2">
            <span class="flex items-center gap-1.5">
              <span>${materia.codigo}</span>
              ${materia.advertencia ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 font-sans font-medium">En revisión</span>` : ''}
            </span>
            <span>${ejerciciosResueltos}/${totalEjercicios} resueltos</span>
          </div>

          <h3 class="text-base sm:text-lg font-semibold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors flex items-center gap-2 mb-1.5">
            <span>${materia.icono}</span>
            <span>${materia.nombre}</span>
          </h3>

          <p class="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
            ${materia.descripcion}
          </p>
          ${materia.advertencia ? `
            <div class="mt-2 text-[11px] text-amber-700 dark:text-amber-400/90 bg-amber-500/10 border border-amber-500/20 px-2 py-1 rounded flex items-center gap-1.5 font-sans">
              <span>⚠️</span>
              <span>${materia.advertencia}</span>
            </div>
          ` : ''}
        </div>

        <div class="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/60 space-y-2.5">
          <div class="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div class="h-full rounded-full bg-emerald-500 transition-all" style="width: ${porcentaje}%"></div>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-xs font-mono text-slate-500 dark:text-slate-400">${unidadesCount} un. · ${porcentaje}%</span>
            <div class="flex items-center gap-3">
              <button 
                onclick="event.stopPropagation(); abrirTeoriaDeMateria('${materia.id}');"
                title="Ver compendio teórico de esta materia"
                class="text-xs text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 font-mono transition-colors flex items-center gap-1"
              >
                <span>📖</span>
                <span>Teoría</span>
              </button>
              <button 
                onclick="event.stopPropagation(); abrirMateria('${materia.id}')"
                class="text-xs text-slate-700 group-hover:text-slate-900 dark:text-slate-300 dark:group-hover:text-white font-mono flex items-center gap-1 transition-colors font-semibold"
              >
                <span>Ejercicios</span>
                <span>→</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = html;
}

// Abrir entorno de ejercicios de una materia específica
async function abrirMateria(materiaId) {
  if (!window.AuthUI || !window.AuthUI.currentProfile) {
    if (window.AuthUI) window.AuthUI.renderAuthView();
    return;
  }
  if (!window.AuthUI.tieneAccesoAMateria(materiaId)) {
    if (window.GamificationUI) {
      window.GamificationUI.showToast({
        icon: '🔒',
        title: 'Materia no habilitada',
        subtitle: 'Esta asignatura no está asignada a tu usuario. Consultá con un administrador.',
        tone: 'rose'
      });
    }
    volverAMaterias();
    return;
  }

  if (typeof MATERIAS_CONFIG === 'undefined' || !MATERIAS_CONFIG[materiaId]) return;

  AppState.vistaActual = 'ejercicios';
  AppState.materiaSeleccionada = materiaId;
  localStorage.setItem('electronica_materia_activa', materiaId);

  // Actualizar URL hash si difiere
  if (window.location.hash !== `#materia=${materiaId}`) {
    window.location.hash = `materia=${materiaId}`;
  }

  // Alternar visibilidad de las vistas
  window.AuthUI.ocultarTodasLasVistas();
  const vistaMateria = document.getElementById('vista-materia-ejercicios');
  if (vistaMateria) vistaMateria.classList.remove('hidden');

  // Ajustar cabecera para modo materia
  const btnVolver = document.getElementById('header-btn-volver-materias');
  const infoMateria = document.getElementById('header-info-materia');
  const statsContainer = document.getElementById('header-stats-container');
  const btnReiniciar = document.getElementById('btn-reiniciar-progreso');
  const btnRepasoTeoria = document.getElementById('btn-repaso-teoria');
  const taglinePortal = document.getElementById('header-portal-tagline');

  if (btnVolver) {
    btnVolver.classList.remove('hidden');
    btnVolver.classList.add('flex');
  }
  if (infoMateria) {
    infoMateria.classList.remove('hidden');
    infoMateria.classList.add('flex');
  }
  if (statsContainer) {
    statsContainer.className = 'hidden sm:flex items-center gap-2 text-xs text-slate-400 font-mono';
  }
  if (btnReiniciar) {
    btnReiniciar.className = 'p-1 rounded-lg text-slate-500 hover:text-rose-400 transition-colors hidden sm:block shrink-0';
  }
  if (btnRepasoTeoria) {
    btnRepasoTeoria.classList.remove('hidden');
    btnRepasoTeoria.classList.add('flex');
  }
  if (taglinePortal) {
    taglinePortal.classList.add('hidden');
    taglinePortal.classList.remove('flex', 'sm:flex');
  }

  const materia = getMateriaConfig();
  AppState.temaSeleccionado = (materia.unidades && materia.unidades.length > 0) ? materia.unidades[0].id : 'todos';
  AppState.solucionReveladaPorPaso = {};
  AppState.intentosPorPaso = {};
  AppState.solucionConsultadaAntesPorPaso = {};
  AppState.ultimoRewardEjercicio = null;
  AppState.textoBusqueda = '';
  AppState.unidadesColapsadas = {};

  await cargarProgreso();
  actualizarUIHeaderMateria();
  renderizarFiltrosUnidades();

  const banco = getBancoEjerciciosActual();
  const primerEjercicio = banco.find(e => e.categoria === AppState.temaSeleccionado) || banco[0];
  if (primerEjercicio) {
    seleccionarEjercicio(primerEjercicio.id);
  } else {
    AppState.ejercicioActualId = null;
    const container = document.getElementById('vista-ejercicio');
    if (container) container.innerHTML = `<div class="p-8 text-center text-slate-400">Esta materia no contiene ejercicios aún.</div>`;
  }

  renderizarListaEjercicios();
  actualizarEstadisticasGenerales();

  if (window.GamificationUI) {
    window.GamificationUI.renderRescueBannerEnEjercicio();
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Abrir directo el compendio teórico de una materia desde el portal
async function abrirTeoriaDeMateria(materiaId) {
  await abrirMateria(materiaId);
  if (window.AuthUI && window.AuthUI.tieneAccesoAMateria(materiaId)) {
    abrirVistaTeoria();
  }
}

// Volver al portal principal de selección de materias
function volverAMaterias() {
  if (!window.AuthUI || !window.AuthUI.currentProfile) {
    if (window.AuthUI) window.AuthUI.renderAuthView();
    return;
  }

  AppState.vistaActual = 'materias';
  toggleListaEjerciciosMovil(false);

  if (window.location.hash !== '#materias') {
    window.location.hash = 'materias';
  }

  window.AuthUI.ocultarTodasLasVistas();
  const vistaSeleccion = document.getElementById('vista-seleccion-materias');
  if (vistaSeleccion) vistaSeleccion.classList.remove('hidden');

  const btnVolver = document.getElementById('header-btn-volver-materias');
  const infoMateria = document.getElementById('header-info-materia');
  const statsContainer = document.getElementById('header-stats-container');
  const btnReiniciar = document.getElementById('btn-reiniciar-progreso');
  const btnRepasoTeoria = document.getElementById('btn-repaso-teoria');
  const taglinePortal = document.getElementById('header-portal-tagline');

  if (btnVolver) {
    btnVolver.classList.add('hidden');
    btnVolver.classList.remove('flex');
  }
  if (infoMateria) {
    infoMateria.classList.add('hidden');
    infoMateria.classList.remove('flex');
  }
  if (statsContainer) {
    statsContainer.className = 'hidden flex-col items-end';
  }
  if (btnReiniciar) {
    btnReiniciar.className = 'hidden';
  }
  if (btnRepasoTeoria) {
    btnRepasoTeoria.classList.add('hidden');
    btnRepasoTeoria.classList.remove('flex');
  }
  if (taglinePortal) {
    taglinePortal.classList.add('hidden', 'sm:flex');
    taglinePortal.classList.remove('flex');
  }

  document.title = 'Qbik - Cátedra Interactiva de Ingeniería';

  renderizarGridMaterias();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Abrir la vista completa de Compendio Teórico para la materia activa
function abrirVistaTeoria(skipScrollTop = false) {
  if (!window.AuthUI || !window.AuthUI.currentProfile) {
    if (window.AuthUI) window.AuthUI.renderAuthView();
    return;
  }

  AppState.vistaActual = 'teoria';
  toggleListaEjerciciosMovil(false);

  window.AuthUI.ocultarTodasLasVistas();
  const vistaTeoria = document.getElementById('vista-compendio-teoria');
  if (vistaTeoria) vistaTeoria.classList.remove('hidden');

  // Asegurar que la barra superior muestre el contexto de la materia
  const btnVolver = document.getElementById('header-btn-volver-materias');
  const infoMateria = document.getElementById('header-info-materia');
  const btnRepasoTeoria = document.getElementById('btn-repaso-teoria');
  const taglinePortal = document.getElementById('header-portal-tagline');

  if (btnVolver) {
    btnVolver.classList.remove('hidden');
    btnVolver.classList.add('flex');
  }
  if (infoMateria) {
    infoMateria.classList.remove('hidden');
    infoMateria.classList.add('flex');
  }
  if (btnRepasoTeoria) {
    btnRepasoTeoria.classList.remove('hidden');
    btnRepasoTeoria.classList.add('flex');
  }
  if (taglinePortal) {
    taglinePortal.classList.add('hidden');
    taglinePortal.classList.remove('flex', 'sm:flex');
  }

  const materia = getMateriaConfig();
  const tituloEl = document.getElementById('teoria-materia-titulo');
  const subtituloEl = document.getElementById('teoria-materia-subtitulo');

  if (tituloEl) {
    tituloEl.innerHTML = `<span>📖</span><span>${materia.nombre} - Compendio Teórico y Formularios</span>`;
  }
  if (subtituloEl) {
    subtituloEl.innerText = `${materia.tituloCompleto || materia.nombre} · ${materia.subtitulo || ''}`;
  }

  renderizarCompendioTeoria();
  if (!skipScrollTop) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

// Alias de retrocompatibilidad
function abrirCompendioTeoria() {
  abrirVistaTeoria();
}

// Volver desde el compendio teórico al entorno de ejercicios de la materia
function volverAEjercicios() {
  if (!window.AuthUI || !window.AuthUI.currentProfile) {
    if (window.AuthUI) window.AuthUI.renderAuthView();
    return;
  }
  window.AuthUI.ocultarTodasLasVistas();
  const vistaMateria = document.getElementById('vista-materia-ejercicios');
  if (vistaMateria) vistaMateria.classList.remove('hidden');

  AppState.vistaActual = 'ejercicios';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Lanzar cuadro de diálogo de impresión para generar PDF del compendio
function imprimirCompendioPDF() {
  // Asegura que las fórmulas matemáticas estén completamente renderizadas
  window.print();
}

// Filtrar ejercicios de una unidad específica y cambiar a la vista de ejercicios
function filtrarUnidad(unidadId) {
  cambiarTema(unidadId);
  volverAEjercicios();
}

// Navegar directamente a una sección teórica específica de cualquier materia (referencias cruzadas entre materias)
async function navegarASeccionTeorica(materiaId, seccionOUnidadId) {
  if (!window.AuthUI || !window.AuthUI.currentProfile) {
    if (window.AuthUI) window.AuthUI.renderAuthView();
    return;
  }
  if (!window.AuthUI.tieneAccesoAMateria(materiaId)) {
    if (window.GamificationUI) {
      window.GamificationUI.showToast({
        icon: '🔒',
        title: 'Materia no habilitada',
        subtitle: 'No tenés acceso a esta asignatura.',
        tone: 'rose'
      });
    }
    return;
  }

  if (AppState.materiaSeleccionada !== materiaId) {
    AppState.materiaSeleccionada = materiaId;
    localStorage.setItem('electronica_materia_activa', materiaId);
    if (window.location.hash !== `#materia=${materiaId}`) {
      window.location.hash = `materia=${materiaId}`;
    }
    await cargarProgreso();
    actualizarUIHeaderMateria();
    renderizarFiltrosUnidades();
    renderizarListaEjercicios();
  }
  
  // Abrir y renderizar el compendio teórico de esa materia evitando saltar arriba
  abrirVistaTeoria(true);

  // Scroll suave al elemento objetivo con compensación del header fijo (h-16 = 64px + margen)
  setTimeout(() => {
    const el = document.getElementById(seccionOUnidadId) 
            || document.getElementById(`seccion-${seccionOUnidadId}`)
            || document.getElementById(`compendio-unidad-${seccionOUnidadId}`);
    if (el) {
      const headerOffset = 80;
      const elementPosition = el.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

      window.scrollTo({
        top: Math.max(0, offsetPosition),
        behavior: 'smooth'
      });

      el.classList.add('ring-2', 'ring-blue-500', 'ring-offset-4', 'dark:ring-offset-slate-900', 'transition-all');
      setTimeout(() => {
        el.classList.remove('ring-2', 'ring-blue-500', 'ring-offset-4', 'dark:ring-offset-slate-900');
      }, 3000);
    }
  }, 120);
}

// Generar dinámicamente todo el contenido conceptual de la materia ordenado por Unidades
function renderizarCompendioTeoria() {
  const container = document.getElementById('contenedor-compendio-articulos');
  if (!container) return;

  const materia = getMateriaConfig();
  const manual = (typeof MANUALES_TEORIA !== 'undefined' && MANUALES_TEORIA[AppState.materiaSeleccionada]) 
    ? MANUALES_TEORIA[AppState.materiaSeleccionada] 
    : null;

  // Si la materia tiene un manual teórico completo y exhaustivo
  if (manual && manual.unidades && manual.unidades.length > 0) {
    let htmlTotal = '';

    // Barra de Navegación Rápida / Índice Temático
    htmlTotal += `
      <nav class="p-3 sm:p-4 rounded-xl bg-slate-100/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 text-xs font-mono print:hidden shadow-xs">
        <div class="flex items-center justify-between mb-2">
          <span class="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
            <span>📑</span> Índice Temático Rápido
          </span>
          <span class="text-[11px] text-slate-400">Clic para saltar a la unidad</span>
        </div>
        <div class="flex flex-wrap gap-1.5 sm:gap-2">
    `;

    manual.unidades.forEach(u => {
      htmlTotal += `
        <button 
          onclick="document.getElementById('compendio-unidad-${u.id}')?.scrollIntoView({ behavior: 'smooth' })"
          class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-400 text-slate-700 dark:text-slate-200 transition-colors flex items-center gap-1.5 text-xs shadow-2xs"
        >
          <span>${u.icono}</span>
          <span class="font-semibold">Unidad ${u.numero}</span>
        </button>
      `;
    });

    htmlTotal += `
        </div>
      </nav>
    `;

    // Renderizado detallado de cada Unidad del Manual
    manual.unidades.forEach(unidad => {
      htmlTotal += `
        <section id="compendio-unidad-${unidad.id}" class="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 rounded-2xl p-5 sm:p-7 shadow-xs print-avoid-break transition-colors">
          <!-- Encabezado de Unidad -->
          <div class="flex items-start gap-3.5 pb-4 mb-5 border-b border-slate-100 dark:border-slate-800">
            <div class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-xl shrink-0">
              ${unidad.icono}
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <span class="text-xs font-mono font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">Unidad ${unidad.numero}</span>
                <span class="text-slate-300 dark:text-slate-700">·</span>
                <span class="text-xs text-slate-500 font-mono">${unidad.secciones.length} secciones exhaustivas</span>
              </div>
              <h3 class="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight mt-0.5">
                ${unidad.titulo}
              </h3>
              ${unidad.introduccion ? `
                <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                  ${unidad.introduccion}
                </p>
              ` : ''}
            </div>
          </div>

          <!-- Secciones Académicas -->
          <div class="space-y-6">
      `;

      unidad.secciones.forEach((sec, idxSec) => {
        htmlTotal += `
          <article id="seccion-${sec.id}" class="p-4 sm:p-5 rounded-xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 space-y-3 print-avoid-break">
            <div class="flex items-center justify-between pb-2 border-b border-slate-200/60 dark:border-slate-800/60 text-xs font-mono text-slate-500 dark:text-slate-400">
              <h4 class="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base font-sans tracking-tight">
                ${sec.titulo}
              </h4>
            </div>

            <div class="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed font-sans space-y-2">
              ${formatearTextoConLatex(sec.contenido)}
            </div>
          </article>
        `;
      });

      htmlTotal += `
          </div>
        </section>
      `;
    });

    container.innerHTML = htmlTotal;
    return;
  }

  // Fallback si la materia no cuenta con manual dedicado (se genera a partir de los ejercicios)
  const banco = getBancoEjerciciosActual();
  const unidades = materia.unidades || [];

  if (!unidades.length) {
    container.innerHTML = `<div class="p-8 text-center text-slate-400">No hay contenido conceptual registrado para esta materia.</div>`;
    return;
  }

  let htmlTotal = '';

  unidades.forEach((unidad, idxUnidad) => {
    const ejerciciosUnidad = banco.filter(e => e.categoria === unidad.id);

    htmlTotal += `
      <section class="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 rounded-2xl p-5 sm:p-6 shadow-sm print-avoid-break">
        <!-- Encabezado de Unidad -->
        <div class="flex items-start gap-3 pb-4 mb-4 border-b border-slate-100 dark:border-slate-800/80">
          <div class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-lg shrink-0">
            ${unidad.icono}
          </div>
          <div>
            <div class="flex items-center gap-2">
              <span class="text-xs font-mono font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider">Unidad ${unidad.numero}</span>
              <span class="text-slate-300 dark:text-slate-700">·</span>
              <span class="text-xs text-slate-500 font-mono">${ejerciciosUnidad.length} temas clave</span>
            </div>
            <h3 class="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight mt-0.5">
              ${unidad.tituloCompleto || unidad.titulo}
            </h3>
            <p class="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
              ${unidad.descripcion}
            </p>
          </div>
        </div>

        <!-- Módulos teóricos de cada tema -->
        <div class="space-y-6">
    `;

    ejerciciosUnidad.forEach((ej, idxEj) => {
      if (!ej.teoria) return;

      htmlTotal += `
        <article class="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800/80 space-y-2.5 print-avoid-break">
          <div class="flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400">
            <span>Tema ${unidad.numero}.${idxEj + 1}: ${ej.titulo}</span>
            <span class="px-1.5 py-0.5 rounded text-[10px] bg-slate-200/60 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300">${ej.dificultad}</span>
          </div>

          <div class="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed font-sans">
            ${formatearTextoConLatex(ej.teoria)}
          </div>

          <!-- Si el ejercicio tiene circuito representativo, se puede ver de apoyo -->
          ${ej.circuitoSvg ? `
            <div class="pt-2 flex justify-center overflow-x-auto">
              <div class="bg-white rounded-lg p-2 border border-slate-200 dark:border-slate-800 inline-block max-h-40">
                ${ej.circuitoSvg}
              </div>
            </div>
          ` : ''}
        </article>
      `;
    });

    htmlTotal += `
        </div>
      </section>
    `;
  });

  container.innerHTML = htmlTotal;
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
    : unidades.filter(u => u.id === AppState.temaSeleccionado);

  let htmlTotal = '';
  let totalEjerciciosCoincidentes = 0;

  unidadesAMostrar.forEach(unidad => {
    // Filtrar ejercicios de esta unidad
    let ejerciciosDeUnidad = banco.filter(ej => ej.categoria === unidad.id);

    // Si hay búsqueda por texto:
    if (AppState.textoBusqueda) {
      const q = AppState.textoBusqueda;
      ejerciciosDeUnidad = ejerciciosDeUnidad.filter(ej => {
        return ej.titulo.toLowerCase().includes(q) ||
               ej.enunciado.toLowerCase().includes(q) ||
               ej.dificultad.toLowerCase().includes(q) ||
               ej.id.toLowerCase().includes(q);
      });
    }

    if (ejerciciosDeUnidad.length === 0) {
      if (AppState.textoBusqueda) return;
    }

    totalEjerciciosCoincidentes += ejerciciosDeUnidad.length;

    // Calcular progreso de esta unidad
    const totalEjerciciosUnidad = banco.filter(ej => ej.categoria === unidad.id).length;
    let completadosUnidad = 0;
    banco.filter(ej => ej.categoria === unidad.id).forEach(ej => {
      const prog = AppState.progresoUsuario[ej.id];
      if (prog && prog.pasosCompletados && prog.pasosCompletados.length === ej.pasos.length) {
        completadosUnidad++;
      }
    });

    const estaColapsada = !!AppState.unidadesColapsadas[unidad.id];
    const porcentajeUnidad = totalEjerciciosUnidad > 0 ? Math.round((completadosUnidad / totalEjerciciosUnidad) * 100) : 0;

    // Encabezado de la unidad
    htmlTotal += `
      <div class="mb-3 bg-slate-50 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div 
          onclick="toggleColapsoUnidad('${unidad.id}')"
          class="p-2.5 bg-slate-100 hover:bg-slate-200/70 dark:bg-slate-850 dark:hover:bg-slate-800 cursor-pointer flex items-center justify-between border-b border-slate-200 dark:border-slate-800 transition-colors select-none"
        >
          <div class="flex items-center gap-2">
            <span class="text-sm">${unidad.icono}</span>
            <span class="font-semibold text-xs text-slate-800 dark:text-slate-200 tracking-wide uppercase">
              ${unidad.titulo}
            </span>
          </div>
          <div class="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono">
            <span>${completadosUnidad}/${totalEjerciciosUnidad}</span>
            <span>${estaColapsada ? '▼' : '▲'}</span>
          </div>
        </div>

        <!-- Lista de tarjetas de ejercicios de esta unidad -->
        <div class="p-1.5 space-y-1 ${estaColapsada ? 'hidden' : 'block'}">
          ${ejerciciosDeUnidad.map((ej, idx) => {
            const esSeleccionado = ej.id === AppState.ejercicioActualId;
            const datosProgreso = AppState.progresoUsuario[ej.id] || { pasosCompletados: [] };
            const completado = datosProgreso.pasosCompletados.length === ej.pasos.length;
            const pasosHechos = datosProgreso.pasosCompletados.length;
            const totalPasos = ej.pasos.length;

            const numeroItem = `${unidad.numero}.${idx + 1}`;

            return `
              <div 
                onclick="seleccionarEjercicio('${ej.id}')"
                class="exercise-item cursor-pointer p-2 rounded-lg border transition-colors ${
                  esSeleccionado 
                    ? 'bg-slate-200 dark:bg-slate-800 border-slate-400 dark:border-slate-600 text-slate-950 dark:text-white font-medium' 
                    : 'bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-850 border-slate-200/80 dark:border-slate-850 hover:border-slate-300 dark:hover:border-slate-800 text-slate-700 dark:text-slate-300'
                }"
              >
                <div class="flex items-center justify-between gap-2 mb-0.5">
                  <span class="font-mono text-xs font-semibold ${esSeleccionado ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}">
                    Ej. ${numeroItem}
                  </span>
                  ${completado 
                    ? '<span class="text-[11px] text-emerald-600 dark:text-emerald-400 font-mono">✓</span>' 
                    : `<span class="text-[10px] text-slate-400 dark:text-slate-500 font-mono">${pasosHechos}/${totalPasos}</span>`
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
  AppState.solucionReveladaPorPaso = {}; // Limpia las soluciones para que no queden abiertas al pasar a otro ejercicio

  const banco = getBancoEjerciciosActual();
  const ejercicio = banco.find(e => e.id === id);
  if (!ejercicio) return;

  const datosProgreso = AppState.progresoUsuario[id] || { pasosCompletados: [] };
  
  // Posicionarse en el primer paso que no esté completado aún
  let primerPasoIncompleto = ejercicio.pasos.findIndex(p => !datosProgreso.pasosCompletados.includes(p.id));
  if (primerPasoIncompleto === -1) {
    primerPasoIncompleto = 0;
  }
  AppState.pasoActualIndex = primerPasoIncompleto;

  // Asegurar que la unidad del ejercicio seleccionado no esté colapsada
  AppState.unidadesColapsadas[ejercicio.categoria] = false;

  // Actualizar etiqueta en barra de navegación móvil
  const labelMovil = document.getElementById('label-ejercicio-movil');
  if (labelMovil) {
    const materia = getMateriaConfig();
    const unidad = (materia.unidades || []).find(u => u.id === ejercicio.categoria);
    const numUnidad = unidad ? unidad.numero : '1';
    const indexEnUnidad = (banco.filter(e => e.categoria === ejercicio.categoria).findIndex(e => e.id === ejercicio.id) + 1);
    const tituloPlano = (ejercicio.titulo || '').replace(/<[^>]*>?/gm, '').replace(/\$/g, '');
    labelMovil.innerText = `Ej. ${numUnidad}.${indexEnUnidad} - ${tituloPlano.slice(0, 24)}...`;
  }

  // Cerrar cajón móvil si estaba abierto
  if (AppState.listaEjerciciosMovilAbierta) {
    toggleListaEjerciciosMovil(false);
  }

  renderizarListaEjercicios();
  renderizarDetalleEjercicio();
}

// Renderizar el contenido completo del ejercicio actual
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
  // Solo se muestra si el usuario lo pidió en esta vista o acaba de resolverlo (no permanentemente)
  const solucionRevelada = !!AppState.solucionReveladaPorPaso[clavePaso];

  const configUnidad = (materia.unidades || []).find(u => u.id === ejercicio.categoria) || {
    numero: 1,
    titulo: 'Unidad de Estudio',
    icono: '📘'
  };
  const indiceEnUnidad = banco.filter(e => e.categoria === ejercicio.categoria).findIndex(e => e.id === ejercicio.id);
  const numeroEjercicio = `${configUnidad.numero}.${indiceEnUnidad !== -1 ? indiceEnUnidad + 1 : 1}`;

  const datosArray = (Array.isArray(ejercicio.datos) ? ejercicio.datos : Object.entries(ejercicio.datos || {}).map(([clave, valor]) => ({ clave, valor })));

  container.innerHTML = `
    <div class="animate-fade-in space-y-5">
      <!-- Encabezado sutil sin cajas -->
      <div>
        <div class="flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400 mb-1.5">
          <span>Problema ${numeroEjercicio} · ${ejercicio.dificultad}</span>
          <div class="flex items-center gap-3">
            ${ejercicioCompletado ? '<span class="text-emerald-600 dark:text-emerald-400 font-medium">✓ Resuelto</span>' : ''}
            ${ejercicio.teoria ? `
              <button onclick="toggleTeoria()" class="hover:text-slate-800 dark:hover:text-slate-200 transition-colors">
                Conceptos ${AppState.teoriaAbierta ? '▲' : '▼'}
              </button>
            ` : ''}
          </div>
        </div>

        <h2 class="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
          ${formatearTextoConLatex(ejercicio.titulo)}
        </h2>

        <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
          ${formatearTextoConLatex(ejercicio.enunciado)}
        </p>

        ${ejercicio.teoria ? `
          <div id="panel-teoria" class="${AppState.teoriaAbierta ? 'block' : 'hidden'} mt-3 p-3 bg-slate-100 dark:bg-slate-900/60 border-l-2 border-blue-500 text-xs text-slate-700 dark:text-slate-300 leading-relaxed rounded-r">
            ${formatearTextoConLatex(ejercicio.teoria)}
          </div>
        ` : ''}
      </div>

      <!-- Esquema del circuito centrado con parámetros en línea -->
      <div class="space-y-2.5">
        <div class="bg-white rounded-lg p-3 max-w-full overflow-x-auto border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-center">
          ${ejercicio.circuitoSvg}
        </div>
        <!-- Parámetros en una línea limpia, sin recuadros pesados -->
        <div class="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-mono text-slate-600 dark:text-slate-300">
          ${datosArray.map(d => `
            <span class="inline-flex items-center gap-1">
              <span class="text-slate-500 dark:text-slate-400">${renderLatex(d.clave)} =</span>
              <span class="text-slate-900 dark:text-white font-medium">${formatearTextoConLatex(d.valor)}</span>
            </span>
          `).join('<span class="text-slate-300 dark:text-slate-700 hidden sm:inline">•</span>')}
        </div>
      </div>

      <!-- Consigna activa y resolución sin cajas pesadas -->
      <div class="border-t border-slate-200 dark:border-slate-800/80 pt-4 space-y-4">
        <!-- Stepper horizontal sutil -->
        <div class="flex items-center justify-between text-xs font-mono">
          <div class="flex items-center gap-1">
            <span class="text-slate-500 mr-1.5">Etapa:</span>
            ${ejercicio.pasos.map((p, idx) => {
              const pasoCompletado = datosProgreso.pasosCompletados.includes(p.id);
              const esActivo = idx === AppState.pasoActualIndex;
              return `
                <button 
                  onclick="cambiarPaso(${idx})"
                  class="px-2 py-0.5 rounded text-xs transition-colors ${
                    esActivo 
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 font-bold shadow-sm' 
                      : pasoCompletado
                      ? 'text-emerald-600 dark:text-emerald-400 hover:text-emerald-500'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }"
                  title="Paso ${idx + 1}"
                >
                  ${idx + 1}${pasoCompletado ? '✓' : ''}
                </button>
              `;
            }).join('<span class="text-slate-300 dark:text-slate-800">·</span>')}
          </div>
          <span class="text-slate-500">Paso ${AppState.pasoActualIndex + 1} de ${totalPasos}</span>
        </div>

        <!-- Pregunta directa -->
        <div>
          <h3 class="text-sm sm:text-base font-medium text-slate-900 dark:text-white leading-relaxed">
            ${formatearTextoConLatex(pasoActual.pregunta)}
          </h3>
        </div>

        <!-- Entrada de respuesta y validación -->
        <div>
          <div class="flex items-center gap-2 max-w-sm sm:max-w-md">
            <div class="relative flex-1">
              <input 
                type="text" 
                id="input-respuesta"
                inputmode="decimal"
                enterkeyhint="done"
                autocomplete="off"
                placeholder="Ingresa valor..."
                value="${yaCompletadoEstePaso ? (pasoActual.valorEsperado !== undefined ? pasoActual.valorEsperado : pasoActual.solucion) : ''}"
                ${yaCompletadoEstePaso ? 'disabled' : ''}
                onkeypress="if(event.key === 'Enter') verificarRespuesta('${pasoActual.id}')"
                class="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 focus:border-blue-500 dark:focus:border-slate-400 rounded-lg px-3 py-2 text-slate-900 dark:text-white font-mono text-sm focus:outline-none transition-colors shadow-sm"
              />
              <span class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 font-mono text-xs">
                ${pasoActual.unidad}
              </span>
            </div>

            ${!yaCompletadoEstePaso ? `
              <button 
                onclick="verificarRespuesta('${pasoActual.id}')"
                class="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-950 font-semibold rounded-lg text-xs sm:text-sm transition-colors shrink-0 shadow-sm"
              >
                Comprobar
              </button>
            ` : `
              <button 
                onclick="irAlSiguientePaso()"
                class="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-semibold rounded-lg text-xs sm:text-sm transition-colors shrink-0 flex items-center gap-1 shadow-sm"
              >
                <span>${AppState.pasoActualIndex < totalPasos - 1 ? 'Siguiente etapa' : 'Siguiente ejercicio'}</span>
                <span>→</span>
              </button>
            `}
          </div>

          <!-- Mensaje de feedback directo -->
          <div id="feedback-paso" class="mt-2 hidden text-xs font-mono"></div>
        </div>

        <!-- Acciones discretas (Pistas y solución como enlaces de texto) -->
        <div class="flex items-center gap-4 text-xs font-mono pt-1 text-slate-600 dark:text-slate-400">
          ${pistasUsadas < pasoActual.pistas.length && !yaCompletadoEstePaso ? `
            <button 
              onclick="revelarSiguientePista('${ejercicio.id}', '${pasoActual.id}')"
              class="text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 font-medium transition-colors flex items-center gap-1"
            >
              <span>💡 Pista (${pistasUsadas + 1}/${pasoActual.pistas.length})</span>
            </button>
          ` : `
            <span class="text-slate-400 dark:text-slate-600">${pasoActual.pistas.length > 0 ? `${pistasUsadas}/${pasoActual.pistas.length} pistas` : ''}</span>
          `}

          <button 
            onclick="${solucionRevelada ? `ocultarSolucionPaso('${ejercicio.id}', '${pasoActual.id}')` : `revelarSolucionPaso('${ejercicio.id}', '${pasoActual.id}', ${yaCompletadoEstePaso})`}"
            class="hover:text-slate-950 dark:hover:text-slate-200 transition-colors"
          >
            ${solucionRevelada ? 'Ocultar resolución ▲' : (yaCompletadoEstePaso ? 'Ver desarrollo analítico' : '¿Trabado? Ver resolución')}
          </button>
        </div>

        <!-- Pistas reveladas (sutiles sin bordes gruesos) -->
        ${pistasUsadas > 0 ? `
          <div class="space-y-2 pt-1">
            ${pasoActual.pistas.slice(0, pistasUsadas).map((pista, idx) => `
              <div class="text-xs text-amber-900 dark:text-amber-200/90 bg-amber-50 dark:bg-amber-950/20 border-l-2 border-amber-500 pl-3 py-1.5 leading-relaxed rounded-r">
                <span class="text-amber-700 dark:text-amber-400 font-mono block mb-0.5">Pista ${idx + 1}:</span>
                ${formatearTextoConLatex(pista)}
              </div>
            `).join('')}
          </div>
        ` : ''}

        <!-- Desarrollo analítico -->
        ${solucionRevelada ? `
          <div class="text-xs text-slate-800 dark:text-slate-300 bg-slate-100 dark:bg-slate-900/60 border-l-2 border-slate-500 pl-3 py-2 leading-relaxed rounded-r">
            <span class="text-slate-500 dark:text-slate-400 font-mono text-[11px] block mb-1">Desarrollo analítico:</span>
            ${formatearTextoConLatex(pasoActual.explicacionPaso || pasoActual.explicacion)}
          </div>
        ` : ''}
      </div>
    </div>
  `;

  // Renderizar cualquier fórmula matemática restante
  try {
    if (typeof window.renderMathInElement === 'function') {
      window.renderMathInElement(container, {
        delimiters: [
          {left: '$$', right: '$$', display: true},
          {left: '$', right: '$', display: false}
        ],
        throwOnError: false
      });
    }
  } catch (e) {
    console.warn("renderMathInElement error:", e);
  }
}

// Cambiar de paso con el stepper
function cambiarPaso(index) {
  AppState.pasoActualIndex = index;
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
    feedback.className = "mt-2.5 block text-xs sm:text-sm font-medium rounded-lg p-2.5 bg-slate-950 border border-amber-600/60 text-amber-300";
    feedback.innerHTML = "Por favor, ingresa un valor numérico (ejemplo: 12.5 o 0.05).";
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

    feedback.className = "mt-2 block text-xs font-mono text-emerald-500 dark:text-emerald-400";
    feedback.innerHTML = formatearTextoConLatex(`✓ <strong>¡Correcto!</strong> $${valorIngresado}\\text{ ${paso.unidad}}$`) + rewardText;

    // Actualizar UI tras un breve delay para que el alumno vea el feedback XP
    setTimeout(() => {
      renderizarListaEjercicios();
      renderizarDetalleEjercicio();
      actualizarEstadisticasGenerales();
    }, 900);

  } else {
    // Respuesta incorrecta: registrar intento y verificar Misión de Rescate
    AppState.intentosPorPaso[clave] = (AppState.intentosPorPaso[clave] || 0) + 1;

    let rescueResetNote = '';
    if (window.GamificationEngine && window.AuthUI && window.AuthUI.currentProfile) {
      const res = await window.GamificationEngine.registrarFalloOHelpEnRescate(window.AuthUI.currentProfile);
      if (res.reset) {
        window.AuthUI.currentProfile = res.profile;
        if (window.GamificationUI) window.GamificationUI.actualizarHUD();
        rescueResetNote = ' (Rescate reiniciado a 0; seguís teniendo tiempo).';
      }
    }

    const ratio = valorIngresado / esperado;
    let orientacion = "";
    
    if (Math.abs(ratio - 1000) < 0.1 || Math.abs(ratio - 0.001) < 0.0001) {
      orientacion = " (Revisa las unidades: factor 1000).";
    } else if (valorIngresado * esperado < 0) {
      orientacion = " (Verifica el signo).";
    }

    feedback.className = "mt-2 block text-xs font-mono text-rose-500 dark:text-rose-400";
    feedback.innerHTML = formatearTextoConLatex(`✕ El valor ingresado ($${valorIngresado}\\text{ ${paso.unidad}}$) no coincide.${orientacion}${rescueResetNote}`);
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

// Avanzar al siguiente ejercicio desde el modal de felicitaciones
function avanzarDesdeModalFelicitaciones() {
  cerrarModalFelicitaciones();
  navegarEjercicioRelativo(1);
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
