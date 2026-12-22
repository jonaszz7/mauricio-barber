/**
 * Painel administrativo da Maurício Barber.
 * Autenticação: Supabase Auth (e-mail + senha). Autorização: tabela admin_users + RLS.
 * Conteúdo: tabela site_content (linha única, id = 1) com controle de versão.
 * Fotos: bucket site-images. Mensagens: tabela messages.
 */

import { SITE_CONFIG, isSupabaseConfigured, supabaseBaseUrl } from './config.js';
import { cloneSeed, mergeContent } from './seed.js?v=20261222';
import { icon, hasIcon } from './icons.js';
import {
  escapeHtml,
  safeHttpUrl,
  normalizeWhatsAppNumber,
  digitsOnly,
  formatDateTimePtBr,
  uid
} from './utils.js?v=20261222';
import { renderTab, reviewPills, TAB_LABELS, ADMIN_TABS } from './admin-ui.js?v=20261222';

/* -------------------------------------------------------------------------- */
/* Estado                                                                     */
/* -------------------------------------------------------------------------- */

const state = {
  client: null,
  user: null,
  content: mergeContent({}),
  version: 0,
  updatedAt: null,
  rowExists: false,
  dirty: false,
  tab: 'inicio',
  saving: false,
  conflict: false,
  pendingDeletes: [],
  messages: [],
  messagesLoaded: false,
  messagesLoading: false,
  messagesError: null,
  messagesFilter: 'all',
  recovery: false,
  appReady: false,
  galleryUploading: false
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const VIEW_IDS = ['viewLoading', 'viewSetup', 'viewAuth', 'viewNewPassword', 'viewApp'];
const DEFAULT_AUTH_TITLE = 'Painel da Maurício Barber';
const DEFAULT_AUTH_LEAD = 'Entre com o e-mail e a senha da administradora para editar o site.';
const PRICE_TYPE = 'price';
const MAX_GALLERY_ITEMS = 60;
const STATUS_CSV_LABELS = { new: 'Nova', read: 'Lida', archived: 'Arquivada' };

/* -------------------------------------------------------------------------- */
/* Helpers gerais                                                             */
/* -------------------------------------------------------------------------- */

function showView(name) {
  for (const id of VIEW_IDS) {
    const el = document.getElementById(id);
    if (el) el.hidden = id !== name;
  }
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value ?? '';
}

function getByPath(path) {
  return String(path)
    .split('.')
    .reduce((acc, key) => (acc == null ? undefined : acc[key]), state.content);
}

function setByPath(path, value) {
  const keys = String(path).split('.');
  let cursor = state.content;
  for (let i = 0; i < keys.length - 1; i += 1) {
    const key = keys[i];
    if (cursor[key] == null || typeof cursor[key] !== 'object') cursor[key] = {};
    cursor = cursor[key];
  }
  cursor[keys[keys.length - 1]] = value;
}

function cloneValue(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/** Remove confirmações inválidas de avaliações importadas ou antigas. */
function normalizeContent(content) {
  const next = content && typeof content === 'object' ? content : mergeContent({});
  if (next.reviews && Array.isArray(next.reviews.items)) {
    next.reviews.items = next.reviews.items
      .filter((item) => item && typeof item === 'object')
      .map((item) => {
        const real = item.realConfirmed === true;
        const rating = Math.round(Number(item.rating));
        return {
          ...item,
          id: item.id || uid('rev'),
          rating: Number.isFinite(rating) ? Math.max(1, Math.min(5, rating)) : 5,
          realConfirmed: real,
          visible: real && item.visible !== false
        };
      });
  }
  if (next.gallery && Array.isArray(next.gallery.items)) {
    next.gallery.items = next.gallery.items.filter((item) => item && typeof item === 'object');
  }
  if (next.services && Array.isArray(next.services.items)) {
    next.services.items = next.services.items.filter((item) => item && typeof item === 'object');
  }
  return next;
}

/* -------------------------------------------------------------------------- */
/* Avisos visuais                                                             */
/* -------------------------------------------------------------------------- */

let toastTimer = null;

function toast(message, { type = 'success', duration = 4600 } = {}) {
  const el = $('#toast');
  if (!el) return;
  clearTimeout(toastTimer);
  el.className = `toast${type === 'error' ? ' toast--error' : ''}`;
  const iconName = type === 'error' ? 'alert' : type === 'success' ? 'check' : 'info';
  el.innerHTML = `${icon(iconName)}<span>${escapeHtml(message)}</span>`;
  el.hidden = false;
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, duration);
}

function showInlineAlert(el, message, type = 'error') {
  if (!el) return;
  el.textContent = message;
  el.className = `auth-alert${type === 'info' || type === 'success' ? ' auth-alert--info' : ''}`;
  el.hidden = false;
}

function hideInlineAlert(el) {
  if (!el) return;
  el.hidden = true;
  el.textContent = '';
}

function setButtonBusy(button, busy, busyLabel = 'Aguarde...') {
  if (!button) return;
  if (busy) {
    if (!button.dataset.idleHtml) button.dataset.idleHtml = button.innerHTML;
    button.disabled = true;
    button.textContent = busyLabel;
  } else {
    button.disabled = false;
    if (button.dataset.idleHtml) {
      button.innerHTML = button.dataset.idleHtml;
      delete button.dataset.idleHtml;
    }
  }
}

function askConfirm({ title = 'Confirmar', text = '', okLabel = 'Confirmar', danger = false } = {}) {
  return new Promise((resolve) => {
    const dialog = $('#confirmDialog');
    if (!dialog || typeof dialog.showModal !== 'function') {
      resolve(window.confirm(text || title));
      return;
    }
    $('#confirmTitle').textContent = title;
    $('#confirmText').textContent = text;
    const ok = $('#confirmOk');
    const cancel = $('#confirmCancel');
    ok.textContent = okLabel;
    ok.className = `btn btn--sm ${danger ? 'btn--danger' : 'btn--primary'}`;

    const finish = (value) => {
      ok.removeEventListener('click', onOk);
      cancel.removeEventListener('click', onCancel);
      dialog.removeEventListener('cancel', onCancelEvent);
      if (dialog.open) dialog.close();
      resolve(value);
    };
    const onOk = () => finish(true);
    const onCancel = () => finish(false);
    const onCancelEvent = (event) => {
      event.preventDefault();
      finish(false);
    };
    ok.addEventListener('click', onOk);
    cancel.addEventListener('click', onCancel);
    dialog.addEventListener('cancel', onCancelEvent);
    dialog.showModal();
  });
}

/* -------------------------------------------------------------------------- */
/* Autenticação                                                               */
/* -------------------------------------------------------------------------- */

function readAuthParams() {
  const search = new URLSearchParams(window.location.search.replace(/^\?/, ''));
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const pick = (key) => search.get(key) || hash.get(key) || '';
  return {
    type: pick('type'),
    code: pick('code'),
    error: pick('error'),
    errorCode: pick('error_code'),
    errorDescription: pick('error_description')
  };
}

function cleanAuthUrl() {
  if (!/^https?:$/.test(window.location.protocol)) return;
  try {
    window.history.replaceState(null, document.title, window.location.pathname);
  } catch {
    /* histórico indisponível */
  }
}

function adminRedirectUrl() {
  try {
    const url = new URL(window.location.href);
    url.hash = '';
    url.search = '';
    return url.href;
  } catch {
    return window.location.href;
  }
}

function authErrorMessage(error, context = 'auth') {
  const raw = String(error?.message || error || '').toLowerCase();
  const status = Number(error?.status) || 0;
  if (raw.includes('invalid login credentials')) return 'E-mail ou senha incorretos. Confira e tente novamente.';
  if (raw.includes('email not confirmed')) return 'Este e-mail ainda não foi confirmado. Verifique sua caixa de entrada.';
  if (raw.includes('too many requests') || raw.includes('rate limit') || status === 429 || raw.includes('over_email_send_rate_limit')) {
    return 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.';
  }
  if (raw.includes('failed to fetch') || raw.includes('networkerror') || raw.includes('load failed')) {
    return 'Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.';
  }
  if (raw.includes('password should be at least') || raw.includes('password is too short')) {
    return 'A senha precisa ter pelo menos 8 caracteres.';
  }
  if (raw.includes('should be different from the old')) return 'A nova senha precisa ser diferente da senha atual.';
  if (raw.includes('weak') && raw.includes('password')) return 'Escolha uma senha mais forte, com pelo menos 8 caracteres.';
  if (raw.includes('auth session missing') || raw.includes('session expired') || raw.includes('invalid refresh token')) {
    return 'Sua sessão expirou. Entre novamente ou solicite um novo link.';
  }
  if (raw.includes('email address') && raw.includes('invalid')) return 'Informe um e-mail válido.';
  if (raw.includes('signups not allowed') || raw.includes('signup is disabled')) {
    return 'O cadastro de novas contas está desativado. Peça para criarem sua conta no Supabase.';
  }
  if (raw.includes('user not found')) return 'Conta não encontrada.';
  if (raw.includes('invalid_grant') || raw.includes('code verifier') || raw.includes('expired')) {
    return 'O link expirou ou já foi usado. Solicite um novo link de recuperação.';
  }
  if (context === 'admin') {
    return 'Não foi possível verificar a permissão desta conta. Confirme se o arquivo supabase/schema.sql foi executado no projeto.';
  }
  return 'Não foi possível concluir a operação. Tente novamente.';
}

function setAuthAlert(message, type = 'error') {
  showInlineAlert($('#authAlert'), message, type);
}

function showLoginForm() {
  const loginForm = $('#loginForm');
  const recoveryForm = $('#recoveryForm');
  if (loginForm) loginForm.hidden = false;
  if (recoveryForm) recoveryForm.hidden = true;
  const showRecovery = $('#showRecovery');
  const showLogin = $('#showLogin');
  if (showRecovery) showRecovery.hidden = false;
  if (showLogin) showLogin.hidden = true;
  setText('authTitle', DEFAULT_AUTH_TITLE);
  setText('authLead', DEFAULT_AUTH_LEAD);
  hideInlineAlert($('#authAlert'));
}

function showNewPasswordView() {
  hideInlineAlert($('#newPasswordAlert'));
  const form = $('#newPasswordForm');
  if (form) form.reset();
  cleanAuthUrl();
  showView('viewNewPassword');
  window.scrollTo({ top: 0 });
  const input = $('#newPassword');
  if (input) input.focus({ preventScroll: true });
}

async function initAuth() {
  if (!isSupabaseConfigured() || !window.supabase?.createClient) {
    showView('viewSetup');
    return;
  }

  const params = readAuthParams();
  const urlError = params.error || params.errorCode;
  const hadRecoveryUrl = params.type === 'recovery' || Boolean(params.code);

  try {
    state.client = window.supabase.createClient(SITE_CONFIG.supabaseUrl.trim(), SITE_CONFIG.supabaseAnonKey.trim(), {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
  } catch (error) {
    console.error('[Admin] Falha ao iniciar o cliente Supabase.', error);
    showView('viewSetup');
    return;
  }

  state.client.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') {
      setTimeout(() => {
        state.recovery = true;
        showNewPasswordView();
      }, 0);
    } else if (event === 'SIGNED_OUT' && state.appReady) {
      setTimeout(() => {
        if (state.appReady) signOutAndShowAuth('Sua sessão foi encerrada. Entre novamente.', 'info');
      }, 0);
    }
  });

  try {
    const { data, error } = await state.client.auth.getSession();
    if (error) throw error;
    const session = data?.session;

    if (urlError) {
      cleanAuthUrl();
      showLoginForm();
      showView('viewAuth');
      setAuthAlert('O link de recuperação expirou ou não é mais válido. Solicite um novo link.', 'error');
      return;
    }

    if (!session) {
      if (hadRecoveryUrl) cleanAuthUrl();
      showLoginForm();
      showView('viewAuth');
      if (hadRecoveryUrl) {
        setAuthAlert('O link de recuperação expirou ou já foi usado. Solicite um novo link.', 'error');
      }
      return;
    }

    if (state.recovery || hadRecoveryUrl) {
      showNewPasswordView();
      return;
    }

    await enterApp(session.user);
  } catch (error) {
    console.error('[Admin] Falha ao restaurar a sessão.', error);
    showLoginForm();
    showView('viewAuth');
    setAuthAlert(authErrorMessage(error), 'error');
  }
}

