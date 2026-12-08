/**
 * GESTOR PWA - QBIK CÁTEDRA INTERACTIVA
 * Registra el Service Worker, maneja el prompt de instalación y sincroniza offline.
 */

window.PwaManager = {
  deferredPrompt: null,
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  isStandalone: false,
  swRegistration: null,

  init() {
    this.isStandalone =
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true;

    this.registrarServiceWorker();
    this.configurarEventosInstalacion();
    this.configurarEventosConectividad();
    this.updateOnlineIndicator();
  },

  registrarServiceWorker() {
    if (!('serviceWorker' in navigator)) return;

    const esOrigenSeguro =
      window.location.protocol === 'https:' ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';

    if (!esOrigenSeguro) {
      // Evita error en file:// cuando se abre localmente sin servidor HTTP
      return;
    }

    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        this.swRegistration = reg;
      })
      .catch((err) => {
        console.warn('No se pudo registrar el Service Worker:', err);
      });
  },

  configurarEventosInstalacion() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredPrompt = e;
      this.mostrarControlesInstalacion();
    });

    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      this.isStandalone = true;
      this.ocultarControlesInstalacion();
      if (window.GamificationUI && typeof window.GamificationUI.showToast === 'function') {
        window.GamificationUI.showToast({
          icon: '📲',
          title: '¡App instalada!',
          subtitle: 'Ya podés abrir Qbik Cátedra desde tu pantalla de inicio.',
          tone: 'emerald'
        });
      }
    });
  },

  configurarEventosConectividad() {
    window.addEventListener('online', async () => {
      this.isOnline = true;
      this.updateOnlineIndicator();
      if (window.DataService && typeof window.DataService.flushPendingSync === 'function') {
        try {
          const synced = await window.DataService.flushPendingSync();
          if (synced > 0 && window.GamificationUI) {
            window.GamificationUI.showToast({
              icon: '☁️',
              title: 'Progreso sincronizado',
              subtitle: `Se subieron ${synced} cambios pendientes a la nube.`,
              tone: 'blue'
            });
          }
        } catch (err) {
          console.warn('Error al sincronizar cola pendiente:', err);
        }
      }
    });

    window.addEventListener('offline', () => {
      this.isOnline = false;
      this.updateOnlineIndicator();
      if (window.GamificationUI) {
        window.GamificationUI.showToast({
          icon: '📡',
          title: 'Modo sin conexión',
          subtitle: 'Podés seguir practicando. Tu avance se guardará al volver internet.',
          tone: 'amber'
        });
      }
    });
  },

  updateOnlineIndicator() {
    const badge = document.getElementById('offline-badge');
    if (!badge) return;
    if (this.isOnline) {
      badge.classList.add('hidden');
      badge.classList.remove('inline-flex');
    } else {
      badge.classList.remove('hidden');
      badge.classList.add('inline-flex');
    }
  },

  mostrarControlesInstalacion() {
    if (this.isStandalone) return;

    const btnHeader = document.getElementById('btn-install-pwa');
    if (btnHeader) {
      btnHeader.classList.remove('hidden');
      btnHeader.classList.add('inline-flex');
    }

    const btnSidebar = document.getElementById('btn-install-pwa-sidebar');
    if (btnSidebar) {
      btnSidebar.classList.remove('hidden');
      btnSidebar.classList.add('flex');
    }

    const banner = document.getElementById('pwa-install-banner');
    if (banner) {
      const dismissedUntil = parseInt(localStorage.getItem('qbik_pwa_banner_dismissed_until') || '0', 10);
      if (Date.now() > dismissedUntil) {
        banner.classList.remove('hidden');
      }
    }
  },

  ocultarControlesInstalacion() {
    const btnHeader = document.getElementById('btn-install-pwa');
    if (btnHeader) {
      btnHeader.classList.add('hidden');
      btnHeader.classList.remove('inline-flex');
    }

    const btnSidebar = document.getElementById('btn-install-pwa-sidebar');
    if (btnSidebar) {
      btnSidebar.classList.add('hidden');
      btnSidebar.classList.remove('flex');
    }

    const banner = document.getElementById('pwa-install-banner');
    if (banner) banner.classList.add('hidden');
  },

  async promptInstall() {
    if (!this.deferredPrompt) return;
    try {
      this.deferredPrompt.prompt();
      const choiceResult = await this.deferredPrompt.userChoice;
      if (choiceResult && choiceResult.outcome === 'accepted') {
        this.ocultarControlesInstalacion();
      }
      this.deferredPrompt = null;
    } catch (err) {
      console.warn('Error al lanzar instalación PWA:', err);
    }
  },

  dismissBanner() {
    // Ocultar por 7 días
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    localStorage.setItem('qbik_pwa_banner_dismissed_until', String(Date.now() + sevenDaysMs));
    const banner = document.getElementById('pwa-install-banner');
    if (banner) banner.classList.add('hidden');
  }
};
