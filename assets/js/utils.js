/** Utilidades compartilhadas entre o site público e o painel admin. */

export function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

export function escapeHtml(value) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value ?? '').replace(/[&<>"']/g, (char) => map[char]);
}

/** Retorna uma URL http(s) segura ou string vazia. */
export function safeHttpUrl(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

export function digitsOnly(value) {
  return String(value ?? '').replace(/\D/g, '');
}

/** Normaliza para o formato internacional usado pelo wa.me (ex.: 5599982730276). */
export function normalizeWhatsAppNumber(value) {
  let digits = digitsOnly(value);
  if (digits.length === 10 || digits.length === 11) digits = `55${digits}`;
  return digits;
}

export function whatsappLink(number, message = '') {
  const normalized = normalizeWhatsAppNumber(number);
  if (!normalized) return '';
  const base = `https://wa.me/${normalized}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function telLink(phone) {
  const digits = digitsOnly(phone);
  return digits ? `tel:+${digits.length <= 11 ? `55${digits}` : digits}` : '';
}

export function socialUrl(value, base, type = 'handle') {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return safeHttpUrl(raw);
  const handle = raw.replace(/^@+/, '').replace(/^\/+|\/+$/g, '');
  if (!handle) return '';
  if (type === 'path') {
    return `${base}${handle.replace(/^\/+/, '')}`;
  }
  return `${base}${encodeURIComponent(handle)}`;
}

export function instagramUrl(value) {
  return socialUrl(value, 'https://instagram.com/', 'handle');
}

export function facebookUrl(value) {
  return socialUrl(value, 'https://facebook.com/', 'handle');
}

export function tiktokUrl(value) {
  return socialUrl(value, 'https://tiktok.com/@', 'handle');
}

export function formatBRL(value, { from = false } = {}) {
  const numeric = typeof value === 'number' ? value : Number(String(value ?? '').replace(',', '.'));
  if (!Number.isFinite(numeric) || numeric <= 0) return '';
  const formatted = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: Number.isInteger(numeric) ? 0 : 2,
    maximumFractionDigits: 2
  }).format(numeric);
  return from ? `A partir de ${formatted}` : formatted;
}

export function formatMonthYear(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const match = /^(\d{4})-(\d{2})$/.exec(raw);
  if (!match) return raw;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, 1);
  try {
    return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(date);
  } catch {
    return raw;
  }
}

export function formatDateTimePtBr(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

export function timeToHHMM(value) {
  return String(value ?? '').slice(0, 5);
}

/** Rótulo amigável para um horário "08:00" → "08h". "08:30" → "08h30". */
export function prettyTime(value) {
  const [hour, minute = '00'] = timeToHHMM(value).split(':');
  if (!hour) return '';
  return minute === '00' ? `${hour}h` : `${hour}h${minute}`;
}

/**
 * Resume os dias abertos e o horário comum, ex.: "Seg a sáb · 08h às 19h".
 * Se os horários variarem, retorna apenas "Seg a sáb".
 */
export function scheduleSummary(hours = []) {
  const open = hours.filter((day) => day && !day.closed);
  if (!open.length) return 'Horários pelo WhatsApp';
  const order = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const openKeys = open.map((d) => d.key).sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const labels = { mon: 'seg', tue: 'ter', wed: 'qua', thu: 'qui', fri: 'sex', sat: 'sáb', sun: 'dom' };
  const consecutive = openKeys.every((key, index) => {
    if (index === 0) return true;
    return order.indexOf(key) === order.indexOf(openKeys[index - 1]) + 1;
  });
  let days;
  if (openKeys.length === 1) {
    days = { mon: 'Segunda', tue: 'Terça', wed: 'Quarta', thu: 'Quinta', fri: 'Sexta', sat: 'Sábado', sun: 'Domingo' }[openKeys[0]];
  } else if (consecutive) {
    days = `${capitalize(labels[openKeys[0]])} a ${labels[openKeys[openKeys.length - 1]]}`;
  } else {
    days = openKeys.map((key) => capitalize(labels[key])).join(', ');
  }
  const times = new Set(open.map((d) => `${timeToHHMM(d.open)}-${timeToHHMM(d.close)}`));
  if (times.size === 1) {
    const first = open[0];
    return `${days} · ${prettyTime(first.open)} às ${prettyTime(first.close)}`;
  }
  return days;
}

export function capitalize(value) {
  const text = String(value ?? '');
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
}

export function uid(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Mostra o endereço completo em uma linha, ou apenas cidade/UF se não houver rua. */
export function fullAddress(location = {}) {
  const streetParts = [location.addressLine, location.neighborhood, location.complement].filter(Boolean);
  const cityState = [location.city, location.state].filter(Boolean).join(' — ');
  if (!location.addressLine) return cityState;
  return [streetParts.join(', '), location.postalCode ? `CEP ${location.postalCode}` : '', cityState].filter(Boolean).join(' · ');
}

export function mapsSearchUrl(location = {}) {
  const parts = [
    location.placeName,
    location.addressLine,
    location.neighborhood,
    location.city,
    location.state,
    location.postalCode,
    'Brasil'
  ].filter(Boolean);
  const query = parts.join(', ') || 'São Luís Gonzaga do Maranhão, MA';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function mapsEmbedUrl(location = {}) {
  const parts = [location.addressLine, location.neighborhood, location.city, location.state].filter(Boolean);
  const query = parts.join(', ');
  if (!query) return '';
  return `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed&hl=pt-BR&z=17`;
}

/** Limita e valida campos de texto simples. */
export function trimTo(value, max) {
  return String(value ?? '').trim().slice(0, max);
}