async function onLoginSubmit(event) {
  event.preventDefault();
  const emailInput = $('#loginEmail');
  const passwordInput = $('#loginPassword');
  const submit = $('#loginSubmit');
  const email = String(emailInput?.value || '').trim();
  const password = String(passwordInput?.value || '');
  hideInlineAlert($('#authAlert'));

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    setAuthAlert('Informe um e-mail válido.', 'error');
    emailInput?.focus();
    return;
  }
  if (!password) {
    setAuthAlert('Digite sua senha.', 'error');
    passwordInput?.focus();
    return;
  }

  setButtonBusy(submit, true, 'Entrando...');
  try {
    const { data, error } = await state.client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (!data?.session || !data?.user) {
      setAuthAlert('Não foi possível iniciar a sessão. Tente novamente.', 'error');
      return;
    }

    let isAdmin = false;
    try {
      const rpc = await state.client.rpc('is_admin');
      if (rpc.error) throw rpc.error;
      isAdmin = rpc.data === true;
    } catch (rpcError) {
      console.error('[Admin] Falha ao verificar permissão.', rpcError);
      await state.client.auth.signOut().catch(() => {});
      setAuthAlert(authErrorMessage(rpcError, 'admin'), 'error');
      return;
    }

    if (!isAdmin) {
      await state.client.auth.signOut().catch(() => {});
      setAuthAlert(
        `A conta ${email} não está autorizada a acessar o painel. Fale com a pessoa responsável pela configuração do site.`,
        'error'
      );
      return;
    }

    $('#loginForm')?.reset();
    setButtonBusy(submit, false);
    await enterApp(data.user);
  } catch (error) {
    console.error('[Admin] Falha no login.', error);
    setAuthAlert(authErrorMessage(error), 'error');
  } finally {
    setButtonBusy(submit, false);
  }
}

async function onRecoverySubmit(event) {
  event.preventDefault();
  const email = String($('#recoveryEmail')?.value || '').trim();
  const submit = $('#recoverySubmit');
  hideInlineAlert($('#authAlert'));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    setAuthAlert('Informe um e-mail válido.', 'error');
    return;
  }
  setButtonBusy(submit, true, 'Enviando...');
  try {
    const { error } = await state.client.auth.resetPasswordForEmail(email, { redirectTo: adminRedirectUrl() });
    if (error) throw error;
    setAuthAlert(
      'Se este e-mail estiver cadastrado, você receberá um link para criar uma nova senha. Verifique também a caixa de spam.',
      'info'
    );
    $('#recoveryForm')?.reset();
  } catch (error) {
    console.error('[Admin] Falha ao enviar recuperação.', error);
    setAuthAlert(authErrorMessage(error), 'error');
  } finally {
    setButtonBusy(submit, false);
  }
}

async function onNewPasswordSubmit(event) {
  event.preventDefault();
  const alert = $('#newPasswordAlert');
  const submit = $('#newPasswordSubmit');
  const password = String($('#newPassword')?.value || '');
  const confirm = String($('#newPasswordConfirm')?.value || '');
  hideInlineAlert(alert);

  if (password.length < 8) {
    showInlineAlert(alert, 'A nova senha precisa ter pelo menos 8 caracteres.', 'error');
    $('#newPassword')?.focus();
    return;
  }
  if (password !== confirm) {
    showInlineAlert(alert, 'A confirmação não confere com a nova senha.', 'error');
    $('#newPasswordConfirm')?.focus();
    return;
  }

  setButtonBusy(submit, true, 'Salvando...');
  try {
    const { data, error } = await state.client.auth.updateUser({ password });
    if (error) throw error;
    const user = data?.user || state.user || (await state.client.auth.getUser()).data?.user;
    state.recovery = false;
    cleanAuthUrl();
    $('#newPasswordForm')?.reset();
    if (!user) {
      showLoginForm();
      showView('viewAuth');
      setAuthAlert('Senha alterada com sucesso. Entre com a nova senha.', 'info');
      return;
    }
    await enterApp(user);
    if (state.appReady) toast('Senha alterada com sucesso!', { type: 'success' });
  } catch (error) {
    console.error('[Admin] Falha ao alterar senha.', error);
    showInlineAlert(alert, authErrorMessage(error), 'error');
  } finally {
    setButtonBusy(submit, false);
  }
}

function resetAdminState() {
  state.user = null;
  state.content = normalizeContent(mergeContent({}));
  state.version = 0;
  state.updatedAt = null;
  state.rowExists = false;
  state.dirty = false;
  state.conflict = false;
  state.saving = false;
  state.pendingDeletes = [];
  state.messages = [];
  state.messagesLoaded = false;
  state.messagesLoading = false;
  state.messagesError = null;
  state.messagesFilter = 'all';
  state.recovery = false;
  state.galleryUploading = false;
  state.tab = 'inicio';
  const banner = $('#conflictBanner');
  if (banner) {
    banner.hidden = true;
    banner.innerHTML = '';
  }
  const errors = $('#errorsBox');
  if (errors) {
    errors.hidden = true;
    errors.innerHTML = '';
  }
  const badge = $('#messagesBadge');
  if (badge) badge.hidden = true;
}

async function signOutAndShowAuth(message, type = 'info') {
  state.appReady = false;
  try {
    await state.client?.auth.signOut();
  } catch (error) {
    console.warn('[Admin] Falha ao encerrar sessão no servidor.', error);
  }
  resetAdminState();
  showLoginForm();
  showView('viewAuth');
  if (message) setAuthAlert(message, type);
  window.scrollTo({ top: 0 });
}

function forceSignOut(message) {
  if (!state.appReady) return;
  signOutAndShowAuth(message || 'Sua sessão expirou. Entre novamente para continuar.', 'error');
}

async function handleLogout(force = false) {
  if (!state.appReady && !force) return;
  if (!force && state.dirty) {
    const ok = await askConfirm({
      title: 'Sair sem salvar?',
      text: 'Existem alterações não salvas na tela. Se sair agora, elas serão perdidas.',
      okLabel: 'Sair mesmo assim',
      danger: true
    });
    if (!ok) return;
  }
  await signOutAndShowAuth('Você saiu do painel com segurança.', 'info');
}

