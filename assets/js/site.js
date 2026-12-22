/**
 * Site público da Maurício Barber.
 * Renderiza o conteúdo publicado (Supabase) ou o conteúdo padrão (seed),
 * cuida do menu mobile, galeria/lightbox, mapa sob clique e formulário de contato.
 */

import { isSupabaseConfigured } from './config.js';
import { loadPublicContent, sendContactMessage } from './content.js';
import { cloneSeed } from './seed.js';
import { icon } from './icons.js';
import {
  escapeHtml,
  safeHttpUrl,
  normalizeWhatsAppNumber,
  whatsappLink,
  telLink,
  instagramUrl,
  facebookUrl,
  tiktokUrl,
  formatBRL,
  formatMonthYear,
  prettyTime,
  scheduleSummary,
  fullAddress,
  mapsSearchUrl,
  mapsEmbedUrl
} from './utils.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const SERVICE_TONES = ['terracotta', 'gold', 'sage', 'orange', 'forest', 'peach'];
const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

const state = {
  content: cloneSeed(),
  gallery: [],
  lightboxIndex: -1,
  mapLoaded: false
};

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value == null ? '' : String(value);
}

function setHtml(id, value) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = value;
}

function waLink(message) {
  return whatsappLink(state.content.contact.whatsapp, message);
}

function bookingOrWaLink() {
  const { contact } = state.content;
  const booking = safeHttpUrl(contact.bookingUrl);
  return booking || waLink(contact.whatsappMessage);
}

function cityState() {
  const { location } = state.content;
  return [location.city, location.state].filter(Boolean).join(' — ');
}

function normalizePath(url) {
  const value = safeHttpUrl(url) || '';
  return value ? value.replace(/\/+$/, '') : '';
}

/* -------------------------------------------------------------------------- */
/* Render: chrome (cabeçalho, SEO, rodapé, flutuantes)                         */
/* -------------------------------------------------------------------------- */

function applySeo(content) {
  const { seo, brand, contact, location } = content;
  const pageUrl = `${window.location.origin}${window.location.pathname}`;
  const ogImage = new URL('assets/img/og-image.png', pageUrl).href;

  document.title = seo.title || brand.name;

  const setMeta = (selector, attr, value) => {
    const el = $(selector);
    if (el && value) el.setAttribute(attr, value);
  };
  setMeta('meta[name="description"]', 'content', seo.description);
  setMeta('meta[property="og:url"]', 'content', pageUrl);
  setMeta('meta[name="twitter:url"]', 'content', pageUrl);
  const canonical = $('link[rel="canonical"]');
  if (canonical) canonical.setAttribute('href', pageUrl);
  setMeta('meta[property="og:title"]', 'content', seo.title);
  setMeta('meta[property="og:description"]', 'content', seo.description);
  setMeta('meta[property="og:site_name"]', 'content', brand.name);
  setMeta('meta[property="og:image"]', 'content', ogImage);
  setMeta('meta[name="twitter:title"]', 'content', seo.title);
  setMeta('meta[name="twitter:description"]', 'content', seo.description);
  setMeta('meta[name="twitter:image"]', 'content', ogImage);

  const logoAbsolute = content.brand.logoUrl
    ? content.brand.logoUrl
    : new URL('assets/img/logo-mark.svg', pageUrl).href;

  const data = {
    '@context': 'https://schema.org',
    '@type': 'HairSalon',
    name: brand.name,
    description: seo.description || content.hero.subtitle,
    url: pageUrl,
    image: ogImage,
    logo: logoAbsolute,
    telephone: contact.whatsappDisplay || `+${normalizeWhatsAppNumber(contact.whatsapp)}`,
    address: {
      '@type': 'PostalAddress',
      addressLocality: location.city,
      addressRegion: location.state,
      addressCountry: 'BR'
    },
    areaServed: [location.city, location.state].filter(Boolean).join(' — ')
  };

  if (location.addressLine) data.address.streetAddress = location.addressLine;
  if (location.postalCode) data.address.postalCode = location.postalCode;

  const mapUrl = mapsSearchUrl(location);
  if (mapUrl) data.hasMap = mapUrl;

  const hasGeo =
    location.lat !== undefined &&
    location.lat !== null &&
    location.lat !== '' &&
    location.lng !== undefined &&
    location.lng !== null &&
    location.lng !== '';
  const lat = Number(location.lat);
  const lng = Number(location.lng);
  if (hasGeo && Number.isFinite(lat) && Number.isFinite(lng)) {
    data.geo = { '@type': 'GeoCoordinates', latitude: lat, longitude: lng };
  }

  const openDays = (location.hours || []).filter((day) => day && !day.closed && day.open && day.close);
  if (openDays.length) {
    const mapDays = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
    data.openingHoursSpecification = openDays.map((day) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: mapDays[day.key] || day.key,
      opens: day.open,
      closes: day.close
    }));
  }

  const socialSameAs = [instagramUrl(contact.instagram), facebookUrl(contact.facebook), tiktokUrl(contact.tiktok)].filter(Boolean);
  if (socialSameAs.length) data.sameAs = socialSameAs;

  const reviews = getVisibleReviews(content);
  if (reviews.length) {
    const avg = reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length;
    data.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(avg.toFixed(1)),
      reviewCount: reviews.length,
      bestRating: 5,
      worstRating: 1
    };
    data.review = reviews.map((review) => ({
      '@type': 'Review',
      author: { '@type': 'Person', name: review.author },
      datePublished: review.date ? `${review.date}-01` : undefined,
      reviewBody: review.text,
      reviewRating: {
        '@type': 'Rating',
        ratingValue: Number(review.rating) || 5,
        bestRating: 5,
        worstRating: 1
      }
    }));
  }

  const script = document.getElementById('structuredData');
  if (script) script.textContent = JSON.stringify(data);
}

