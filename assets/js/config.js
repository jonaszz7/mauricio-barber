/**
 * Configuração pública do site.
 *
 * Preencha os dois campos abaixo com os dados do SEU projeto Supabase
 * (Project Settings → API):
 *   - supabaseUrl:      https://SEU-PROJETO.supabase.co
 *   - supabaseAnonKey:  chave "anon public"
 *
 * Esses dois valores são públicos por natureza (ficam visíveis no navegador).
 * NUNCA coloque aqui a chave "service_role": ela dá acesso total ao banco.
 *
 * Enquanto estiver vazio, o site público funciona com o conteúdo padrão
 * (assets/js/seed.js) e o formulário de contato abre o WhatsApp.
 * O painel administrativo só funciona depois de configurar o Supabase.
 */

export const SITE_CONFIG = {
  supabaseUrl: '',
  supabaseAnonKey: '',
  imagesBucket: 'site-images',
  adminPath: 'admin/'
};

/** Retorna true quando URL e chave anon do Supabase parecem válidas. */
export function isSupabaseConfigured() {
  const url = String(SITE_CONFIG.supabaseUrl || '').trim();
  const key = String(SITE_CONFIG.supabaseAnonKey || '').trim();
  return /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url) && key.length > 30;
}

/** URL base do Supabase sem barra final. */
export function supabaseBaseUrl() {
  return String(SITE_CONFIG.supabaseUrl || '').trim().replace(/\/+$/, '');
}