/* -------------------------------------------------------------------------- */
/* Carregamento e salvamento do conteúdo                                      */
/* -------------------------------------------------------------------------- */

function tabMetaText() {
  return state.updatedAt ? `Última publicação: ${formatDateTimePtBr(state.updatedAt)}` : 'Ainda não publicado no Supabase';
}

function currentTabMeta() {
  if (state.tab === 'mensagens') {
    if (!state.messagesLoaded) return state.messagesLoading ? 'Carregando mensagens...' : 'Caixa de entrada';
    const unread = state.messages.filter((m) => m.status === 'new').length;
    return `${unread} nova(s) de ${state.messages.length} mensagem(ns)`;
  }
  return tabMetaText();
}

function updateTabMeta() {
  const meta = $('#tabMeta');
  if (meta) meta.textContent = currentTabMeta();
}

function supabaseHost() {
  try {
    return new URL(supabaseBaseUrl()).host;
  } catch {
    return supabaseBaseUrl() || 'não configurado';
  }
}

function buildCtx() {
  return {
    content: state.content,
    updatedAt: state.updatedAt,
    version: state.version,
    tabMeta: currentTabMeta(),
    messages: state.messages,
    messagesLoaded: state.messagesLoaded,
    messagesLoading: state.messagesLoading,
    messagesError: state.messagesError,
    messagesFilter: state.messagesFilter,
    email: state.user?.email || '',
    supabaseHost: supabaseHost(),
    imagesBucket: SITE_CONFIG.imagesBucket || 'site-images',
    dirty: state.dirty
  };
}

function renderCurrentTab() {
  const container = $('#tabContent');
  if (!container) return;
  container.innerHTML = renderTab(state.tab, buildCtx());
}

function updateBrandUI() {
  const name = String(state.content.brand?.name || '').trim() || 'Maurício Barber';
  setText('topbarName', name);
  setText('footerBrand', name);
  document.title = `Painel administrativo | ${name}`;
  const logoSrc = safeHttpUrl(state.content.brand?.logoUrl) || '../assets/img/logo-mark.svg';
  const topbarLogo = $('#topbarLogo');
  if (topbarLogo) topbarLogo.src = logoSrc;
  const preview = $('#logoPreview');
  if (preview) preview.src = logoSrc;
}

function updateDirtyUI() {
  const saveBtn = $('#saveBtn');
  if (saveBtn) saveBtn.disabled = state.saving || !state.dirty || state.conflict;
  const label = $('#saveBtnLabel');
  if (label) label.textContent = state.saving ? 'Salvando...' : 'Salvar alterações';
  const saveState = $('#saveState');
  if (saveState) {
    saveState.classList.toggle('is-dirty', state.dirty && !state.saving);
    saveState.textContent = state.saving
      ? 'Salvando...'
      : state.conflict
        ? 'Conflito de edição — recarregue o conteúdo'
        : state.dirty
          ? 'Alterações não salvas'
          : state.updatedAt
            ? `Salvo em ${formatDateTimePtBr(state.updatedAt)}`
            : 'Tudo salvo';
  }
}

function markDirty() {
  state.dirty = true;
  updateDirtyUI();
}

async function loadContent() {
  const { data, error } = await state.client
    .from('site_content')
    .select('content, version, updated_at')
    .eq('id', 1)
    .maybeSingle();
  if (error) throw error;

  let row = data;
  if (!row) {
    const initial = cloneSeed();
    const created = await state.client
      .from('site_content')
      .insert({ id: 1, content: initial })
      .select('content, version, updated_at')
      .single();
    if (created.error) {
      // Alguém pode ter criado a linha ao mesmo tempo; tenta ler novamente.
      const retry = await state.client
        .from('site_content')
        .select('content, version, updated_at')
        .eq('id', 1)
        .maybeSingle();
      if (retry.error) throw retry.error;
      if (!retry.data) throw created.error;
      row = retry.data;
    } else {
      row = created.data;
    }
  }

  state.content = normalizeContent(mergeContent(row.content || {}));
  state.version = Number(row.version) || 1;
  state.updatedAt = row.updated_at || null;
  state.rowExists = true;
  state.pendingDeletes = [];
  state.conflict = false;
  const banner = $('#conflictBanner');
  if (banner) {
    banner.hidden = true;
    banner.innerHTML = '';
  }
}

async function loadContentSafely() {
  try {
    await loadContent();
    return { ok: true };
  } catch (error) {
    console.error('[Admin] Falha ao carregar conteúdo.', error);
    state.content = normalizeContent(mergeContent({}));
    state.version = 0;
    state.updatedAt = null;
    state.rowExists = false;
    state.pendingDeletes = [];
    return { ok: false, error };
  }
}

