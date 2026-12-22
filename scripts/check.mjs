#!/usr/bin/env node
/**
 * Verificação automática do projeto (sem dependências externas).
 * Checa: arquivos essenciais, sintaxe dos JS, imports locais, referências
 * locais em HTML/CSS, manifest, sitemap/robots, IDs duplicados e os
 * compromissos de conteúdo honesto do seed e da chave pública do Supabase.
 *
 * Uso: node scripts/check.mjs
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { SEED_CONTENT } from '../assets/js/seed.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
let checks = 0;

function check(condition, message) {
  checks += 1;
  if (!condition) errors.push(message);
}

function read(rel) {
  return readFileSync(path.join(root, rel), 'utf8');
}

function exists(rel) {
  return existsSync(path.join(root, rel));
}

function walk(dirRel, filter, output = []) {
  const abs = path.join(root, dirRel);
  if (!existsSync(abs)) return output;
  for (const entry of readdirSync(abs)) {
    if (entry === '.git' || entry === 'node_modules' || entry === 'backups') continue;
    const rel = path.join(dirRel, entry);
    const stats = statSync(path.join(root, rel));
    if (stats.isDirectory()) walk(rel, filter, output);
    else if (filter(rel)) output.push(rel.split(path.sep).join('/'));
  }
  return output;
}

function isExternalRef(ref) {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(ref) || ref.trim() === '';
}

/* 1. Arquivos essenciais ---------------------------------------------------- */
const essentialFiles = [
  'index.html',
  'privacidade.html',
  '404.html',
  'robots.txt',
  'sitemap.xml',
  'site.webmanifest',
  '.nojekyll',
  'admin/index.html',
  'assets/css/base.css',
  'assets/css/site.css',
  'assets/css/admin.css',
  'assets/js/config.js',
  'assets/js/seed.js',
  'assets/js/utils.js',
  'assets/js/icons.js',
  'assets/js/content.js',
  'assets/js/site.js',
  'assets/js/legal.js',
  'assets/js/admin.js',
  'assets/js/admin-ui.js',
  'assets/js/vendor/supabase.js',
  'assets/fonts/fraunces-latin.woff2',
  'assets/fonts/fraunces-italic-latin.woff2',
  'assets/fonts/plus-jakarta-sans-latin.woff2',
  'assets/img/logo-mark.svg',
  'assets/img/favicon.svg',
  'assets/img/favicon-32.png',
  'assets/img/apple-touch-icon.png',
  'assets/img/icon-192.png',
  'assets/img/icon-512.png',
  'assets/img/maskable-512.png',
  'assets/img/og-image.png',
  'assets/img/illustrations/hero-barber.svg',
  'assets/img/illustrations/map-decor.svg',
  'supabase/schema.sql',
  'SETUP.md',
  'README.md'
];
for (const file of essentialFiles) check(exists(file), `Arquivo essencial ausente: ${file}`);

/* 2. Sintaxe dos JavaScript ------------------------------------------------- */
const jsFiles = walk('assets/js', (rel) => rel.endsWith('.js')).filter((rel) => !rel.includes('/vendor/'));
jsFiles.push('scripts/check.mjs');
for (const file of jsFiles) {
  const result = spawnSync(process.execPath, ['--check', path.join(root, file)], { encoding: 'utf8' });
  check(result.status === 0, `Erro de sintaxe em ${file}: ${(result.stderr || '').trim().split('\n')[0] || 'falha'}`);
}