function renderBrand(content) {
  const { brand } = content;
  const logo = safeHttpUrl(brand.logoUrl) || brand.logoUrl || '';
  const logoSrc = logo || 'assets/img/logo-mark.svg';
  const mark = $('#brandLogo');
  if (mark) mark.src = logoSrc;
  const footerLogo = $('#footerLogo');
  if (footerLogo) footerLogo.src = logoSrc;

  setText('brandName', brand.name);
  setText('brandTagline', brand.tagline);
  setText('footerName', brand.name);
  setText('footerTagline', brand.tagline);
}

function renderAnnouncement(content) {
  const { announcement } = content;
  const box = $('#announcement');
  if (!box) return;

  const text = String(announcement.text || '').trim();
  if (!announcement.active || !text) {
    box.hidden = true;
    return;
  }

  box.hidden = false;
  setText('announcementText', text);

  const link = $('#announcementLink');
  if (link) {
    const custom = String(announcement.linkUrl || '').trim();
    let href;
    if (custom.startsWith('#')) href = custom;
    else if (custom.startsWith('/')) href = `.${custom}`;
    else href = safeHttpUrl(custom) || waLink(content.contact.whatsappMessage);

    link.href = href;
    const external = !href.startsWith('#') && !href.startsWith('.');
    if (external) {
      link.target = '_blank';
      link.rel = 'noopener';
    } else {
      link.removeAttribute('target');
      link.removeAttribute('rel');
    }
    const label = String(announcement.linkLabel || '').trim() || 'Chamar no WhatsApp';
    link.setAttribute('aria-label', label);
    link.innerHTML = `${escapeHtml(label)} ${icon('arrow-right', 'icon')}`;
  }
}

function renderHeaderAndHero(content) {
  const { hero, contact, location } = content;
  const wa = waLink(contact.whatsappMessage);
  const hours = scheduleSummary(location.hours);

  setText('mobileHours', hours);
  setText('mobileCity', cityState());
  setText('mobileCtaLabel', hero.primaryCta || 'Agendar pelo WhatsApp');
  setText('heroPrimaryLabel', hero.primaryCta || 'Agendar pelo WhatsApp');
  setText('heroSecondaryLabel', hero.secondaryCta || 'Ver serviços');
  setText('heroEyebrowText', hero.eyebrow);
  setText('heroTitleBefore', hero.titleBefore);
  setText('heroTitleHighlight', hero.titleHighlight);
  setText('heroTitleAfter', hero.titleAfter);
  setText('heroSubtitle', hero.subtitle);
  setText('heroNoteText', hero.note);
  setText('heroHours', hours);
  setText('heroCity', cityState());

  const headerCta = $('#headerCta');
  const mobileCta = $('#mobileCta');
  const heroPrimary = $('#heroPrimary');
  const target = wa || bookingOrWaLink() || '#contato';
  for (const el of [headerCta, mobileCta, heroPrimary]) {
    if (!el) continue;
    el.href = target;
    if (target.startsWith('http')) {
      el.target = '_blank';
      el.rel = 'noopener';
    }
  }
}

function renderFooter(content) {
  const { footer, contact, location } = content;
  setText('footerText', footer.text);
  setText('footerNote', footer.note);
  setText('footerYear', new Date().getFullYear());

  const items = [];
  const wa = waLink(contact.whatsappMessage);
  if (wa) {
    items.push({
      href: wa,
      external: true,
      icon: 'whatsapp',
      text: `WhatsApp · ${contact.whatsappDisplay || contact.whatsapp}`
    });
  }
  const phone = telLink(contact.phone);
  if (phone) items.push({ href: phone, icon: 'phone', text: contact.phone });
  if (contact.email) items.push({ href: `mailto:${contact.email}`, icon: 'mail', text: contact.email });

  const insta = instagramUrl(contact.instagram);
  if (insta) items.push({ href: insta, external: true, icon: 'instagram', text: contact.instagram.startsWith('@') ? contact.instagram : 'Instagram' });

  const face = facebookUrl(contact.facebook);
  if (face) items.push({ href: face, external: true, icon: 'facebook', text: 'Facebook' });

  const tiktok = tiktokUrl(contact.tiktok);
  if (tiktok) items.push({ href: tiktok, external: true, icon: 'tiktok', text: 'TikTok' });

  const address = fullAddress(location);
  if (address) items.push({ href: mapsSearchUrl(location), external: true, icon: 'pin', text: address });

  const hours = scheduleSummary(location.hours);
  if (hours) items.push({ href: '#localizacao', icon: 'clock', text: hours });

  setHtml(
    'footerContact',
    items
      .map((item) => {
        const attrs = [
          `href="${escapeHtml(item.href)}"`,
          item.external ? 'target="_blank" rel="noopener"' : '',
          'class="footer-contact-item"'
        ]
          .filter(Boolean)
          .join(' ');
        return `<a ${attrs}>${icon(item.icon, 'icon')}<span>${escapeHtml(item.text)}</span></a>`;
      })
      .join('')
  );

  const float = $('#whatsappFloat');
  if (float) {
    float.href = wa || '#contato';
    if (wa) {
      float.target = '_blank';
      float.rel = 'noopener';
    }
    float.setAttribute('aria-label', `Falar com a ${content.brand.name} pelo WhatsApp`);
  }
}

