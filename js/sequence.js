/**
 * MOTOR DE PROGRESIÓN PEDAGÓGICA SECUENCIAL - QBIK CÁTEDRA UNLaM
 * Intercala apuntes teóricos previos antes de cada bloque de ejercicios y
 * gestiona el desbloqueo ordenado respetando siempre los contenidos aprobados.
 */

window.SequenceEngine = {
  CURRICULUM_MAP: {
    'electronica-1': {
      'cc': [
        'sec:e1-u1-convencion-asociacion',
        'sec:e1-u1-divisores-tension-corriente',
        'ej:cc-1-1-ohm-divisor',
        'ej:cc-1-1b-tres-resistores-serie',
        'ej:cc-1-2-divisor-corriente',
        'ej:cc-1-2b-tres-ramas-paralelo',
        'ej:cc-1-3-red-mixta-potencia',
        'ej:cc-1-4-ladder-r2r',
        'sec:e1-u1-leyes-fundamentales',
        'ej:cc-1-5-mallas-ltk',
        'ej:cc-1-5b-mallas-dos-fuentes',
        'ej:cc-1-6-nodos-lck',
        'ej:cc-1-7-nodos-mixto',
        'ej:cc-1-8-supernodo',
        'ej:cc-1-9-fuente-dependiente',
        'sec:e1-u1-teoremas-red',
        'ej:cc-1-10-thevenin',
        'ej:cc-1-10b-thevenin-puente',
        'ej:cc-1-11-norton',
        'ej:cc-1-12-superposicion',
        'ej:cc-1-13-potencia-maxima',
        'ej:cc-1-14-puente-wheatstone',
        'ej:cc-1-15-thevenin-dependiente',
        'sec:e1-u1-formulario'
      ],
      'diodos': [
        'sec:e1-u2-tipos-materiales',
        'sec:e1-u2-fisica-juntura',
        'sec:e1-u2-polarizacion-juntura',
        'sec:e1-u2-ecuacion-shockley-modelos',
        'ej:diodos-2-1-dc-estado',
        'ej:diodos-2-1b-led-resistencia',
        'ej:diodos-2-1c-diodo-inverso',
        'ej:diodos-2-2-dos-diodos',
        'ej:diodos-2-3-pequena-senal',
        'ej:diodos-2-5-puerta-logica',
        'sec:e1-u2-rectificadores-zener',
        'ej:diodos-2-4-regulador-zener',
        'ej:diodos-2-4b-zener-carga',
        'ej:diodos-2-6-rectificador-media-onda',
        'ej:diodos-2-7-rectificador-puente-filtro',
        'ej:diodos-2-7b-ripple-factor',
        'ej:diodos-2-8-rectificador-center-tap',
        'ej:diodos-2-9-doblador-tension',
        'sec:e1-u2-formulario-diodos'
      ],
      'bjt-pol': [
        'sec:e1-u3-fisica-regiones-bjt',
        'sec:e1-u3-circuitos-polarizacion',
        'ej:bjt-3-0-polarizacion-fija',
        'ej:bjt-3-1-polarizacion-universal',
        'ej:bjt-3-1b-autobias-emisor',
        'ej:bjt-3-1c-recta-carga',
        'ej:bjt-3-2-realimentacion-colector',
        'ej:bjt-3-3-fuente-dual',
        'ej:bjt-3-4-diseno-polarizacion-universal'
      ],
      'bjt-ac': [
        'sec:e1-u4-parametros-hibridos-pi',
        'sec:e1-u4-configuraciones-comparativa',
        'ej:bjt-3-5-colector-comun',
        'ej:bjt-3-6-pequena-senal-ec',
        'ej:bjt-3-6b-ganancia-tension-ec',
        'ej:bjt-3-7-emisor-degenerado',
        'ej:bjt-3-8-base-comun'
      ]
    },
    'circuitos-3': {
      'tc3-u1': [
        'sec:tc3-u1-funciones-red',
        'ej:tc3-1-7-polinomios-hurwitz',
        'sec:tc3-u1-partes-reconstruccion',
        'ej:tc3-1-4-parte-par-impar',
        'ej:tc3-1-6-reconstruccion-gewertz',
        'sec:tc3-u1-aproximaciones-filtros',
        'ej:tc3-1-9-transformacion-frecuencia',
        'sec:tc3-u1-normalizacion-retardo',
        'ej:tc3-1-5-normalizacion-valores-completo',
        'ej:tc3-1-2-normalizacion',
        'ej:tc3-1-8-desnormalizacion-filtro-complejo',
        'ej:tc3-1-3-retardo-grupo-allpass',
        'sec:tc3-u1-modos-frecuenciales-bode-nyquist',
        'ej:tc3-1-1-bode-transferencia'
      ],
      'tc3-u2': [
        'sec:tc3-u2-opamp-modelos-topologias-lineales',
        'sec:tc3-u2-circuitos-lineales-rotadores-fase-allpass',
        'sec:tc3-u2-nic-giradores-simuladores-inductancia',
        'ej:tc3-2-3-nic-resistencia-negativa',
        'ej:tc3-2-4-simulador-inductancia-ao',
        'sec:tc3-u2-gic-antoniou',
        'ej:tc3-2-1-gic-antoniou-inductancia',
        'sec:tc3-u2-fdnr-bruton',
        'ej:tc3-2-2-fdnr-elemento-d',
        'ej:tc3-2-5-fdnr-dimensionamiento',
        'sec:tc3-u2-capacitores-conmutados',
        'sec:tc3-u2-linealidad-saturacion-bartlett'
      ],
      'tc3-u3': [
        'sec:tc3-u3-funciones-pr',
        'ej:tc3-3-4-funcion-real-positiva-pr',
        'sec:tc3-u3-teorema-foster-lc',
        'sec:tc3-u3-foster-1-2-lc',
        'ej:tc3-3-1-foster-lc',
        'sec:tc3-u3-cauer-1-2-lc',
        'ej:tc3-3-2-cauer-lc',
        'ej:tc3-3-5-cauer-2-lc',
        'sec:tc3-u3-sintesis-rc-rl',
        'ej:tc3-3-3-sintesis-rc-foster',
        'ej:tc3-3-6-sintesis-rc-cauer-1',
        'sec:tc3-u3-funciones-minimas-preambulo',
        'sec:tc3-u3-metodo-brune',
        'sec:tc3-u3-metodo-bott-duffin',
        'sec:tc3-u3-metodo-miyata',
        'sec:tc3-u3-tabla-resumen'
      ],
      'tc3-u4': [
        'sec:tc3-u4-cuadripolos-fundamentos-matrices',
        'sec:tc3-u4-interconexion-ensayo-brune',
        'sec:tc3-u4-topologias-bartlett',
        'ej:tc3-4-2-filtro-doble-t-notch',
        'ej:tc3-4-3-cuadripolo-t-puenteada',
        'ej:tc3-4-5-teorema-biseccion-bartlett',
        'sec:tc3-u4-mai-propiedades',
        'ej:tc3-4-1-mai-propiedades',
        'sec:tc3-u4-mai-calculos-transferencia',
        'ej:tc3-4-4-mai-operacional',
        'sec:tc3-u4-sintesis-activa-estructuras'
      ],
      'tc3-u5': [
        'sec:tc3-u5-teoria-imagen',
        'ej:tc3-5-1-parametros-imagen',
        'ej:tc3-5-4-redes-iterativas-desadaptadas',
        'sec:tc3-u5-parametros-s',
        'ej:tc3-5-2-coeficiente-reflexion-roe',
        'ej:tc3-5-3-parametros-s-atenuador',
        'ej:tc3-5-5-carta-smith-analitica',
        'sec:tc3-u5-filtros-imagen-zobel-atenuadores'
      ],
      'tc3-u6': [
        'sec:tc3-u6-sintesis-transferencias-vacio-cargados',
        'sec:tc3-u6-metodo-darlington-doblemente-cargados',
        'sec:tc3-u6-sintesis-rc-guillemin-ozaki-fialkow'
      ]
    }
  },

  _parseSectionHeader(rawTitle, fallbackNum) {
    const clean = String(rawTitle || '').trim();
    const m = /^(\d+\.\d+)\s+(.+)$/.exec(clean);
    if (m) {
      return { codeLabel: `Apunte ${m[1]}`, cleanTitle: m[2].trim() };
    }
    return { codeLabel: `Apunte ${fallbackNum}`, cleanTitle: clean };
  },

  getBanco(materiaId) {
    if (typeof BANCO_MATERIAS !== 'undefined' && Array.isArray(BANCO_MATERIAS[materiaId])) {
      return BANCO_MATERIAS[materiaId];
    }
    if (materiaId === 'electronica-1' && typeof BANCO_EJERCICIOS !== 'undefined') {
      return BANCO_EJERCICIOS;
    }
    return [];
  },

  getManualUnit(materiaId, unidadId) {
    if (typeof MANUALES_TEORIA === 'undefined' || !MANUALES_TEORIA[materiaId]) return null;
    const manual = MANUALES_TEORIA[materiaId];
    return (manual.unidades || []).find((u) => u.id === unidadId) || null;
  },

  _extractTheoryTitle(html, fallbackTitle) {
    if (!html) return fallbackTitle;
    const match = /<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/i.exec(html);
    if (match && match[1]) {
      const stripped = match[1].replace(/<[^>]*>/g, '').replace(/\$/g, '').trim();
      if (stripped.length > 3) {
        return stripped
          .replace(/^Fundamento Teórico:\s*/i, '')
          .replace(/^Teoría:\s*/i, '')
          .trim();
      }
    }
    return `Conceptos previos: ${(fallbackTitle || '').replace(/\$/g, '')}`;
  },

  buildUnitSequence(materiaId, unidadId) {
    const materia = typeof MATERIAS_CONFIG !== 'undefined' ? MATERIAS_CONFIG[materiaId] : null;
    const unidades = (materia && materia.unidades) || [];
    const unidad = unidades.find((u) => u.id === unidadId) || { id: unidadId, numero: 1, titulo: 'Unidad' };
    const banco = this.getBanco(materiaId);
    const ejerciciosUnidad = banco.filter((ej) => ej.categoria === unidadId);
    const manualUnit = this.getManualUnit(materiaId, unidadId);

    const sequence = [];
    let lastTheoryId = null;

    const pushSection = (sec, idx) => {
      const parsed = this._parseSectionHeader(sec.titulo, `${unidad.numero}.${idx + 1}`);
      const theoryId = `manual::${sec.id}`;
      sequence.push({
        id: theoryId,
        kind: 'theory',
        codeLabel: parsed.codeLabel,
        title: parsed.cleanTitle,
        subtitle: 'Desarrollo teórico de la unidad',
        contentHtml: sec.contenido,
        circuitoSvg: null,
        linkedExerciseId: null,
        linkedExerciseIds: [],
        manualSectionId: sec.id,
        durationLabel: 'Lectura de cátedra'
      });
      lastTheoryId = theoryId;
    };

    const pushExercise = (ej, idxDisplay) => {
      sequence.push({
        id: `ej::${ej.id}`,
        kind: 'exercise',
        codeLabel: `Ejercicio ${unidad.numero}.${idxDisplay}`,
        title: ej.titulo,
        dificultad: ej.dificultad || 'Práctica',
        totalPasos: (ej.pasos || []).length,
        ejercicioId: ej.id,
        ejercicio: ej,
        linkedTheoryId: lastTheoryId
      });
    };

    if (manualUnit && Array.isArray(manualUnit.secciones) && manualUnit.secciones.length > 0) {
      const secById = new Map(manualUnit.secciones.map((s, i) => [s.id, { sec: s, idx: i }]));
      const ejById = new Map(ejerciciosUnidad.map((e, i) => [e.id, { ej: e, idx: i + 1 }]));
      const usedSecs = new Set();
      const usedEjs = new Set();
      const mapped = this.CURRICULUM_MAP[materiaId] && this.CURRICULUM_MAP[materiaId][unidadId];

      if (Array.isArray(mapped) && mapped.length > 0) {
        mapped.forEach((token) => {
          if (token.startsWith('sec:')) {
            const id = token.slice(4);
            const found = secById.get(id);
            if (found && !usedSecs.has(id)) {
              usedSecs.add(id);
              pushSection(found.sec, found.idx);
            }
          } else if (token.startsWith('ej:')) {
            const id = token.slice(3);
            const found = ejById.get(id);
            if (found && !usedEjs.has(id)) {
              usedEjs.add(id);
              pushExercise(found.ej, found.idx);
            }
          }
        });
      } else {
        // Intercalado proporcional automático si hubiera una unidad con manual sin mapa explícito
        const secs = manualUnit.secciones;
        const ejs = ejerciciosUnidad;
        const perSec = ejs.length > 0 ? Math.ceil(ejs.length / secs.length) : 0;
        let ejCursor = 0;
        secs.forEach((sec, sIdx) => {
          usedSecs.add(sec.id);
          pushSection(sec, sIdx);
          for (let k = 0; k < perSec && ejCursor < ejs.length; k++, ejCursor++) {
            const ej = ejs[ejCursor];
            usedEjs.add(ej.id);
            pushExercise(ej, ejCursor + 1);
          }
        });
      }

      // Salvaguarda: asegurar cobertura del 100% de secciones y ejercicios
      manualUnit.secciones.forEach((sec, idx) => {
        if (!usedSecs.has(sec.id)) pushSection(sec, idx);
      });
      ejerciciosUnidad.forEach((ej, idx) => {
        if (!usedEjs.has(ej.id)) pushExercise(ej, idx + 1);
      });
    } else if (ejerciciosUnidad.length > 0) {
      let lastTheoryNorm = '';
      ejerciciosUnidad.forEach((ej, idx) => {
        const numDisplay = `${unidad.numero}.${idx + 1}`;
        const rawTheory = (ej.teoria || '').trim();
        const normTheory = rawTheory.replace(/\s+/g, ' ').trim();

        if (rawTheory && normTheory !== lastTheoryNorm) {
          const theoryId = `teoria::${ej.id}`;
          sequence.push({
            id: theoryId,
            kind: 'theory',
            codeLabel: `Apunte ${numDisplay}`,
            title: this._extractTheoryTitle(rawTheory, ej.titulo),
            subtitle: 'Síntesis conceptual necesaria antes de practicar',
            contentHtml: rawTheory,
            circuitoSvg: null,
            linkedExerciseId: ej.id,
            linkedExerciseIds: [],
            durationLabel: 'Lectura previa (~2 min)'
          });
          lastTheoryNorm = normTheory;
          lastTheoryId = theoryId;
        }

        pushExercise(ej, idx + 1);
      });
    }

    // Anotar enlaces siguiente ítem y bloques de ejercicios por cada apunte
    let currentTheoryItem = null;
    for (let i = 0; i < sequence.length; i++) {
      const item = sequence[i];
      const next = sequence[i + 1] || null;
      item.nextItemId = next ? next.id : null;
      item.nextItemKind = next ? next.kind : null;

      if (item.kind === 'theory') {
        currentTheoryItem = item;
        if (next && next.kind === 'exercise') {
          item.linkedExerciseId = next.ejercicioId;
        }
      } else if (item.kind === 'exercise' && currentTheoryItem) {
        if (!Array.isArray(currentTheoryItem.linkedExerciseIds)) {
          currentTheoryItem.linkedExerciseIds = [];
        }
        currentTheoryItem.linkedExerciseIds.push(item.ejercicioId);
      }
    }

    return sequence;
  },

  isStrictOrderForSubject(materiaId) {
    const auth = window.AuthUI;
    if (!auth || !auth.currentProfile) return true;
    const role = auth.currentProfile.role;
    if (role === 'admin' || role === 'teacher') return false;

    const enrollments = [];
    if (Array.isArray(auth.currentEnrollments)) {
      auth.currentEnrollments.forEach((enr) => {
        const c = enr && enr.course ? enr.course : enr;
        if (c && c.id) enrollments.push(c);
      });
    }
    if (auth.currentCourse && !enrollments.some((c) => c.id === auth.currentCourse.id)) {
      enrollments.push(auth.currentCourse);
    }

    const matching = enrollments.filter(
      (c) =>
        c &&
        (c.subject_id === materiaId ||
          (Array.isArray(c.default_subjects) && c.default_subjects.includes(materiaId)))
    );

    if (matching.length === 0) return true;
    // Si al menos una comisión de esa materia habilitó repaso libre (strict_order === false), respeta esa apertura
    if (matching.some((c) => c.strict_order === false)) return false;
    return true;
  },

  isExerciseCompleted(ej, progressData) {
    if (!ej || !progressData) return false;
    const rec = progressData[ej.id];
    const total = Array.isArray(ej.pasos) ? ej.pasos.length : 0;
    return !!(rec && Array.isArray(rec.pasosCompletados) && total > 0 && rec.pasosCompletados.length >= total);
  },

  isTheoryRead(item, progressData) {
    if (!item || !progressData) return false;
    if (progressData.__teoriasLeidas && progressData.__teoriasLeidas[item.id]) {
      return true;
    }
    // Retrocompatibilidad: si el alumno ya resolvió al menos 1 paso de algún ejercicio asociado al bloque, el apunte se considera visto
    const linkedIds = Array.isArray(item.linkedExerciseIds) && item.linkedExerciseIds.length > 0
      ? item.linkedExerciseIds
      : (item.linkedExerciseId ? [item.linkedExerciseId] : []);
    for (const exId of linkedIds) {
      if (progressData[exId]) {
        const steps = progressData[exId].pasosCompletados;
        if (Array.isArray(steps) && steps.length > 0) return true;
      }
    }
    return false;
  },

  getUnitSequenceWithStatus(materiaId, unidadId, progressData) {
    const items = this.buildUnitSequence(materiaId, unidadId);
    const strict = this.isStrictOrderForSubject(materiaId);
    let foundFirstPending = false;
    let prevItem = null;

    return items.map((item) => {
      const done =
        item.kind === 'theory'
          ? this.isTheoryRead(item, progressData)
          : this.isExerciseCompleted(item.ejercicio, progressData);

      let status = 'locked';
      let accessible = false;

      if (done) {
        status = 'done';
        accessible = true;
      } else if (!foundFirstPending) {
        foundFirstPending = true;
        status = 'current';
        accessible = true;
      } else if (!strict) {
        status = 'available';
        accessible = true;
      } else {
        status = 'locked';
        accessible = false;
      }

      const requiresLabel = prevItem ? prevItem.codeLabel : 'el bloque anterior';
      prevItem = item;

      return {
        ...item,
        status,
        accessible,
        requiresLabel
      };
    });
  },

  markTheoryRead(progressData, theoryId) {
    const next = { ...(progressData || {}) };
    next.__teoriasLeidas = { ...(next.__teoriasLeidas || {}), [theoryId]: true };
    return next;
  },

  saveLastAccess(progressData, { unidadId, itemId, kind, title, codeLabel }) {
    const next = { ...(progressData || {}) };
    next.__ultimoAcceso = {
      unidadId,
      itemId,
      kind,
      title,
      codeLabel,
      updatedAt: Date.now()
    };
    return next;
  },

  getSubjectSummaryStats(userId, materiaId) {
    const materia = typeof MATERIAS_CONFIG !== 'undefined' ? MATERIAS_CONFIG[materiaId] : null;
    if (!materia) return null;

    let progressData = {};
    try {
      const raw = localStorage.getItem(`qbik_progreso_${userId}_${materiaId}`);
      if (raw) progressData = JSON.parse(raw);
    } catch (e) {}

    let totalExercises = 0;
    let doneExercises = 0;
    let nextItem = null;
    let nextUnidad = null;

    const unidades = materia.unidades || [];
    for (const u of unidades) {
      const seq = this.getUnitSequenceWithStatus(materiaId, u.id, progressData);
      seq.forEach((it) => {
        if (it.kind === 'exercise') {
          totalExercises++;
          if (it.status === 'done') doneExercises++;
        }
        if (!nextItem && it.status === 'current') {
          nextItem = it;
          nextUnidad = u;
        }
      });
    }

    const pct = totalExercises > 0 ? Math.round((doneExercises / totalExercises) * 100) : 0;
    return {
      materia,
      progressData,
      totalExercises,
      doneExercises,
      pct,
      nextItem,
      nextUnidad,
      lastAccess: progressData.__ultimoAcceso || null
    };
  },

  getRecommendedNextForHome(profile, enabledSubjects) {
    if (!profile || !Array.isArray(enabledSubjects) || enabledSubjects.length === 0) return null;

    let bestCandidate = null;
    let latestTs = -1;

    for (const sid of enabledSubjects) {
      const summary = this.getSubjectSummaryStats(profile.id, sid);
      if (!summary) continue;

      if (summary.lastAccess && (summary.lastAccess.updatedAt || 0) > latestTs && summary.nextItem) {
        latestTs = summary.lastAccess.updatedAt || 0;
        bestCandidate = summary;
      } else if (!bestCandidate && summary.nextItem) {
        bestCandidate = summary;
      } else if (!bestCandidate) {
        bestCandidate = summary;
      }
    }

    return bestCandidate;
  }
};