/* 3. Imports locais dos módulos --------------------------------------------- */
const importRe = /(?:from\s*|import\s*\(\s*)['"](\.\.?\/[^'"]+)['"]/g;
for (const file of jsFiles) {
  const source = read(file);
  let match;
  while ((match = importRe.exec(source))) {
    const clean = match[1].split(/[?#]/)[0];
    const target = path.normalize(path.join(path.dirname(file), clean)).split(path.sep).join('/');
    check(exists(target), `${file}: import local não encontrado: ${match[1]}`);
  }
}

/* 4. Referências locais em HTML --------------------------------------------- */
const htmlFiles = walk('.', (rel) => rel.endsWith('.html'));
for (const file of htmlFiles) {
  const html = read(file);
  const attrRe = /\b(?:href|src|poster)\s*=\s*["']([^"']+)["']/gi;
  let match;
  while ((match = attrRe.exec(html))) {
    const ref = match[1].trim();
    if (isExternalRef(ref)) continue;
    const clean = ref.split(/[?#]/)[0];
    if (!clean) continue;
    const target = clean.startsWith('/')
      ? clean.slice(1)
      : path.normalize(path.join(path.dirname(file), clean)).split(path.sep).join('/');
    check(exists(target), `${file}: referência local quebrada: ${ref}`);
  }

  const idRe = /\bid\s*=\s*["']([^"']+)["']/gi;
  const seen = new Map();
  while ((match = idRe.exec(html))) {
    const id = match[1];
    if (!id || id.includes('${')) continue;
    seen.set(id, (seen.get(id) || 0) + 1);
  }
  for (const [id, count] of seen) {
    check(count === 1, `${file}: id duplicado "${id}" (${count} vezes)`);
  }
}

/* 5. Referências locais em CSS ---------------------------------------------- */
const cssFiles = walk('assets/css', (rel) => rel.endsWith('.css'));
const cssUrlRe = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g;
for (const file of cssFiles) {
  const css = read(file);
  let match;
  while ((match = cssUrlRe.exec(css))) {
    const ref = match[2].trim();
    if (isExternalRef(ref)) continue;
    const clean = ref.split(/[?#]/)[0];
    if (!clean || clean.startsWith('/')) continue;
    const target = path.normalize(path.join(path.dirname(file), clean)).split(path.sep).join('/');
    check(exists(target), `${file}: url() local não encontrada: ${ref}`);
  }
}

/* 6. Manifest, sitemap, robots e SEO --------------------------------------- */
let manifest = null;
try {
  manifest = JSON.parse(read('site.webmanifest'));
} catch (error) {
  check(false, `site.webmanifest não é um JSON válido: ${error.message}`);
}
if (manifest) {
  check(typeof manifest.name === 'string' && manifest.name.length > 0, 'site.webmanifest sem name');
  for (const icon of manifest.icons || []) {
    const ref = String(icon.src || '').replace(/^\.\//, '');
    check(exists(ref), `site.webmanifest: ícone ausente: ${icon.src}`);
  }
}

const sitemap = read('sitemap.xml');
check(sitemap.includes('<urlset') && sitemap.includes('</urlset>'), 'sitemap.xml inválido');
check(/<loc>https:\/\/jonaszz7\.github\.io\/mauricio-barber\/<\/loc>/.test(sitemap), 'sitemap.xml sem a URL principal esperada');
check(!/SEU-|example\.com|placeholder/i.test(sitemap), 'sitemap.xml contém placeholder');

const robots = read('robots.txt');
check(/Sitemap:\s*https:\/\/jonaszz7\.github\.io\/mauricio-barber\/sitemap\.xml/.test(robots), 'robots.txt sem Sitemap esperado');
check(robots.includes('Disallow: /admin/') && robots.includes('Disallow: /mauricio-barber/admin/'), 'robots.txt deve bloquear /admin/ e /mauricio-barber/admin/');

const adminHtml = read('admin/index.html');
check(/name="robots"\s+content="noindex,\s*nofollow"/i.test(adminHtml), 'admin/index.html deve ter meta robots noindex, nofollow');

const indexHtml = read('index.html');
for (const meta of ['og:image', 'og:title', 'og:description', 'twitter:card']) {
  check(indexHtml.includes(`property="${meta}"`) || indexHtml.includes(`name="${meta}"`), `index.html sem metatag ${meta}`);
}
check(indexHtml.includes('application/ld+json'), 'index.html sem dados estruturados JSON-LD');
check(read('privacidade.html').includes('LGPD'), 'privacidade.html sem referência à LGPD');
check(/noindex/i.test(read('404.html')), '404.html deve ter meta robots noindex');

/* 7. Compromissos de conteúdo (seed) --------------------------------------- */
check(SEED_CONTENT.brand?.name === 'Maurício Barber', 'seed: nome da marca inesperado');
check((SEED_CONTENT.reviews?.items || []).length === 0, 'seed: avaliações devem começar vazias (zero conteúdo fictício)');
check((SEED_CONTENT.gallery?.items || []).length === 0, 'seed: galeria deve começar vazia (zero fotos fictícias)');
check(SEED_CONTENT.services?.showPrices === false, 'seed: preços devem começar ocultos');
check(
  (SEED_CONTENT.services?.items || []).every((item) => item.price === null),
  'seed: nenhum serviço deve começar com preço fictício'
);
for (const link of [
  SEED_CONTENT.contact?.instagram,
  SEED_CONTENT.contact?.facebook,
  SEED_CONTENT.contact?.tiktok,
  SEED_CONTENT.contact?.bookingUrl,
  SEED_CONTENT.location?.complement,
  SEED_CONTENT.location?.reference,
  SEED_CONTENT.reviews?.googleReviewUrl,
  SEED_CONTENT.reviews?.googleProfileUrl,
  SEED_CONTENT.contact?.email,
  SEED_CONTENT.contact?.phone
]) {
  check(!link, 'seed: canais/endereço opcionais devem começar vazios');
}
check(
  SEED_CONTENT.location?.addressLine === 'Av. Juracy de Sales Fortes',
  'seed: endereço deve ser a Av. Juracy de Sales Fortes (sem número inventado)'
);
check(SEED_CONTENT.location?.neighborhood === 'Nova São Luís Gonzaga', 'seed: bairro inesperado');
check(SEED_CONTENT.location?.postalCode === '65708-000', 'seed: CEP inesperado');
check(SEED_CONTENT.location?.placeName === 'Barbearia do Mauricio', 'seed: nome da ficha no Google Maps inesperado');

/* 8. Configuração pública do Supabase (nunca service_role) ------------------ */
const config = read('assets/js/config.js');
const urlMatch = /supabaseUrl:\s*'([^']*)'/.exec(config);
const keyMatch = /supabaseAnonKey:\s*'([^']*)'/.exec(config);
const urlValue = urlMatch ? urlMatch[1].trim() : '';
const keyValue = keyMatch ? keyMatch[1].trim() : '';
if (urlValue) {
  check(/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(urlValue), 'config.js: supabaseUrl em formato inesperado');
}
if (keyValue) {
  if (keyValue.startsWith('sb_publishable_')) {
    check(
      /^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(keyValue),
      'config.js: chave publishable em formato inesperado'
    );
  } else {
    check(!keyValue.startsWith('sb_secret_'), 'config.js: NUNCA use uma chave secreta (sb_secret_...) no site');
    check(keyValue.length > 30, 'config.js: supabaseAnonKey parece curta demais');
    try {
      const payload = JSON.parse(Buffer.from(keyValue.split('.')[1] || '', 'base64url').toString('utf8'));
      check(payload.role === 'anon', `config.js: a chave pública deve ter role "anon" (encontrado: ${payload.role})`);
    } catch {
      check(false, 'config.js: não foi possível ler a chave pública como JWT nem como chave publishable');
    }
  }
}

/* 9. Esquema SQL: proteções mínimas ---------------------------------------- */
const schema = read('supabase/schema.sql');
for (const needle of [
  'enable row level security',
  'create or replace function public.is_admin()',
  'create or replace function public.submit_message(',
  'grant execute on function public.submit_message(text, text, text, text) to anon, authenticated',
  "bucket_id = 'site-images'",
  'public.is_admin()'
]) {
  check(schema.includes(needle), `schema.sql: trecho esperado não encontrado: ${needle}`);
}
check((schema.match(/enable row level security/g) || []).length >= 3, 'schema.sql: RLS deve estar ativa nas três tabelas');

/* Resultado ----------------------------------------------------------------- */
if (errors.length) {
  console.error(`\n✗ ${errors.length} problema(s) encontrado(s) em ${checks} verificações:\n`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}
console.log(`✓ Tudo certo: ${checks} verificações passaram (${htmlFiles.length} HTML, ${jsFiles.length} JS, ${cssFiles.length} CSS).`);