function activateTab(tab, { scroll = true, refreshMessages = true } = {}) {
  state.tab = ADMIN_TABS.includes(tab) ? tab : 'inicio';
  $$('#adminNav [data-tab]').forEach((button) => {
    if (button.dataset.tab === state.tab) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  const activeButton = $(`#adminNav [data-tab="${state.tab}"]`);
  activeButton?.scrollIntoView({ block: 'nearest', inline: 'center' });
  renderCurrentTab();
  if (scroll) window.scrollTo({ top: 0, behavior: 'smooth' });
  if (state.tab === 'mensagens' && refreshMessages) {
    loadMessages({ silent: state.messagesLoaded && !state.messagesError });
  }
}

async function enterApp(user) {
  state.user = user;
  state.appReady = false;
  state.recovery = false;
  showView('viewLoading');
  const loaded = await loadContentSafely();
  state.appReady = true;
  showView('viewApp');
  updateBrandUI();
  const hashTab = window.location.hash.replace(/^#/, '');
  activateTab(ADMIN_TABS.includes(hashTab) ? hashTab : 'inicio', { scroll: false, refreshMessages: false });
  updateDirtyUI();
  if (!loaded.ok) {
    toast(
      friendlyWriteError(
        loaded.error,
        'Não foi possível carregar o conteúdo salvo. O painel abriu com o conteúdo padrão; verifique a configuração do Supabase.'
      ),
      { type: 'error', duration: 7000 }
    );
  }
  loadMessages({ silent: true });
}

function friendlyWriteError(error, fallback) {
  const raw = String(error?.message || '').toLowerCase();
  const code = String(error?.code || '');
  if (raw.includes('row-level security') || code === '42501' || raw.includes('permission denied')) {
    return 'O banco recusou a alteração. Confirme se sua conta está autorizada na tabela admin_users e se o schema.sql foi executado.';
  }
  if (code === '42P01' || raw.includes('does not exist') || raw.includes('could not find the table')) {
    return 'Tabela não encontrada no Supabase. Execute o arquivo supabase/schema.sql no SQL Editor do projeto.';
  }
  if (raw.includes('failed to fetch') || raw.includes('networkerror') || raw.includes('load failed')) {
    return 'Falha de conexão com o Supabase. Verifique sua internet e tente novamente.';
  }
  if (raw.includes('invalid api key') || raw.includes('no api key')) {
    return 'A chave do Supabase em assets/js/config.js parece inválida. Confira a chave "anon public".';
  }
  return fallback;
}

function handleApiFailure(error, fallback) {
  console.error('[Admin] Erro de API.', error);
  const raw = String(error?.message || '').toLowerCase();
  const code = String(error?.code || '');
  const status = Number(error?.status) || 0;
  if (
    raw.includes('jwt') ||
    raw.includes('not authenticated') ||
    raw.includes('invalid refresh token') ||
    raw.includes('refresh token') ||
    code === 'PGRST301' ||
    code === 'PGRST303' ||
    status === 401
  ) {
    forceSignOut('Sua sessão expirou. Entre novamente para continuar.');
    return;
  }
  const message = friendlyWriteError(error, fallback);
  if (state.appReady) toast(message, { type: 'error', duration: 6500 });
}

function validateContent() {
  const c = state.content;
  const errors = [];
  const add = (tab, msg) => errors.push({ tab, msg });
  const text = (value) => String(value ?? '').trim();

  /* Início e marca */
  const brandName = text(c.brand.name);
  if (brandName.length < 2) add('inicio', 'Informe o nome da barbearia (mínimo 2 caracteres).');
  if (brandName.length > 80) add('inicio', 'O nome da barbearia deve ter no máximo 80 caracteres.');
  const seoTitle = text(c.seo.title);
  if (seoTitle.length < 5) add('inicio', 'Informe o título da página para o Google.');
  if (seoTitle.length > 70) add('inicio', 'O título para o Google deve ter no máximo 70 caracteres.');
  const seoDescription = text(c.seo.description);
  if (seoDescription.length < 20) add('inicio', 'Escreva uma descrição para o Google com pelo menos 20 caracteres.');
  if (seoDescription.length > 180) add('inicio', 'A descrição para o Google deve ter no máximo 180 caracteres.');
  if (c.announcement.active === true && text(c.announcement.text).length < 2) {
    add('inicio', 'O anúncio está ativo, mas o texto está vazio. Escreva o anúncio ou desative-o.');
  }
  const annLink = text(c.announcement.linkUrl);
  if (annLink && !/^(https?:\/\/|#|\/)/i.test(annLink)) {
    add('inicio', 'O link do anúncio deve começar com https://, # ou /.');
  } else if (/^https?:\/\//i.test(annLink) && !safeHttpUrl(annLink)) {
    add('inicio', 'O link do anúncio não parece um endereço válido.');
  }
  if (!text(c.hero.titleBefore) || !text(c.hero.titleAfter)) add('inicio', 'Preencha as partes 1 e final do título de abertura.');
  if (text(c.hero.subtitle).length < 10) add('inicio', 'Escreva o texto de apoio da abertura (mínimo 10 caracteres).');
  if (!text(c.hero.primaryCta)) add('inicio', 'Informe o texto do botão principal da abertura.');

  /* Serviços */
  if (!text(c.services.title)) add('servicos', 'Informe o título da seção de serviços.');
  (c.services.items || []).forEach((item, i) => {
    const n = i + 1;
    if (text(item.name).length < 2) add('servicos', `Serviço ${n}: informe o nome do serviço.`);
    if (text(item.name).length > 60) add('servicos', `Serviço ${n}: o nome deve ter no máximo 60 caracteres.`);
    if (text(item.duration).length > 20) add('servicos', `Serviço ${n}: a duração deve ter no máximo 20 caracteres.`);
    if (!hasIcon(item.icon)) add('servicos', `Serviço ${n}: escolha um ícone da lista.`);
    const hasPrice = item.price !== null && item.price !== undefined && item.price !== '';
    if (hasPrice && !(Number.isFinite(Number(item.price)) && Number(item.price) > 0)) {
      add('servicos', `Serviço ${n}: informe um preço válido maior que zero ou deixe o campo em branco.`);
    }
    if (item.priceFrom === true && !hasPrice) {
      add('servicos', `Serviço ${n}: para usar "A partir de", informe um preço.`);
    }
  });

  /* Sobre */
  if (!text(c.about.title)) add('sobre', 'Informe o título da seção Sobre.');
  (c.about.paragraphs || []).forEach((paragraph, i) => {
    if (!text(paragraph)) add('sobre', `Sobre: o parágrafo ${i + 1} está vazio. Preencha ou remova.`);
    else if (text(paragraph).length > 700) add('sobre', `Sobre: o parágrafo ${i + 1} passou de 700 caracteres.`);
  });
  (c.about.highlights || []).forEach((item, i) => {
    const n = i + 1;
    if (!text(item.title)) add('sobre', `Destaque ${n}: informe o título.`);
    if (!text(item.text)) add('sobre', `Destaque ${n}: escreva a frase de apoio.`);
    if (!hasIcon(item.icon)) add('sobre', `Destaque ${n}: escolha um ícone válido.`);
  });

  /* Galeria */
  if (!text(c.gallery.title)) add('galeria', 'Informe o título da galeria.');
  (c.gallery.items || []).forEach((item, i) => {
    const n = i + 1;
    if (!safeHttpUrl(item.url)) add('galeria', `Foto ${n}: o endereço da imagem é inválido. Remova a foto e envie novamente.`);
    if (!text(item.alt)) add('galeria', `Foto ${n}: preencha a descrição para acessibilidade.`);
  });

  /* Avaliações */
  if (!text(c.reviews.title)) add('avaliacoes', 'Informe o título da seção de avaliações.');
  if (text(c.reviews.googleReviewUrl) && !safeHttpUrl(c.reviews.googleReviewUrl)) {
    add('avaliacoes', 'O link para avaliar no Google não parece um endereço válido (use https://...).');
  }
  if (text(c.reviews.googleProfileUrl) && !safeHttpUrl(c.reviews.googleProfileUrl)) {
    add('avaliacoes', 'O link do perfil no Google não parece um endereço válido (use https://...).');
  }
  (c.reviews.items || []).forEach((item, i) => {
    const n = i + 1;
    const author = text(item.author);
    const message = text(item.text);
    const rating = Number(item.rating);
    if (author.length < 2) add('avaliacoes', `Avaliação ${n}: informe o nome do cliente.`);
    if (message.length < 5) add('avaliacoes', `Avaliação ${n}: copie o texto da avaliação (mínimo 5 caracteres).`);
    else if (message.length > 1200) add('avaliacoes', `Avaliação ${n}: o texto passou de 1200 caracteres.`);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) add('avaliacoes', `Avaliação ${n}: escolha uma nota de 1 a 5 estrelas.`);
    if (item.date && !/^\d{4}-\d{2}$/.test(String(item.date))) add('avaliacoes', `Avaliação ${n}: informe mês e ano no formato correto.`);
    if (text(item.sourceUrl) && !safeHttpUrl(item.sourceUrl)) {
      add('avaliacoes', `Avaliação ${n}: o link da avaliação original deve ser um endereço https:// válido.`);
    }
    if (item.visible === true && item.realConfirmed !== true) {
      add('avaliacoes', `Avaliação ${n}: confirme que a avaliação é real antes de publicá-la.`);
    }
  });

  /* Local e horários */
  if (!text(c.location.city)) add('local', 'Informe a cidade da barbearia.');
  if (text(c.location.state).length !== 2) add('local', 'Informe a sigla do estado com 2 letras (ex.: MA).');
  const timeRe = /^([01]\d|2[0-3]):[0-5]\d$/;
  (c.location.hours || []).forEach((day, i) => {
    if (day.closed) return;
    const label = day.label || `dia ${i + 1}`;
    const open = text(day.open);
    const close = text(day.close);
    if (!timeRe.test(open) || !timeRe.test(close)) {
      add('local', `Horários — ${label}: informe abertura e fechamento, ou marque "Fechado".`);
    } else if (open >= close) {
      add('local', `Horários — ${label}: o fechamento precisa ser depois da abertura.`);
    }
  });

  /* Contato e redes */
  if (!text(c.contactSection.title)) add('contato', 'Informe o título da seção de contato.');
  const waDigits = normalizeWhatsAppNumber(c.contact.whatsapp);
  if (waDigits.length < 10 || waDigits.length > 15) {
    add('contato', 'Informe o número do WhatsApp com DDI e DDD (ex.: 5599982730276).');
  }
  if (!text(c.contact.whatsappDisplay)) add('contato', 'Informe como o WhatsApp deve aparecer no site (ex.: (99) 98273-0276).');
  if (!text(c.contact.whatsappMessage)) add('contato', 'Escreva a mensagem inicial do WhatsApp.');
  const email = text(c.contact.email);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) add('contato', 'Confira o e-mail cadastrado: parece inválido.');
  if (text(c.contact.bookingUrl) && !safeHttpUrl(c.contact.bookingUrl)) {
    add('contato', 'O link de agendamento deve ser um endereço https:// válido.');
  }
  if (!text(c.footer.text)) add('contato', 'Escreva o texto do rodapé.');

  return errors;
}

function showValidationErrors(errors) {
  const box = $('#errorsBox');
  if (!box) return;
  if (!errors.length) {
    box.hidden = true;
    box.innerHTML = '';
    return;
  }
  const tabs = [...new Set(errors.map((item) => item.tab))];
  const items = errors.slice(0, 14).map((item) => `<li>${escapeHtml(item.msg)}</li>`).join('');
  const extra = errors.length > 14 ? `<li>e mais ${errors.length - 14} ponto(s) para revisar.</li>` : '';
  box.innerHTML = `${icon('alert')}
    <div>
      <strong>Revise antes de salvar:</strong>
      <ul>${items}${extra}</ul>
      <div class="banner__actions">
        ${tabs
          .map(
            (tab) => `<button class="btn btn--outline btn--sm" type="button" data-action="goto-tab" data-tab="${tab}">Ir para ${escapeHtml(TAB_LABELS[tab] || tab)}</button>`
          )
          .join('')}
      </div>
    </div>`;
  box.hidden = false;
}

function showConflictBanner() {
  const banner = $('#conflictBanner');
  if (!banner) return;
  banner.innerHTML = `${icon('alert')}
    <div>
      <strong>Conflito de edição:</strong> outra pessoa salvou alterações no site depois que você abriu o painel. Para não sobrescrever o trabalho dela, recarregue o conteúdo mais recente. As alterações não salvas nesta tela serão descartadas.
      <div class="banner__actions">
        <button class="btn btn--primary btn--sm" type="button" data-conflict-action="reload">${icon('refresh')} Recarregar conteúdo mais recente</button>
      </div>
    </div>`;
  banner.hidden = false;
}

async function reloadLatestContent() {
  const ok = await askConfirm({
    title: 'Recarregar conteúdo mais recente?',
    text: 'As alterações não salvas nesta tela serão descartadas e o painel mostrará a versão que outra pessoa publicou.',
    okLabel: 'Recarregar',
    danger: true
  });
  if (!ok) return;
  try {
    await loadContent();
    state.dirty = false;
    state.saving = false;
    updateBrandUI();
    updateDirtyUI();
    renderCurrentTab();
    toast('Conteúdo mais recente carregado.', { type: 'success' });
  } catch (error) {
    handleApiFailure(error, 'Não foi possível recarregar o conteúdo. Tente novamente.');
  }
}

async function processStorageDeletes(items) {
  if (!items.length || !state.client) return;
  const serialized = JSON.stringify(state.content);
  const byBucket = new Map();
  for (const item of items) {
    if (!item?.path) continue;
    if (item.url && serialized.includes(item.url)) continue;
    const bucket = item.bucket || SITE_CONFIG.imagesBucket || 'site-images';
    if (!byBucket.has(bucket)) byBucket.set(bucket, new Set());
    byBucket.get(bucket).add(item.path);
  }
  for (const [bucket, paths] of byBucket) {
    if (!paths.size) continue;
    try {
      const { error } = await state.client.storage.from(bucket).remove([...paths]);
      if (error) console.warn('[Admin] Não foi possível remover imagens antigas do storage.', error);
    } catch (error) {
      console.warn('[Admin] Falha ao remover imagens antigas do storage.', error);
    }
  }
}

async function saveContent() {
  if (state.saving || state.conflict || !state.client) return;
  const errors = validateContent();
  if (errors.length) {
    const firstTab = errors[0].tab;
    if (state.tab !== firstTab) activateTab(firstTab, { scroll: false, refreshMessages: false });
    showValidationErrors(errors);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  showValidationErrors([]);

  state.saving = true;
  updateDirtyUI();
  const snapshot = JSON.stringify(state.content);
  const queueSnapshot = state.pendingDeletes.slice();

  try {
    let result = null;
    let error = null;
    if (state.rowExists) {
      const response = await state.client
        .from('site_content')
        .update({ content: state.content })
        .eq('id', 1)
        .eq('version', state.version)
        .select('version, updated_at')
        .maybeSingle();
      result = response.data;
      error = response.error;
    } else {
      const response = await state.client
        .from('site_content')
        .insert({ id: 1, content: state.content })
        .select('version, updated_at')
        .single();
      result = response.data;
      error = response.error;
      if (error?.code === '23505') {
        state.saving = false;
        state.conflict = true;
        state.dirty = true;
        showConflictBanner();
        updateDirtyUI();
        toast('Outra pessoa já publicou o conteúdo. Recarregue a versão mais recente.', { type: 'error' });
        return;
      }
    }

    if (error) throw error;

    if (!result) {
      state.saving = false;
      state.conflict = true;
      state.dirty = true;
      showConflictBanner();
      updateDirtyUI();
      toast('Outra pessoa salvou alterações antes de você. Recarregue o conteúdo mais recente.', { type: 'error' });
      return;
    }

    state.version = Number(result.version) || state.version + 1;
    state.updatedAt = result.updated_at || state.updatedAt;
    state.rowExists = true;

    state.pendingDeletes = state.pendingDeletes.filter(
      (item) => !queueSnapshot.some((queued) => queued.url === item.url && queued.path === item.path)
    );
    if (queueSnapshot.length) await processStorageDeletes(queueSnapshot);

    state.saving = false;
    const sameContent = JSON.stringify(state.content) === snapshot;
    state.dirty = !sameContent;
    updateBrandUI();
    updateDirtyUI();
    updateTabMeta();
    setText('backupVersion', String(state.version));
    setText('backupUpdatedAt', state.updatedAt ? formatDateTimePtBr(state.updatedAt) : 'ainda não publicado no Supabase');

    if (sameContent) {
      toast('Alterações publicadas no site!', { type: 'success' });
    } else {
      toast(
        'Uma parte das alterações foi publicada. Você continuou editando durante o salvamento; salve novamente para publicar o restante.',
        { type: 'info', duration: 6500 }
      );
    }
  } catch (error) {
    state.saving = false;
    updateDirtyUI();
    handleApiFailure(error, 'Não foi possível salvar as alterações. Tente novamente.');
  }
}

/* -------------------------------------------------------------------------- */
/* Imagens: compressão, upload e remoção                                      */
/* -------------------------------------------------------------------------- */

function storagePathFromUrl(url) {
  const bucket = SITE_CONFIG.imagesBucket || 'site-images';
  const marker = `/storage/v1/object/public/${bucket}/`;
  const raw = String(url || '');
  const index = raw.indexOf(marker);
  if (index === -1) return '';
  let path = raw.slice(index + marker.length).split('?')[0];
  try {
    path = decodeURIComponent(path);
  } catch {
    /* mantém como está */
  }
  return path.replace(/^\/+/, '');
}

function queueStorageDelete(url) {
  const path = storagePathFromUrl(url);
  if (!path) return;
  state.pendingDeletes.push({ bucket: SITE_CONFIG.imagesBucket || 'site-images', path, url });
}

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('invalid_image'));
    };
    image.src = url;
  });
}