/* -------------------------------------------------------------------------- */
/* Render: serviços                                                           */
/* -------------------------------------------------------------------------- */

function renderServices(content) {
  const { services, contact } = content;
  setText('servicesEyebrowText', services.eyebrow);
  setText('servicesTitle', services.title);
  setText('servicesIntro', services.intro);

  const items = (services.items || []).filter((item) => item && item.visible !== false && item.name);
  const grid = $('#servicesGrid');
  if (!grid) return;

  if (!items.length) {
    grid.innerHTML = `
      <div class="reviews-empty" style="grid-column: 1 / -1">
        <span class="reviews-empty__icon">${icon('scissors', 'icon')}</span>
        <h3>Serviços confirmados pelo WhatsApp</h3>
        <p>Chame a barbearia para conhecer os serviços disponíveis e combinar o melhor horário.</p>
        <div class="reviews-empty__actions">
          <a class="btn btn--primary" href="${escapeHtml(waLink(contact.whatsappMessage))}" target="_blank" rel="noopener">${icon('whatsapp', 'icon')} Chamar no WhatsApp</a>
        </div>
      </div>`;
    return;
  }

  grid.innerHTML = items
    .map((item, index) => {
      const featured = Boolean(item.featured);
      const tone = featured ? '' : `tone-${SERVICE_TONES[index % SERVICE_TONES.length]}`;
      const priceText = services.showPrices ? formatBRL(item.price, { from: Boolean(item.priceFrom) }) : '';
      const message = `Olá! Gostaria de agendar ${item.name} na Maurício Barber.`;
      const href = waLink(message) || '#contato';

      return `
        <article class="service-card ${tone} ${featured ? 'service-card--featured' : ''} reveal" style="--reveal-delay: ${Math.min(index, 5) * 70}ms">
          <div class="service-card__top">
            <span class="service-card__icon">${icon(item.icon || 'sparkle', 'icon')}</span>
            ${featured ? `<span class="service-card__badge">${icon('star4', 'icon')} Destaque</span>` : ''}
          </div>
          <h3>${escapeHtml(item.name)}</h3>
          ${item.duration ? `<span class="service-card__duration">${icon('clock', 'icon')} ${escapeHtml(item.duration)}</span>` : ''}
          <p class="service-card__desc">${escapeHtml(item.description || '')}</p>
          <div class="service-card__footer">
            ${
              priceText
                ? `<span class="service-card__price">${escapeHtml(priceText)}</span>`
                : '<span class="service-card__price service-card__price--muted">Consulte no WhatsApp</span>'
            }
            <a class="service-card__cta" href="${escapeHtml(href)}" target="_blank" rel="noopener" aria-label="Agendar ${escapeHtml(item.name)} pelo WhatsApp">
              Agendar ${icon('arrow-right', 'icon')}
            </a>
          </div>
        </article>`;
    })
    .join('');
}

/* -------------------------------------------------------------------------- */
/* Render: sobre                                                              */
/* -------------------------------------------------------------------------- */

function renderAbout(content) {
  const { about } = content;
  setText('aboutEyebrowText', about.eyebrow);
  setText('aboutTitle', about.title);
  setText('aboutQuote', about.quote);

  const paragraphs = (about.paragraphs || []).map((p) => String(p || '').trim()).filter(Boolean);
  const paragraphsEl = $('#aboutParagraphs');
  if (paragraphsEl) {
    paragraphsEl.innerHTML = paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('');
    paragraphsEl.hidden = !paragraphs.length;
  }

  const highlights = (about.highlights || []).filter((h) => h && (h.title || h.text));
  const highlightsEl = $('#aboutHighlights');
  if (highlightsEl) {
    highlightsEl.innerHTML = highlights
      .map(
        (h) => `
        <div class="about__highlight">
          <span class="about__highlight-icon">${icon(h.icon || 'sparkle', 'icon')}</span>
          <div>
            <h3>${escapeHtml(h.title || '')}</h3>
            <p>${escapeHtml(h.text || '')}</p>
          </div>
        </div>`
      )
      .join('');
    highlightsEl.hidden = !highlights.length;
  }
}

/* -------------------------------------------------------------------------- */
/* Render: galeria + lightbox                                                 */
/* -------------------------------------------------------------------------- */

