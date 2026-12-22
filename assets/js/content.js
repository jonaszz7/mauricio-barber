/**
 * Camada de conteúdo do site público.
 * Usa a API REST do Supabase (somente leitura pública) quando configurado.
 * Se não estiver configurado ou estiver fora do ar, devolve o conteúdo padrão.
 */

import { SITE_CONFIG, isSupabaseConfigured, supabaseBaseUrl } from './config.js';
import { cloneSeed, mergeContent } from './seed.js?v=20261222';

function fetchWithTimeout(url, options = {}, timeoutMs = 7000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
}

/**
 * Cabeçalhos públicos do Supabase.
 * - Chave legada "anon public" (JWT, começa com eyJ): vai em apikey e Authorization.
 * - Chave nova "Publishable key" (sb_publishable_...): vai somente em apikey,
 *   como recomenda a documentação do Supabase (não é um JWT).
 */
function publicHeaders(key, extra = {}) {
  const headers = { apikey: key, ...extra };
  if (key.split('.').length === 3) headers.Authorization = `Bearer ${key}`;
  return headers;
}

/**
 * Carrega o conteúdo publicado.
 * @returns {Promise<{ content: object, source: 'supabase'|'seed', version: number, updatedAt: string|null, error?: string }>}
 */
export async function loadPublicContent() {
  const fallback = () => ({
    content: cloneSeed(),
    source: 'seed',
    version: 0,
    updatedAt: null
  });

  if (!isSupabaseConfigured()) return fallback();

  const base = supabaseBaseUrl();
  const key = SITE_CONFIG.supabaseAnonKey.trim();

  try {
    const response = await fetchWithTimeout(
      `${base}/rest/v1/site_content?id=eq.1&select=content,version,updated_at`,
      {
        headers: publicHeaders(key, { Accept: 'application/json' }),
        cache: 'no-store'
      }
    );

    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const rows = await response.json();
    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row || !row.content || typeof row.content !== 'object') {
      return { ...fallback(), error: 'Conteúdo ainda não publicado' };
    }

    return {
      content: mergeContent(row.content),
      source: 'supabase',
      version: Number(row.version) || 1,
      updatedAt: row.updated_at || null
    };
  } catch (error) {
    console.warn('[Maurício Barber] Não foi possível carregar o conteúdo publicado; usando conteúdo padrão.', error);
    return { ...fallback(), error: 'Falha ao carregar conteúdo' };
  }
}

/**
 * Envia uma mensagem do formulário de contato pela função RPC pública.
 * @returns {Promise<{ ok: boolean, reason?: 'unconfigured'|'invalid'|'rate_limit'|'network' }>}
 */
export async function sendContactMessage({ name, phone, message, honeypot = '' }) {
  if (!isSupabaseConfigured()) return { ok: false, reason: 'unconfigured' };

  const base = supabaseBaseUrl();
  const key = SITE_CONFIG.supabaseAnonKey.trim();

  try {
    const response = await fetchWithTimeout(
      `${base}/rest/v1/rpc/submit_message`,
      {
        method: 'POST',
        headers: publicHeaders(key, {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        }),
        body: JSON.stringify({
          p_name: name,
          p_phone: phone,
          p_message: message,
          p_honeypot: honeypot
        })
      },
      9000
    );

    if (response.ok) return { ok: true };

    let detail = '';
    try {
      const body = await response.json();
      detail = `${body.code || ''} ${body.message || ''}`.toLowerCase();
    } catch {
      /* corpo não-JSON */
    }

    if (detail.includes('rate_limit')) return { ok: false, reason: 'rate_limit' };
    if (detail.includes('invalid_input')) return { ok: false, reason: 'invalid' };
    return { ok: false, reason: 'network' };
  } catch (error) {
    console.warn('[Maurício Barber] Falha ao enviar mensagem.', error);
    return { ok: false, reason: 'network' };
  }
}
