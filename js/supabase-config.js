/**
 * CONFIGURACIÓN DE SUPABASE - QBIK CÁTEDRA INTERACTIVA
 * --------------------------------------------------------------------------
 * Para activar el backend real en producción:
 * 1. Crea un proyecto gratuito en https://supabase.com
 * 2. Ejecuta el archivo `supabase/schema.sql` en el SQL Editor de Supabase.
 * 3. Pega debajo tu Project URL y tu anon public key (Settings -> API).
 *
 * Mientras `url` o `anonKey` estén vacíos, la plataforma funcionará
 * automáticamente en "Modo Demo Local" (persistido en localStorage) para
 * que puedas probar Login, Panel Admin, Cursos, Rachas y Scoreboards al instante.
 */

window.SUPABASE_CONFIG = {
  url: 'https://oqcqhbajwamfglphzgub.supabase.co',
  anonKey: 'sb_publishable_o9g2MEuhtYeuTMxOEuISEg_ITZcNWn6',
  forceDemoMode: false
};