function renderGallery(content) {
  const { gallery, contact } = content;
  setText('galleryEyebrowText', gallery.eyebrow);
  setText('galleryTitle', gallery.title);
  setText('galleryIntro', gallery.intro);

  const items = (gallery.items || []).filter((item) => item && safeHttpUrl(item.url));
  state.gallery = items;

  const box = $('#galleryContent');
  if (!box) return;

  if (!items.length) {
    const wa = waLink(contact.whatsappMessage);
    box.innerHTML = `
      <div class="gallery-empty">
        <div class="gallery-empty__mosaic" aria-hidden="true">
          <div class="gallery-tile">${icon('scissors', 'icon')}<span class="gallery-tile__label">Corte</span></div>
          <div class="gallery-tile">${icon('mustache', 'icon')}<span class="gallery-tile__label">Barba</span></div>
          <div class="gallery-tile">${icon('sparkle', 'icon')}<span class="gallery-tile__label">Capricho</span></div>
          <div class="gallery-tile">${icon('armchair', 'icon')}<span class="gallery-tile__label">Cadeira</span></div>
        </div>
        <div class="gallery-empty__copy">
          <span class="eyebrow">${icon('image', 'icon')} Fotos reais em breve</span>
          <h3>${escapeHtml(gallery.emptyTitle || 'Galeria em preparação')}</h3>
          <p>${escapeHtml(gallery.emptyText || '')}</p>
          <a class="btn btn--primary" href="${escapeHtml(wa || '#contato')}" target="_blank" rel="noopener">
            ${icon('whatsapp', 'icon')} Falar no WhatsApp
          </a>
        </div>
      </div>`;
    return;
  }

  box.innerHTML = `
    <div class="gallery-grid">
      ${items
        .map((item, index) => {
          const alt = item.alt || item.caption || `Foto da ${content.brand.name}`;
          return `
            <button class="gallery-item" type="button" data-gallery-index="${index}" aria-label="Ampliar foto: ${escapeHtml(alt)}">
              <img src="${escapeHtml(safeHttpUrl(item.url))}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async" />
              ${item.caption ? `<span class="gallery-item__caption">${escapeHtml(item.caption)}</span>` : ''}
            </button>`;
        })
        .join('')}
    </div>`;
}

function openLightbox(index) {
  const dialog = $('#lightbox');
  if (!dialog) return;
  const items = state.gallery;
  if (!items.length) return;

  const total = items.length;
  state.lightboxIndex = ((index % total) + total) % total;
  const item = items[state.lightboxIndex];

  const img = $('#lightboxImg');
  const caption = $('#lightboxCaption');
  if (img) {
    img.src = safeHttpUrl(item.url);
    img.alt = item.alt || item.caption || 'Foto da galeria';
  }
  if (caption) {
    caption.textContent = item.caption || '';
    caption.hidden = !item.caption;
  }
  const prev = $('#lightboxPrev');
  const next = $('#lightboxNext');
  if (prev) prev.hidden = total < 2;
  if (next) next.hidden = total < 2;

  if (typeof dialog.showModal === 'function') {
    if (!dialog.open) dialog.showModal();
  } else {
    dialog.setAttribute('open', '');
  }
  document.body.classList.add('no-scroll');
}

function closeLightbox() {
  const dialog = $('#lightbox');
  if (!dialog) return;
  if (typeof dialog.close === 'function') {
    if (dialog.open) dialog.close();
  } else {
    dialog.removeAttribute('open');
  }
  document.body.classList.remove('no-scroll');
}

function setupLightbox() {
  const dialog = $('#lightbox');
  if (!dialog) return;

  $('#galleryContent')?.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-gallery-index]');
    if (trigger) openLightbox(Number(trigger.dataset.galleryIndex));
  });

  $('#lightboxClose')?.addEventListener('click', closeLightbox);
  $('#lightboxPrev')?.addEventListener('click', () => openLightbox(state.lightboxIndex - 1));
  $('#lightboxNext')?.addEventListener('click', () => openLightbox(state.lightboxIndex + 1));

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeLightbox();
  });
  dialog.addEventListener('close', () => document.body.classList.remove('no-scroll'));
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      openLightbox(state.lightboxIndex - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      openLightbox(state.lightboxIndex + 1);
    }
  });
}

/* -------------------------------------------------------------------------- */
/* Render: avaliações (somente reais e confirmadas)                           */
/* -------------------------------------------------------------------------- */

function getVisibleReviews(content) {
  return (content.reviews.items || []).filter(
    (review) =>
      review &&
      review.realConfirmed === true &&
      review.visible !== false &&
      String(review.author || '').trim() &&
      String(review.text || '').trim()
  );
}

function starsHtml(rating, { offClass = 'icon--off' } = {}) {
  const value = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
  return Array.from({ length: 5 }, (_, index) =>
    index < value ? icon('star', 'icon') : icon('star-outline', `icon ${offClass}`)
  ).join('');
}

