/**
 * MOTOR DE PROGRESIÓN PEDAGÓGICA SECUENCIAL - QBIK CÁTEDRA UNLaM
 * Intercala tarjetas teóricas previas antes de cada bloque de ejercicios y
 * gestiona el desbloqueo ordenado respetando siempre los contenidos aprobados.
 */

window.SequenceEngine = {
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
    let lastTheoryNorm = '';
    let lastTheoryId = null;

    if (ejerciciosUnidad.length > 0) {
      ejerciciosUnidad.forEach((ej, idx) => {
        const numDisplay = `${unidad.numero}.${idx + 1}`;
        const rawTheory = (ej.teoria || '').trim();
        const normTheory = rawTheory.replace(/\s+/g, ' ').trim();

        if (rawTheory && normTheory !== lastTheoryNorm) {
          const theoryId = `teoria::${ej.id}`;
          sequence.push({
            id: theoryId,
            kind: 'theory',
            codeLabel: `Teoría ${numDisplay}`,
            title: this._extractTheoryTitle(rawTheory, ej.titulo),
            subtitle: 'Síntesis conceptual necesaria antes de practicar',
            contentHtml: rawTheory,
            circuitoSvg: null,
            linkedExerciseId: ej.id,
            durationLabel: 'Lectura previa (~2 min)'
          });
          lastTheoryNorm = normTheory;
          lastTheoryId = theoryId;
        }

        sequence.push({
          id: `ej::${ej.id}`,
          kind: 'exercise',
          codeLabel: `Ejercicio ${numDisplay}`,
          title: ej.titulo,
          dificultad: ej.dificultad || 'Práctica',
          totalPasos: (ej.pasos || []).length,
          ejercicioId: ej.id,
          ejercicio: ej,
          linkedTheoryId: lastTheoryId
        });
      });
    } else if (manualUnit && Array.isArray(manualUnit.secciones)) {
      manualUnit.secciones.forEach((sec, idx) => {
        sequence.push({
          id: `manual::${sec.id}`,
          kind: 'theory',
          codeLabel: `Sección ${unidad.numero}.${idx + 1}`,
          title: sec.titulo,
          subtitle: 'Desarrollo teórico de la unidad',
          contentHtml: sec.contenido,
          circuitoSvg: null,
          linkedExerciseId: null,
          manualSectionId: sec.id,
          durationLabel: 'Lectura de cátedra (~4 min)'
        });
      });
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
    // Retrocompatibilidad: si el alumno ya resolvió al menos 1 paso del ejercicio asociado, su teoría se considera vista
    if (item.linkedExerciseId && progressData[item.linkedExerciseId]) {
      const steps = progressData[item.linkedExerciseId].pasosCompletados;
      if (Array.isArray(steps) && steps.length > 0) return true;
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