async function compressImage(file, { maxSize = 1600, quality = 0.82 } = {}) {
  if (!file || !String(file.type || '').startsWith('image/')) throw new Error('not_image');
  if (file.type === 'image/svg+xml') throw new Error('svg');

  let source = null;
  let cleanup = () => {};
  let width = 0;
  let height = 0;

  if (typeof createImageBitmap === 'function') {
    try {
      source = await createImageBitmap(file);
      width = source.width;
      height = source.height;
      cleanup = () => {
        if (typeof source?.close === 'function') source.close();
      };
    } catch {
      source = null;
    }
  }
  if (!source) {
    source = await loadImageElement(file);
    width = source.naturalWidth;
    height = source.naturalHeight;
  }
  if (!width || !height) {
    cleanup();
    throw new Error('invalid_image');
  }

  const scale = Math.min(1, maxSize / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const context = canvas.getContext('2d');
  if (!context) {
    cleanup();
    throw new Error('compress_failed');
  }
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, targetWidth, targetHeight);
  cleanup();

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
  if (!blob) throw new Error('compress_failed');
  return { blob, width: targetWidth, height: targetHeight };
}

async function uploadImage(blob, prefix) {
  const bucket = SITE_CONFIG.imagesBucket || 'site-images';
  const type = blob.type || 'image/webp';
  const extension = type === 'image/png' ? 'png' : type === 'image/jpeg' ? 'jpg' : 'webp';
  const path = `${prefix}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}.${extension}`;
  const { error } = await state.client.storage.from(bucket).upload(path, blob, {
    contentType: type,
    cacheControl: '31536000',
    upsert: false
  });
  if (error) throw error;
  const { data } = state.client.storage.from(bucket).getPublicUrl(path);
  if (!data?.publicUrl) throw new Error('public_url_failed');
  return { url: data.publicUrl, path };
}

function uploadErrorMessage(error) {
  const raw = String(error?.message || '').toLowerCase();
  const status = Number(error?.statusCode || error?.status) || 0;
  if (raw === 'not_image' || raw === 'svg' || raw.includes('mime') || raw.includes('image/svg')) {
    return 'Escolha uma imagem PNG, JPG, WebP ou AVIF (SVG não é aceito).';
  }
  if (raw === 'invalid_image' || raw === 'compress_failed' || raw.includes('decode')) {
    return 'Não foi possível processar esta imagem. Tente outro arquivo.';
  }
  if (raw.includes('payload too large') || raw.includes('exceeded the maximum') || raw.includes('too large')) {
    return 'A imagem é muito grande mesmo depois de comprimida. Tente outra foto.';
  }
  if (raw.includes('bucket not found')) {
    return 'O bucket de imagens ainda não existe no Supabase. Execute o schema.sql no SQL Editor.';
  }
  if (raw.includes('row-level security') || raw.includes('not authorized') || raw.includes('unauthorized') || status === 403) {
    return 'O envio foi recusado pelo servidor. Confirme se sua conta está autorizada e se o schema.sql foi executado.';
  }
  if (raw.includes('failed to fetch') || raw.includes('network')) {
    return 'Falha de conexão ao enviar a imagem. Verifique sua internet e tente novamente.';
  }
  return 'Não foi possível enviar a imagem. Tente novamente.';
}

async function handleLogoFile(file) {
  if (!file || !state.client) return;
  const pickButton = $('#tabContent [data-action="pick-logo"]');
  const progress = $('#logoUploading');
  if (pickButton) pickButton.disabled = true;
  if (progress) progress.hidden = false;
  try {
    const { blob } = await compressImage(file, { maxSize: 640, quality: 0.9 });
    const { url } = await uploadImage(blob, 'brand');
    const oldUrl = state.content.brand.logoUrl;
    if (oldUrl) queueStorageDelete(oldUrl);
    state.content.brand.logoUrl = url;
    markDirty();
    updateBrandUI();
    if (state.tab === 'inicio') renderCurrentTab();
    toast('Logo enviada! Clique em Salvar alterações para publicar no site.', { type: 'info', duration: 5200 });
  } catch (error) {
    console.warn('[Admin] Falha no upload do logo.', error);
    toast(uploadErrorMessage(error), { type: 'error', duration: 6000 });
  } finally {
    if (progress) progress.hidden = true;
    if (pickButton) pickButton.disabled = false;
  }
}

function removeLogo() {
  const oldUrl = state.content.brand.logoUrl;
  if (!oldUrl) return;
  queueStorageDelete(oldUrl);
  state.content.brand.logoUrl = '';
  markDirty();
  updateBrandUI();
  renderCurrentTab();
  toast('Logo removida da tela. Clique em Salvar alterações para publicar.', { type: 'info' });
}

