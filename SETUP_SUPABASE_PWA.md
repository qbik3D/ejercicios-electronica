# Guía de Configuración: PWA, Supabase y Gamificación (Qbik Cátedra)

Esta plataforma ya cuenta con **PWA instalable (Service Worker + Manifest)**, **Autenticación**, **Panel de Administración**, **Asignación de Materias por Curso** y **Gamificación Semanal**.

Por defecto, si no cargás credenciales de Supabase, la aplicación funciona automáticamente en **Modo Demo Local** (usando `localStorage`) con cursos y alumnos de ejemplo para que puedas probar todo de inmediato.

---

## 1. Activar Backend Real con Supabase (Auth + PostgreSQL + RLS)

1. Crea un proyecto gratuito en [supabase.com](https://supabase.com).
2. En el menú lateral de tu proyecto, entrá a **SQL Editor → New Query**.
3. Copiá y pegá todo el contenido del archivo [`supabase/schema.sql`](supabase/schema.sql) y hacé clic en **Run**.
   * Esto crea las tablas `courses`, `profiles`, `weekly_activity`, `user_progress`, `gamification_events` y `app_settings`.
   * Configura automáticamente las políticas de seguridad **RLS** (cada alumno solo accede a lo suyo; el administrador ve y edita todo).
   * Crea las funciones seguras `get_course_scoreboard`, `get_individual_scoreboard` y `redeem_course_invite_code`.
4. *(Opcional)* En Supabase, andá a **Authentication → Providers → Email**:
   * Podés desactivar **Confirm email** durante pruebas o dejarlo activado para producción.
5. En Supabase, andá a **Project Settings → API** y copiá:
   * **Project URL**
   * **anon public key**
6. Abrí [`js/supabase-config.js`](js/supabase-config.js) y pegá ambos valores:
   ```js
   window.SUPABASE_CONFIG = {
     url: 'https://tu-proyecto.supabase.co',
     anonKey: 'tu-anon-public-key',
     forceDemoMode: false
   };
   ```

---

## 2. Crear tu Primer Usuario Administrador

1. Registrate normalmente desde la pantalla de **Crear Cuenta** de la app web.
2. En el **SQL Editor** de Supabase, ejecutá reemplazando tu email:
   ```sql
   update public.profiles
   set role = 'admin',
       approved = true,
       enabled_subjects = array['electronica-1', 'circuitos-3', 'electronica-aplicada-1', 'electronica-2']
   where email = 'tu-email@ejemplo.com';
   ```
3. Recargá la aplicación: aparecerá el botón **⚙️ Admin** en la barra superior.
4. Desde el **Panel Admin** podés:
   * Crear **Cursos / Comisiones** y generar sus **códigos de invitación** (ej. `TC3-26`).
   * Definir qué materias se habilitan por defecto en cada curso.
   * Asignar o quitar materias individualmente a cualquier alumno.
   * Ajustar la **meta semanal**, los **costos de Escudos/Boosts**, pasos de la **Misión de Rescate** y el **Desafío Semanal activo**.

---

## 3. Publicar como PWA Instalable (HTTPS obligatorio)

Los Service Workers y la instalación en celulares/PC requieren **HTTPS** (o `http://localhost` en desarrollo):

* Podés subir la carpeta completa tal cual (sin paso de compilación/build) a **Netlify**, **Vercel**, **Cloudflare Pages**, **GitHub Pages** o tu hosting con SSL (`qbik.com.ar`).
* Al acceder por HTTPS:
  * Chrome, Edge, Android y Safari iOS permiten instalar **Qbik Cátedra** como app nativa.
  * Los compendios teóricos y bancos de ejercicios quedan cacheados en el dispositivo para estudiar **sin conexión**.
  * Si un alumno resuelve ejercicios offline, su progreso se encola localmente y se sincroniza automáticamente al recuperar internet.

> **Nota al actualizar archivos en producción:** cada vez que modifiques los bancos de ejercicios o scripts, incrementá `CACHE_NAME` en [`sw.js`](sw.js) (por ejemplo `'qbik-catedra-v3.1'`) para que los dispositivos instalados actualicen su caché.