function renderReviews(content) {
  const { reviews, contact, brand } = content;
  setText('reviewsEyebrowText', reviews.eyebrow);
  setText('reviewsTitle', reviews.title);
  setText('reviewsIntro', reviews.intro);

  const box = $('#reviewsContent');
  if (!box) return;

  const visible = getVisibleReviews(content);
  const inviteMessage = reviews.whatsappInviteText || 'Olá! Já cortei na Maurício Barber e quero compartilhar minha experiência.';
  const inviteWa = waLink(inviteMessage) || '#contato';
  const googleReview = safeHttpUrl(reviews.googleReviewUrl);
  const googleProfile = safeHttpUrl(reviews.googleProfileUrl);

  if (!visible.length) {
    box.innerHTML = `
      <div class="reviews-empty">
        <span class="reviews-empty__icon">${icon('quote', 'icon')}</span>
        <h3>${escapeHtml(reviews.emptyTitle || 'Ainda não há avaliações publicadas por aqui')}</h3>
        <p>${escapeHtml(reviews.emptyText || '')}</p>
        <div class="reviews-empty__actions">
          <a class="btn btn--primary" href="${escapeHtml(inviteWa)}" target="_blank" rel="noopener">
            ${icon('whatsapp', 'icon')} Contar minha experiência
          </a>
          ${
            googleReview
              ? `<a class="btn btn--outline" href="${escapeHtml(googleReview)}" target="_blank" rel="noopener">${icon('star-outline', 'icon')} Avaliar no Google</a>`
              : ''
          }
          ${
            googleProfile
              ? `<a class="btn btn--ghost btn--sm" href="${escapeHtml(googleProfile)}" target="_blank" rel="noopener">Ver perfil no Google ${icon('arrow-up-right', 'icon')}</a>`
              : ''
          }
        </div>
        <span class="reviews-empty__note">${icon('shield', 'icon')} Publicamos apenas avaliações reais, adicionadas manualmente pela barbearia.</span>
      </div>`;
    return;
  }

  const total = visible.length;
  const average = visible.reduce((sum, r) => sum + Math.max(1, Math.min(5, Number(r.rating) || 5)), 0) / total;
  const score = average.toFixed(1).replace('.', ',');
  const countLabel = total === 1 ? '1 avaliação real de cliente' : `${total} avaliações reais de clientes`;

  const cards = visible
    .map((review) => {
      const rating = Math.max(1, Math.min(5, Number(review.rating) || 5));
      const author = String(review.author || '').trim();
      const initial = author.charAt(0).toUpperCase() || '★';
      const dateLabel = review.date ? formatMonthYear(review.date) : '';
      const metaParts = [review.service, dateLabel].filter(Boolean).map(escapeHtml);
      const sourceUrl = safeHttpUrl(review.sourceUrl);
      const sourceLabel = { google: 'Google', whatsapp: 'WhatsApp', instagram: 'Instagram', indicacao: 'Indicação' }[review.source] || 'Ver original';

      return `
        <article class="review-card">
          <div class="review-card__stars" aria-label="Nota ${rating} de 5">${starsHtml(rating)}</div>
          <p class="review-card__text">“${escapeHtml(String(review.text || '').trim())}”</p>
          <div class="review-card__footer">
            <span class="review-card__avatar" aria-hidden="true">${escapeHtml(initial)}</span>
            <div>
              <div class="review-card__author">${escapeHtml(author)}</div>
              <div class="review-card__meta">
                ${metaParts.length ? `<span>${metaParts.join(' · ')}</span>` : ''}
                ${sourceUrl ? `<a href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener">${escapeHtml(sourceLabel)} ${icon('arrow-up-right', 'icon')}</a>` : ''}
              </div>
            </div>
          </div>
        </article>`;
    })
    .join('');

  box.innerHTML = `
    <div class="reviews-summary">
      <span class="reviews-summary__score" aria-hidden="true">${escapeHtml(score)}</span>
      <div>
        <div class="reviews-summary__stars" aria-hidden="true">${starsHtml(average, { offClass: 'icon--off' })}</div>
        <div class="reviews-summary__meta">${countLabel} · média ${escapeHtml(score)} de 5</div>
      </div>
    </div>
    <div class="reviews-grid">${cards}</div>
    <div class="reviews-actions">
      <a class="btn btn--primary" href="${escapeHtml(inviteWa)}" target="_blank" rel="noopener">
        ${icon('whatsapp', 'icon')} Contar minha experiência
      </a>
      ${
        googleReview
          ? `<a class="btn btn--outline" href="${escapeHtml(googleReview)}" target="_blank" rel="noopener">${icon('star-outline', 'icon')} Avaliar no Google</a>`
          : ''
      }
      <span class="reviews-empty__note" style="margin: 0 0 0 auto">${icon('shield', 'icon')} Avaliações reais de clientes da ${escapeHtml(brand.name)}.</span>
    </div>`;
}

/* -------------------------------------------------------------------------- */
/* Render: localização, horários e mapa                                       */
/* -------------------------------------------------------------------------- */

function renderLocation(content) {
  const { location, contact } = content;
  setText('locationEyebrowText', location.eyebrow);
  setText('locationTitle', location.title);
  setText('locationIntro', location.intro);

  const hasStreet = Boolean(String(location.addressLine || '').trim());
  const city = cityState();

  setText('locationAddressTitle', hasStreet ? location.addressLine : city || 'São Luís Gonzaga do Maranhão — MA');
  const detailParts = hasStreet
    ? [
        location.neighborhood,
        location.complement,
        location.postalCode ? `CEP ${location.postalCode}` : '',
        location.reference ? `Referência: ${location.reference}` : '',
        city
      ].filter(Boolean)
    : ['Endereço completo pelo WhatsApp'];
  setText('locationAddressDetail', detailParts.join(' · '));

  const wa = waLink(contact.whatsappMessage);
  const locationWa = $('#locationWa');
  if (locationWa) {
    locationWa.href = wa || '#contato';
    if (wa) {
      locationWa.target = '_blank';
      locationWa.rel = 'noopener';
    }
  }

  const todayKey = DAY_KEYS[new Date().getDay()];
  const hours = Array.isArray(location.hours) ? location.hours : [];
  const orders = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const sorted = [...hours].sort((a, b) => orders.indexOf(a.key) - orders.indexOf(b.key));

  setHtml(
    'hoursList',
    sorted
      .map((day) => {
        const closed = Boolean(day.closed) || !day.open || !day.close;
        const isToday = day.key === todayKey;
        const time = closed ? 'Fechado' : `${prettyTime(day.open)} às ${prettyTime(day.close)}`;
        return `
          <div class="hours-row ${closed ? 'hours-row--closed' : ''} ${isToday ? 'hours-row--today' : ''}">
            <span class="hours-row__day">${escapeHtml(day.label || day.short || '')}${isToday ? ' <span class="visually-hidden">(hoje)</span>' : ''}</span>
            <span class="hours-row__time">${escapeHtml(time)}</span>
          </div>`;
      })
      .join('')
  );

  const note = String(location.hoursNote || '').trim();
  const noteEl = $('#hoursNote');
  if (noteEl) {
    noteEl.textContent = note;
    noteEl.hidden = !note;
  }

  setText('mapCityTitle', hasStreet ? location.addressLine : city || 'São Luís Gonzaga — MA');
  setText('mapCitySubtitle', hasStreet ? 'Toque para carregar o mapa' : 'Toque para abrir no Google Maps');

  // Reseta o mapa quando o endereço muda.
  const panel = $('#mapPanel');
  const existingFrame = panel?.querySelector('iframe');
  if (existingFrame) existingFrame.remove();
  state.mapLoaded = false;
  const overlay = $('#mapOverlay');
  if (overlay) overlay.hidden = false;

  const externalBtn = $('.location-actions [data-map-trigger]');
  if (externalBtn) {
    const mapsUrl = mapsSearchUrl(location);
    externalBtn.dataset.mapsUrl = mapsUrl;
  }
}

function handleMapTrigger(event) {
  const trigger = event.target.closest('[data-map-trigger]');
  if (!trigger) return;

  const { location } = state.content;
  const hasStreet = Boolean(String(location.addressLine || '').trim());
  const panel = $('#mapPanel');
  const clickedInsidePanel = panel && panel.contains(trigger);

  if (hasStreet && clickedInsidePanel) {
    if (!state.mapLoaded) {
      const overlay = $('#mapOverlay');
      if (overlay) overlay.hidden = true;
      const iframe = document.createElement('iframe');
      iframe.src = mapsEmbedUrl(location);
      iframe.title = `Mapa de localização da ${state.content.brand.name}`;
      iframe.loading = 'lazy';
      iframe.referrerPolicy = 'no-referrer-when-downgrade';
      iframe.allowFullscreen = true;
      panel.appendChild(iframe);
      state.mapLoaded = true;
    }
    return;
  }

  const url = trigger.dataset.mapsUrl || mapsSearchUrl(location);
  window.open(url, '_blank', 'noopener');
}

/* -------------------------------------------------------------------------- */
/* Render: contato (canais + formulário)                                      */
/* -------------------------------------------------------------------------- */

function contactChannels(content) {
  const { contact, location } = content;
  const channels = [];

  const wa = waLink(contact.whatsappMessage);
  if (wa) {
    channels.push({
      href: wa,
      external: true,
      className: 'contact-channel--wa',
      icon: 'whatsapp',
      title: 'WhatsApp',
      text: contact.whatsappDisplay || contact.whatsapp
    });
  }

  const booking = safeHttpUrl(contact.bookingUrl);
  if (booking) {
    channels.push({
      href: booking,
      external: true,
      className: 'contact-channel--booking',
      icon: 'calendar',
      title: 'Agende online',
      text: 'Escolha o melhor horário no link de agendamento'
    });
  }

  const insta = instagramUrl(contact.instagram);
  if (insta) {
    channels.push({
      href: insta,
      external: true,
      className: 'contact-channel--insta',
      icon: 'instagram',
      title: 'Instagram',
      text: contact.instagram.startsWith('@') || /^https?:/i.test(contact.instagram) ? contact.instagram : `@${contact.instagram}`
    });
  }

  const phone = telLink(contact.phone);
  if (phone) {
    channels.push({
      href: phone,
      external: false,
      icon: 'phone',
      title: 'Telefone',
      text: contact.phone
    });
  }

  if (contact.email) {
    channels.push({
      href: `mailto:${contact.email}`,
      external: false,
      icon: 'mail',
      title: 'E-mail',
      text: contact.email
    });
  }

  const face = facebookUrl(contact.facebook);
  if (face) {
    channels.push({ href: face, external: true, icon: 'facebook', title: 'Facebook', text: 'Acompanhe a página no Facebook' });
  }

  const tiktok = tiktokUrl(contact.tiktok);
  if (tiktok) {
    channels.push({ href: tiktok, external: true, icon: 'tiktok', title: 'TikTok', text: 'Veja os vídeos no TikTok' });
  }

  const address = fullAddress(location);
  if (address) {
    channels.push({
      href: mapsSearchUrl(location),
      external: true,
      icon: 'pin',
      title: 'Localização',
      text: address
    });
  }

  return channels;
}

function renderContact(content) {
  const { contactSection, contact, brand } = content;
  setText('contactEyebrowText', contactSection.eyebrow);
  setText('contactTitle', contactSection.title);
  setText('contactIntro', contactSection.intro);
  setText('contactFormTitle', contactSection.formTitle);
  setText('contactFormIntro', contactSection.formIntro);

  setHtml(
    'contactChannels',
    contactChannels(content)
      .map((channel) => {
        const external = channel.external ? ' target="_blank" rel="noopener"' : '';
        return `
          <a class="contact-channel ${channel.className || ''}" href="${escapeHtml(channel.href)}"${external}>
            <span class="contact-channel__icon">${icon(channel.icon, 'icon')}</span>
            <span>
              <strong>${escapeHtml(channel.title)}</strong>
              <span>${escapeHtml(channel.text)}</span>
            </span>
            ${icon('arrow-up-right', 'contact-channel__arrow')}
          </a>`;
      })
      .join('')
  );

  const wa = waLink(contact.whatsappMessage);
  const contactWa = $('#contactWa');
  if (contactWa) {
    contactWa.href = wa || '#contato';
    if (wa) {
      contactWa.target = '_blank';
      contactWa.rel = 'noopener';
    }
    contactWa.setAttribute('aria-label', `Agendar pelo WhatsApp com a ${brand.name}`);
    const label = $('#contactWaLabel');
    if (label) label.textContent = 'Agendar pelo WhatsApp';
  }
}

function setupContactForm() {
  const form = $('#contactForm');
  if (!form) return;

  const status = $('#formStatus');
  const submit = $('#contactSubmit');
  const submitLabel = $('#contactSubmitLabel');
  const startedAt = $('#contactStartedAt');
  if (startedAt) startedAt.value = new Date().toISOString();

  const success = document.createElement('div');
  success.className = 'form-success';
  success.id = 'formSuccess';
  success.hidden = true;
  form.insertAdjacentElement('afterend', success);

  const fields = {
    name: $('#contactName'),
    phone: $('#contactPhone'),
    message: $('#contactMessage'),
    consent: $('#contactConsent'),
    website: $('#contactWebsite')
  };

  function showStatus(type, html) {
    if (!status) return;
    status.hidden = false;
    status.className = `form-status ${type === 'ok' ? 'form-status--ok' : 'form-status--error'}`;
    status.innerHTML = html;
  }

  function clearStatus() {
    if (!status) return;
    status.hidden = true;
    status.innerHTML = '';
  }

  function markInvalid(field, invalid) {
    if (!field) return;
    if (invalid) {
      field.setAttribute('aria-invalid', 'true');
      if (field.closest('.consent')) field.closest('.consent').style.color = 'var(--danger)';
    } else {
      field.removeAttribute('aria-invalid');
      if (field.closest('.consent')) field.closest('.consent').style.color = '';
    }
  }

  for (const field of Object.values(fields)) {
    field?.addEventListener('input', () => {
      markInvalid(field, false);
      if (status && !status.hidden) clearStatus();
    });
  }

  function validate() {
    const name = fields.name.value.trim();
    const phoneDigits = fields.phone.value.replace(/\D/g, '');
    const message = fields.message.value.trim();

    let firstInvalid = null;
    const fail = (field, text) => {
      markInvalid(field, true);
      if (!firstInvalid) firstInvalid = { field, text };
    };

    if (name.length < 2) fail(fields.name, 'Informe seu nome para que possamos te chamar pelo nome.');
    if (phoneDigits.length < 10 || phoneDigits.length > 15) fail(fields.phone, 'Informe um WhatsApp válido com DDD, ex.: (99) 90000-0000.');
    if (message.length < 5) fail(fields.message, 'Escreva uma mensagem um pouco mais completa.');
    if (!fields.consent.checked) fail(fields.consent, 'Para enviar, é preciso autorizar o uso dos seus dados conforme a Política de Privacidade.');

    return { ok: !firstInvalid, firstInvalid, name, phone: fields.phone.value.trim(), message };
  }

  function openWhatsAppFallback(name, phone, message) {
    const text = `Olá! Meu nome é ${name || 'um cliente'}.${phone ? ` Meu WhatsApp: ${phone}.` : ''} ${message}`.trim();
    return waLink(text);
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearStatus();

    const result = validate();
    if (!result.ok) {
      showStatus('error', escapeHtml(result.firstInvalid.text));
      result.firstInvalid.field?.focus();
      return;
    }

    // Honeypot preenchido: finge sucesso, sem enviar nada.
    if (fields.website && fields.website.value.trim() !== '') {
      showSuccess();
      return;
    }

    // Sem Supabase configurado: abre o WhatsApp direto (fallback honesto).
    if (!isSupabaseConfigured()) {
      const link = openWhatsAppFallback(result.name, result.phone, result.message);
      showStatus(
        'ok',
        `O envio pelo site ainda não está ativado. Abrimos o WhatsApp com sua mensagem — se a janela não abrir, <a href="${escapeHtml(link)}" target="_blank" rel="noopener">toque aqui para continuar</a>.`
      );
      window.open(link, '_blank', 'noopener');
      return;
    }

    const originalLabel = submitLabel ? submitLabel.textContent : '';
    submit.disabled = true;
    if (submitLabel) submitLabel.textContent = 'Enviando...';

    const response = await sendContactMessage({
      name: result.name,
      phone: result.phone,
      message: result.message,
      honeypot: fields.website ? fields.website.value : ''
    });

    submit.disabled = false;
    if (submitLabel) submitLabel.textContent = originalLabel;

    if (response.ok) {
      showSuccess();
      return;
    }

    const waLinkFallback = openWhatsAppFallback(result.name, result.phone, result.message);
    const waAction = `<a href="${escapeHtml(waLinkFallback)}" target="_blank" rel="noopener">Chamar no WhatsApp</a>`;

    if (response.reason === 'rate_limit') {
      showStatus('error', `Você enviou várias mensagens em pouco tempo. Aguarde alguns minutos ou ${waAction}.`);
    } else if (response.reason === 'invalid') {
      showStatus('error', 'Confira os dados informados e tente novamente.');
    } else {
      showStatus('error', `Não foi possível enviar sua mensagem agora. Tente novamente em instantes ou ${waAction}.`);
    }
  });

  function showSuccess() {
    clearStatus();
    form.hidden = true;
    form.reset();
    if (startedAt) startedAt.value = new Date().toISOString();
    const wa = waLink(state.content.contact.whatsappMessage);
    success.innerHTML = `
      <div class="form-success__icon">${icon('check', 'icon')}</div>
      <h4>Mensagem enviada!</h4>
      <p>Obrigado por escrever. A mensagem chega direto para a barbearia, que vai responder pelo WhatsApp informado. Se preferir agilizar, chame agora no WhatsApp.</p>
      <div class="hero__actions" style="justify-content: center; margin-bottom: 0">
        ${wa ? `<a class="btn btn--primary" href="${escapeHtml(wa)}" target="_blank" rel="noopener">${icon('whatsapp', 'icon')} Chamar no WhatsApp</a>` : ''}
        <button class="btn btn--outline" type="button" data-form-again>Enviar outra mensagem</button>
      </div>`;
    success.hidden = false;
    success.querySelector('[data-form-again]')?.addEventListener('click', () => {
      success.hidden = true;
      form.hidden = false;
      fields.name?.focus();
    });
  }
}

/* -------------------------------------------------------------------------- */
/* Interações gerais                                                          */
/* -------------------------------------------------------------------------- */

function setupHeader() {
  const header = $('.site-header');
  const toggle = $('#navToggle');
  const nav = $('#siteNav');
  const body = document.body;

  const onScroll = () => {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 8);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  function setMenu(open) {
    body.classList.toggle('nav-open', open);
    body.classList.toggle('no-scroll', open);
    if (toggle) {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    }
  }

  toggle?.addEventListener('click', () => setMenu(!body.classList.contains('nav-open')));

  nav?.addEventListener('click', (event) => {
    if (event.target.closest('a')) setMenu(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && body.classList.contains('nav-open')) {
      setMenu(false);
      toggle?.focus();
    }
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 900 && body.classList.contains('nav-open')) setMenu(false);
  });

  // Link ativo conforme a seção visível.
  const links = $$('.site-nav__link');
  const map = new Map();
  for (const link of links) {
    const id = link.getAttribute('href')?.slice(1);
    const section = id ? document.getElementById(id) : null;
    if (section) map.set(section, link);
  }

  if ('IntersectionObserver' in window && map.size) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          for (const link of links) {
            link.classList.remove('is-active');
            link.removeAttribute('aria-current');
          }
          const link = map.get(entry.target);
          if (link) {
            link.classList.add('is-active');
            link.setAttribute('aria-current', 'true');
          }
        }
      },
      { rootMargin: '-42% 0px -52% 0px', threshold: 0 }
    );
    for (const section of map.keys()) observer.observe(section);
  }
}

function setupReveal() {
  const items = $$('.reveal');
  if (!('IntersectionObserver' in window)) {
    for (const item of items) item.classList.add('is-visible');
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.1, rootMargin: '0px 0px -36px 0px' }
  );
  for (const item of items) {
    const rect = item.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.92) item.classList.add('is-visible');
    else observer.observe(item);
  }
}

/* -------------------------------------------------------------------------- */
/* Bootstrap                                                                  */
/* -------------------------------------------------------------------------- */

function renderAll(content) {
  state.content = content;
  applySeo(content);
  renderAnnouncement(content);
  renderBrand(content);
  renderHeaderAndHero(content);
  renderFooter(content);
  renderServices(content);
  renderAbout(content);
  renderGallery(content);
  renderReviews(content);
  renderLocation(content);
  renderContact(content);
  setupReveal();
}

async function init() {
  setupHeader();
  setupLightbox();
  setupContactForm();

  document.addEventListener('click', handleMapTrigger);

  const loaded = await loadPublicContent();
  renderAll(loaded.content);

  document.documentElement.dataset.contentSource = loaded.source;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