async function handleGalleryFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length || state.galleryUploading || !state.client) return;
  const valid = files.filter((file) => String(file.type || '').startsWith('image/') && file.type !== 'image/svg+xml');
  if (!valid.length) {
    toast('Escolha imagens PNG, JPG, WebP ou AVIF.', { type: 'error' });
    return;
  }
  const already = state.content.gallery.items.length;
  const room = Math.max(0, MAX_GALLERY_ITEMS - already);
  const accepted = valid.slice(0, room);
  if (!accepted.length) {
    toast(`A galeria atingiu o limite de ${MAX_GALLERY_ITEMS} fotos. Remova alguma antes de enviar mais.`, { type: 'error', duration: 6000 });
    return;
  }
  if (valid.length > accepted.length) {
    toast(`Só cabem mais ${room} foto(s) na galeria. As demais foram ignoradas.`, { type: 'info', duration: 5500 });
  }

  state.galleryUploading = true;
  let okCount = 0;
  let failCount = files.length - accepted.length;
  const progress = $('#galleryUploadProgress');
  if (progress) {
    progress.hidden = false;
    progress.textContent = 'Preparando fotos...';
  }

  for (let i = 0; i < accepted.length; i += 1) {
    if (progress) progress.textContent = `Enviando foto ${i + 1} de ${accepted.length}...`;
    try {
      const { blob } = await compressImage(accepted[i], { maxSize: 1600, quality: 0.82 });
      const { url } = await uploadImage(blob, 'gallery');
      state.content.gallery.items.push({ id: uid('img'), url, caption: '', alt: '' });
      okCount += 1;
      markDirty();
    } catch (error) {
      failCount += 1;
      console.warn('[Admin] Falha no upload de foto da galeria.', error);
    }
  }

  state.galleryUploading = false;
  if (state.tab === 'galeria') {
    renderCurrentTab();
    const freshProgress = $('#galleryUploadProgress');
    if (freshProgress) {
      freshProgress.hidden = false;
      freshProgress.textContent = okCount
        ? `${okCount} foto(s) enviada(s). Preencha a descrição de acessibilidade e clique em Salvar alterações para publicar.${failCount ? ` ${failCount} arquivo(s) falharam.` : ''}`
        : 'Não foi possível enviar as fotos. Verifique o formato dos arquivos e sua conexão.';
    }
  }
  if (okCount && failCount) {
    toast(`${okCount} foto(s) enviada(s), mas ${failCount} arquivo(s) falharam. Confira o formato e tente novamente.`, { type: 'info', duration: 6000 });
  } else if (okCount) {
    toast(`${okCount} foto(s) enviada(s). Salve para publicar.`, { type: 'success' });
  } else {
    toast('Não foi possível enviar as fotos. Verifique o formato e sua conexão.', { type: 'error' });
  }
}

/* -------------------------------------------------------------------------- */
/* Mensagens                                                                  */
/* -------------------------------------------------------------------------- */

function updateMessagesBadge() {
  const badge = $('#messagesBadge');
  if (!badge) return;
  const count = state.messages.filter((m) => m.status === 'new').length;
  badge.textContent = count > 99 ? '99+' : String(count);
  badge.hidden = count === 0;
}

async function loadMessages({ silent = false } = {}) {
  if (!state.client || state.messagesLoading) return;
  if (!state.appReady) return;
  state.messagesLoading = true;
  state.messagesError = null;
  if (!silent && state.tab === 'mensagens') renderCurrentTab();
  try {
    const { data, error } = await state.client
      .from('messages')
      .select('id, created_at, name, phone, phone_digits, message, status')
      .order('created_at', { ascending: false })
      .limit(300);
    if (error) throw error;
    state.messages = Array.isArray(data) ? data : [];
    state.messagesLoaded = true;
    updateMessagesBadge();
  } catch (error) {
    console.error('[Admin] Falha ao carregar mensagens.', error);
    state.messagesError = error;
    if (!silent) handleApiFailure(error, 'Não foi possível carregar as mensagens.');
  } finally {
    state.messagesLoading = false;
    if (state.appReady && state.tab === 'mensagens') {
      renderCurrentTab();
      updateTabMeta();
    }
  }
}

function findMessage(id) {
  return state.messages.find((message) => message.id === id);
}

async function setMessageStatus(id, status) {
  const message = findMessage(id);
  if (!message || !['new', 'read', 'archived'].includes(status)) return;
  try {
    const { error } = await state.client.from('messages').update({ status }).eq('id', id);
    if (error) throw error;
    message.status = status;
    updateMessagesBadge();
    if (state.tab === 'mensagens') {
      renderCurrentTab();
      updateTabMeta();
    }
    if (status === 'archived') toast('Mensagem arquivada.', { type: 'success' });
    else if (status === 'read') toast('Mensagem marcada como lida.', { type: 'success' });
    else toast('Mensagem marcada como não lida.', { type: 'info' });
  } catch (error) {
    handleApiFailure(error, 'Não foi possível atualizar a mensagem.');
  }
}

async function deleteMessage(id) {
  const message = findMessage(id);
  if (!message) return;
  const ok = await askConfirm({
    title: 'Excluir mensagem?',
    text: `A mensagem de ${message.name || 'cliente'} será apagada definitivamente. Não é possível desfazer.`,
    okLabel: 'Excluir',
    danger: true
  });
  if (!ok) return;
  try {
    const { error } = await state.client.from('messages').delete().eq('id', id);
    if (error) throw error;
    state.messages = state.messages.filter((item) => item.id !== id);
    updateMessagesBadge();
    if (state.tab === 'mensagens') {
      renderCurrentTab();
      updateTabMeta();
    }
    toast('Mensagem excluída.', { type: 'success' });
  } catch (error) {
    handleApiFailure(error, 'Não foi possível excluir a mensagem.');
  }
}

async function markAllRead() {
  const hasNew = state.messages.some((message) => message.status === 'new');
  if (!hasNew) {
    toast('Nenhuma mensagem nova para marcar.', { type: 'info' });
    return;
  }
  try {
    const { error } = await state.client.from('messages').update({ status: 'read' }).eq('status', 'new');
    if (error) throw error;
    state.messages = state.messages.map((message) => (message.status === 'new' ? { ...message, status: 'read' } : message));
    updateMessagesBadge();
    if (state.tab === 'mensagens') {
      renderCurrentTab();
      updateTabMeta();
    }
    toast('Todas as mensagens novas foram marcadas como lidas.', { type: 'success' });
  } catch (error) {
    handleApiFailure(error, 'Não foi possível marcar as mensagens como lidas.');
  }
}

/* -------------------------------------------------------------------------- */
/* Backup, importação e CSV                                                   */
/* -------------------------------------------------------------------------- */

function dateStamp() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function exportJson() {
  const payload = {
    app: 'Maurício Barber',
    schemaVersion: state.content.schemaVersion || 1,
    exportedAt: new Date().toISOString(),
    content: state.content
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  downloadBlob(`mauricio-barber-conteudo-${dateStamp()}.json`, blob);
  toast('Backup do conteúdo baixado.', { type: 'success' });
}

async function handleImportFile(file) {
  if (!file) return;
  let imported;
  try {
    const text = await file.text();
    let parsed;
    try {
      parsed = JSON.parse(text, (key, value) =>
        key === '__proto__' || key === 'constructor' || key === 'prototype' ? undefined : value
      );
    } catch {
      throw new Error('json');
    }
    const raw = parsed && typeof parsed === 'object' && parsed.content && typeof parsed.content === 'object' ? parsed.content : parsed;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('json');
    imported = normalizeContent(mergeContent(raw));
  } catch (error) {
    console.warn('[Admin] Arquivo de backup inválido.', error);
    toast('Não foi possível ler o arquivo. Escolha um JSON exportado pelo painel.', { type: 'error', duration: 6000 });
    return;
  }

  const ok = await askConfirm({
    title: 'Importar backup?',
    text: 'O conteúdo da tela será substituído pelo conteúdo do arquivo. As alterações só serão publicadas no site depois que você clicar em Salvar alterações.',
    okLabel: 'Importar backup'
  });
  if (!ok) return;

  state.content = imported;
  state.pendingDeletes = [];
  markDirty();
  updateBrandUI();
  renderCurrentTab();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  toast('Backup carregado na tela. Revise o conteúdo e clique em Salvar alterações para publicar.', { type: 'success', duration: 6000 });
}

async function exportCsv() {
  if (!state.messagesLoaded && !state.messagesLoading) {
    await loadMessages({ silent: true });
  }
  if (!state.messagesLoaded) {
    toast('Não foi possível carregar as mensagens para exportar agora. Tente novamente.', { type: 'error' });
    return;
  }
  if (!state.messages.length) {
    toast('Ainda não há mensagens para exportar.', { type: 'info' });
    return;
  }
  const cell = (value) => `"${String(value ?? '').replace(/\r?\n/g, ' ').replace(/"/g, '""')}"`;
  const rows = [['Data', 'Nome', 'Telefone', 'Mensagem', 'Status'].map(cell).join(';')];
  for (const message of state.messages) {
    rows.push(
      [
        formatDateTimePtBr(message.created_at),
        message.name,
        message.phone || message.phone_digits,
        message.message,
        STATUS_CSV_LABELS[message.status] || message.status
      ]
        .map(cell)
        .join(';')
    );
  }
  const blob = new Blob([`\ufeff${rows.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
  downloadBlob(`mauricio-barber-mensagens-${dateStamp()}.csv`, blob);
  toast('Mensagens exportadas em CSV.', { type: 'success' });
}

async function resetContent() {
  const ok = await askConfirm({
    title: 'Restaurar conteúdo inicial?',
    text: 'Textos, serviços, avaliações e configurações da tela voltam ao exemplo padrão. Fotos e mensagens não são apagadas. Você ainda precisará clicar em Salvar alterações para publicar.',
    okLabel: 'Restaurar padrão',
    danger: true
  });
  if (!ok) return;
  state.content = normalizeContent(mergeContent({}));
  state.pendingDeletes = [];
  markDirty();
  updateBrandUI();
  renderCurrentTab();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  toast('Conteúdo inicial restaurado na tela. Salve para publicar.', { type: 'info', duration: 5500 });
}

async function onChangePasswordSubmit(event) {
  event.preventDefault();
  const form = $('#changePasswordForm');
  const alert = $('#changePasswordAlert');
  const submit = $('#changePasswordSubmit');
  hideInlineAlert(alert);
  const email = state.user?.email;
  const current = String($('#currentPassword')?.value || '');
  const next = String($('#changeNewPassword')?.value || '');
  const confirm = String($('#changeConfirmPassword')?.value || '');

  if (!email) return;
  if (!current) {
    showInlineAlert(alert, 'Digite sua senha atual.', 'error');
    $('#currentPassword')?.focus();
    return;
  }
  if (next.length < 8) {
    showInlineAlert(alert, 'A nova senha precisa ter pelo menos 8 caracteres.', 'error');
    $('#changeNewPassword')?.focus();
    return;
  }
  if (next !== confirm) {
    showInlineAlert(alert, 'A confirmação não confere com a nova senha.', 'error');
    $('#changeConfirmPassword')?.focus();
    return;
  }
  if (next === current) {
    showInlineAlert(alert, 'A nova senha precisa ser diferente da senha atual.', 'error');
    $('#changeNewPassword')?.focus();
    return;
  }

  setButtonBusy(submit, true, 'Alterando...');
  try {
    const { error: reauthError } = await state.client.auth.signInWithPassword({ email, password: current });
    if (reauthError) {
      const raw = String(reauthError.message || '').toLowerCase();
      showInlineAlert(
        alert,
        raw.includes('invalid login credentials') ? 'Senha atual incorreta. Confira e tente novamente.' : authErrorMessage(reauthError),
        'error'
      );
      return;
    }
    const { error: updateError } = await state.client.auth.updateUser({ password: next });
    if (updateError) throw updateError;
    form?.reset();
    showInlineAlert(alert, 'Senha alterada com sucesso. Use a nova senha na próxima vez que entrar.', 'success');
    toast('Senha alterada com sucesso.', { type: 'success' });
  } catch (error) {
    console.error('[Admin] Falha ao alterar senha.', error);
    showInlineAlert(alert, authErrorMessage(error), 'error');
  } finally {
    setButtonBusy(submit, false);
  }
}

/* -------------------------------------------------------------------------- */
/* Edição de campos e listas                                                  */
/* -------------------------------------------------------------------------- */

function parsePrice(raw) {
  const value = String(raw ?? '').trim();
  if (!value) return null;
  let normalized = value.replace(/[^\d.,]/g, '');
  if (normalized.includes(',')) normalized = normalized.replace(/\./g, '').replace(',', '.');
  if (!normalized) return NaN;
  const numeric = Number(normalized);
  return Number.isFinite(numeric) && numeric > 0 ? Math.round(numeric * 100) / 100 : NaN;
}

function readFieldValue(el) {
  if (el.type === 'checkbox' || el.type === 'radio') return el.checked;
  const type = el.dataset.valueType || '';
  if (type === PRICE_TYPE) return parsePrice(el.value);
  if (type === 'number') {
    const numeric = Number(el.value);
    return Number.isFinite(numeric) ? numeric : 0;
  }
  return el.value;
}

function updateReviewStatusDom(index, item) {
  const holder = $(`.js-review-status[data-review-status="${index}"]`, $('#tabContent') || document);
  if (holder) holder.innerHTML = reviewPills(item);
}

function refreshRepeatHeading(el, listPath, index) {
  const card = el.closest('.repeat-item');
  if (!card) return;
  const list = getByPath(listPath);
  const item = Array.isArray(list) ? list[index] : null;
  const titleEl = card.querySelector('.repeat-item__head > .repeat-item__title');
  if (titleEl) {
    if (listPath === 'services.items') titleEl.textContent = item?.name || 'Novo serviço';
    else if (listPath === 'about.highlights') titleEl.textContent = item?.title || 'Novo destaque';
    else if (listPath === 'reviews.items') titleEl.textContent = item?.author || 'Nova avaliação';
  }
  if (listPath === 'services.items' && item) {
    card.querySelectorAll('.repeat-item__head > .pill').forEach((pill) => pill.remove());
    const actions = card.querySelector('.repeat-item__actions');
    if (actions) {
      if (item.featured === true) actions.insertAdjacentHTML('beforebegin', '<span class="pill pill--gold">Destaque</span>');
      if (item.visible === false) actions.insertAdjacentHTML('beforebegin', '<span class="pill">Oculto</span>');
    }
  }
  if (listPath === 'reviews.items' && item) updateReviewStatusDom(index, item);
}

function applyFieldEdit(el) {
  if (!(el instanceof HTMLElement)) return;

  // Avaliações: confirmação de que a avaliação é real e publicação.
  if (el.matches('[data-review-real]')) {
    const index = Number(el.dataset.index);
    const item = state.content.reviews.items?.[index];
    if (!item) return;
    item.realConfirmed = el.checked === true;
    if (!item.realConfirmed) item.visible = false;
    const visibleEl = $(`[data-review-visible="${index}"]`, $('#tabContent') || document);
    if (visibleEl) {
      visibleEl.disabled = !item.realConfirmed;
      visibleEl.checked = item.realConfirmed && item.visible !== false;
    }
    updateReviewStatusDom(index, item);
    markDirty();
    return;
  }
  if (el.matches('[data-review-visible]')) {
    const index = Number(el.dataset.index);
    const item = state.content.reviews.items?.[index];
    if (!item) return;
    if (el.checked === true && item.realConfirmed !== true) {
      el.checked = false;
      toast('Confirme primeiro que a avaliação é real para poder publicá-la.', { type: 'error' });
      return;
    }
    item.visible = el.checked === true;
    updateReviewStatusDom(index, item);
    markDirty();
    return;
  }

  // Horários: dia fechado desabilita os campos de horário.
  if (el.matches('[data-hours-closed]')) {
    const index = Number(el.dataset.index);
    const day = state.content.location.hours?.[index];
    if (!day) return;
    day.closed = el.checked === true;
    const row = el.closest('.hours-row-edit');
    row?.querySelectorAll('input[type="time"]').forEach((timeInput) => {
      timeInput.disabled = day.closed;
      if (!day.closed && !timeInput.value) {
        const field = timeInput.dataset.field;
        const fallback = field === 'open' ? '08:00' : '19:00';
        timeInput.value = fallback;
        day[field] = fallback;
      }
    });
    markDirty();
    return;
  }

  const bind = el.dataset.bind;
  const listPath = el.dataset.list;

  if (bind) {
    const value = readFieldValue(el);
    setByPath(bind, value);
    if (bind === 'brand.name') updateBrandUI();
    if (bind === 'announcement.active') {
      const card = el.closest('.admin-card');
      const badge = card?.querySelector('.admin-card__badge');
      if (badge) {
        badge.textContent = el.checked ? 'Ativo' : 'Desativado';
        badge.classList.toggle('admin-card__badge--green', el.checked);
      }
    }
    if (bind === 'services.showPrices') {
      const badges = $$('#tabContent .admin-card__badge');
      const badge = badges.find((item) => /Preços (visíveis|ocultos)/.test(item.textContent || ''));
      if (badge) {
        badge.textContent = el.checked ? 'Preços visíveis' : 'Preços ocultos';
        badge.classList.toggle('admin-card__badge--green', el.checked);
        badge.classList.toggle('admin-card__badge--gold', !el.checked);
      }
    }
    markDirty();
    return;
  }

  if (listPath) {
    const list = getByPath(listPath);
    if (!Array.isArray(list)) return;
    const index = Number(el.dataset.index);
    if (!Number.isInteger(index) || index < 0 || index >= list.length) return;
    const field = el.dataset.field || '';
    const value = readFieldValue(el);
    if (field) {
      const item = list[index];
      if (!item || typeof item !== 'object') return;
      item[field] = value;
    } else {
      list[index] = value;
    }
    refreshRepeatHeading(el, listPath, index);
    markDirty();
  }
}

function onTabInput(event) {
  const el = event.target;
  if (!(el instanceof HTMLElement)) return;
  if (el.matches('input[type="checkbox"], input[type="radio"], select, input[type="file"]')) return;
  applyFieldEdit(el);
}

function onTabChange(event) {
  const el = event.target;
  if (!(el instanceof HTMLElement)) return;
  if (el.matches('input[type="file"]')) {
    if (el.id === 'logoFile') {
      const file = el.files?.[0];
      el.value = '';
      if (file) handleLogoFile(file);
    } else if (el.id === 'galleryFiles') {
      const files = Array.from(el.files || []);
      el.value = '';
      if (files.length) handleGalleryFiles(files);
    } else if (el.id === 'importFile') {
      const file = el.files?.[0];
      el.value = '';
      if (file) handleImportFile(file);
    }
    return;
  }
  if (el.matches('input[type="checkbox"], input[type="radio"], select')) applyFieldEdit(el);
}

function nextFrame(callback) {
  if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(callback);
  else setTimeout(callback, 16);
}

function focusListIndex(listPath, index) {
  nextFrame(() => {
    const root = $('#tabContent');
    if (!root || index < 0) return;
    const marker = root.querySelector(`[data-list="${listPath}"][data-index="${index}"]`);
    const card = marker?.closest('article');
    if (!card) return;
    card.scrollIntoView({ block: 'nearest' });
    const focusable = card.querySelector(
      'input:not([type="hidden"]):not([type="checkbox"]):not([disabled]), textarea, select, button:not([disabled])'
    );
    focusable?.focus({ preventScroll: true });
  });
}

function focusLastItem() {
  nextFrame(() => {
    const items = $$('#tabContent .repeat-item, #tabContent .media-card');
    const last = items[items.length - 1];
    if (!last) return;
    last.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const field = last.querySelector(
      'input:not([type="hidden"]):not([type="checkbox"]):not([disabled]), textarea, select'
    );
    field?.focus({ preventScroll: true });
  });
}

function addService() {
  state.content.services.items.push({
    id: uid('svc'),
    name: '',
    description: '',
    duration: '',
    price: null,
    priceFrom: false,
    featured: false,
    visible: true,
    icon: 'scissors'
  });
  markDirty();
  renderCurrentTab();
  focusLastItem();
}

function addParagraph() {
  state.content.about.paragraphs.push('');
  markDirty();
  renderCurrentTab();
  focusLastItem();
}

function addHighlight() {
  state.content.about.highlights.push({ icon: 'sparkle', title: '', text: '' });
  markDirty();
  renderCurrentTab();
  focusLastItem();
}

function addReview() {
  state.content.reviews.items.push({
    id: uid('rev'),
    author: '',
    rating: 5,
    date: currentMonth(),
    service: '',
    source: 'whatsapp',
    sourceUrl: '',
    text: '',
    realConfirmed: false,
    visible: false
  });
  markDirty();
  renderCurrentTab();
  focusLastItem();
}

function moveItem(listPath, index, direction) {
  const list = getByPath(listPath);
  if (!Array.isArray(list)) return;
  const target = index + direction;
  if (!Number.isInteger(index) || target < 0 || target >= list.length) return;
  const [item] = list.splice(index, 1);
  list.splice(target, 0, item);
  markDirty();
  renderCurrentTab();
  focusListIndex(listPath, target);
}

async function removeItem(listPath, index) {
  const list = getByPath(listPath);
  if (!Array.isArray(list) || index < 0 || index >= list.length) return;
  const isGallery = listPath === 'gallery.items';
  const ok = await askConfirm({
    title: isGallery ? 'Remover foto?' : 'Remover item?',
    text: isGallery
      ? 'A foto sai da galeria na tela e será excluída do armazenamento quando você salvar as alterações.'
      : 'Este item será removido da lista na tela. As alterações só valem para o site depois de salvar.',
    okLabel: 'Remover',
    danger: true
  });
  if (!ok) return;
  if (isGallery && list[index]?.url) queueStorageDelete(list[index].url);
  list.splice(index, 1);
  markDirty();
  renderCurrentTab();
  focusListIndex(listPath, Math.min(index, list.length - 1));
}

/* -------------------------------------------------------------------------- */
/* Eventos da aba                                                             */
/* -------------------------------------------------------------------------- */

function onTabClick(event) {
  const target = event.target instanceof Element ? event.target.closest('[data-action]') : null;
  if (!target) return;
  const action = target.dataset.action;
  if (action === 'goto-tab') {
    activateTab(target.dataset.tab || 'inicio');
    return;
  }
  if (action === 'pick-logo') {
    $('#logoFile')?.click();
    return;
  }
  if (action === 'pick-gallery') {
    $('#galleryFiles')?.click();
    return;
  }
  if (action === 'pick-import') {
    $('#importFile')?.click();
    return;
  }
  if (action === 'remove-logo') {
    removeLogo();
    return;
  }
  if (action === 'add-service') {
    addService();
    return;
  }
  if (action === 'add-paragraph') {
    addParagraph();
    return;
  }
  if (action === 'add-highlight') {
    addHighlight();
    return;
  }
  if (action === 'add-review') {
    addReview();
    return;
  }
  if (action === 'move-item') {
    moveItem(target.dataset.list || '', Number(target.dataset.index), Number(target.dataset.dir));
    return;
  }
  if (action === 'remove-item') {
    removeItem(target.dataset.list || '', Number(target.dataset.index));
    return;
  }
  if (action === 'refresh-messages') {
    loadMessages({ silent: false });
    return;
  }
  if (action === 'mark-all-read') {
    markAllRead();
    return;
  }
  if (action === 'messages-filter') {
    state.messagesFilter = target.dataset.filter || 'all';
    renderCurrentTab();
    return;
  }
  if (action === 'message-status') {
    setMessageStatus(target.dataset.id || '', target.dataset.status || '');
    return;
  }
  if (action === 'message-delete') {
    deleteMessage(target.dataset.id || '');
    return;
  }
  if (action === 'export-json') {
    exportJson();
    return;
  }
  if (action === 'export-csv') {
    exportCsv();
    return;
  }
  if (action === 'reset-content') {
    resetContent();
    return;
  }
  if (action === 'logout') {
    handleLogout();
  }
}

function onSubmit(event) {
  if (event.target?.id === 'changePasswordForm') {
    onChangePasswordSubmit(event);
  }
}

function bindStaticEvents() {
  $('#loginForm')?.addEventListener('submit', onLoginSubmit);
  $('#recoveryForm')?.addEventListener('submit', onRecoverySubmit);
  $('#newPasswordForm')?.addEventListener('submit', onNewPasswordSubmit);
  $('#saveBtn')?.addEventListener('click', saveContent);
  $('#logoutBtn')?.addEventListener('click', () => handleLogout());

  $('#showRecovery')?.addEventListener('click', () => {
    hideInlineAlert($('#authAlert'));
    setText('authTitle', 'Recuperar acesso');
    setText('authLead', 'Informe o e-mail cadastrado no painel e enviaremos um link para você criar uma nova senha.');
    const loginForm = $('#loginForm');
    const recoveryForm = $('#recoveryForm');
    if (loginForm) loginForm.hidden = true;
    if (recoveryForm) recoveryForm.hidden = false;
    const showRecovery = $('#showRecovery');
    const showLogin = $('#showLogin');
    if (showRecovery) showRecovery.hidden = true;
    if (showLogin) showLogin.hidden = false;
    const email = $('#loginEmail')?.value?.trim();
    if (email && $('#recoveryEmail')) $('#recoveryEmail').value = email;
    $('#recoveryEmail')?.focus();
  });

  $('#showLogin')?.addEventListener('click', () => {
    showLoginForm();
    $('#loginEmail')?.focus();
  });

  $$('[data-toggle-password]').forEach((button) => {
    button.addEventListener('click', () => {
      const input = document.getElementById(button.dataset.togglePassword || '');
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha');
      button.innerHTML = icon(show ? 'eye-off' : 'eye');
    });
  });

  $('#adminNav')?.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('[data-tab]') : null;
    if (button) activateTab(button.dataset.tab || 'inicio');
  });

  const tabContent = $('#tabContent');
  tabContent?.addEventListener('click', onTabClick);
  tabContent?.addEventListener('input', onTabInput);
  tabContent?.addEventListener('change', onTabChange);
  tabContent?.addEventListener('submit', onSubmit);
  $('#errorsBox')?.addEventListener('click', onTabClick);

  // Arrastar e soltar fotos na área de upload da galeria.
  const dropZoneSelector = '[data-action="pick-gallery"]';
  tabContent?.addEventListener('dragover', (event) => {
    const zone = event.target instanceof Element ? event.target.closest(dropZoneSelector) : null;
    if (!zone) return;
    event.preventDefault();
    zone.classList.add('is-dragover');
  });
  tabContent?.addEventListener('dragleave', (event) => {
    const zone = event.target instanceof Element ? event.target.closest(dropZoneSelector) : null;
    if (zone) zone.classList.remove('is-dragover');
  });
  tabContent?.addEventListener('drop', (event) => {
    const zone = event.target instanceof Element ? event.target.closest(dropZoneSelector) : null;
    if (!zone) return;
    event.preventDefault();
    zone.classList.remove('is-dragover');
    if (event.dataTransfer?.files?.length) handleGalleryFiles(event.dataTransfer.files);
  });

  $('#conflictBanner')?.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('[data-conflict-action="reload"]') : null;
    if (button) reloadLatestContent();
  });

  window.addEventListener('beforeunload', (event) => {
    if (!state.dirty) return;
    event.preventDefault();
    event.returnValue = '';
  });
}

/* -------------------------------------------------------------------------- */
/* Inicialização                                                              */
/* -------------------------------------------------------------------------- */

bindStaticEvents();
initAuth();
