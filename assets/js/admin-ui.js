/**
 * Telas do painel administrativo (funções puras que devolvem HTML).
 * Toda a lógica de estado, autenticação e persistência fica em admin.js.
 */

import { icon, SERVICE_ICON_OPTIONS } from './icons.js';
import {
  escapeHtml,
  safeHttpUrl,
  whatsappLink,
  formatDateTimePtBr
} from './utils.js?v=20261222';

export const TAB_LABELS = {
  inicio: 'Início e marca',
  servicos: 'Serviços',
  sobre: 'Sobre',
  galeria: 'Galeria',
  avaliacoes: 'Avaliações',
  local: 'Local e horários',
  contato: 'Contato e redes',
  mensagens: 'Mensagens',
  backup: 'Backup e segurança'
};

export const ADMIN_TABS = Object.keys(TAB_LABELS);

const SOURCE_OPTIONS = [
  ['whatsapp', 'WhatsApp'],
  ['google', 'Google'],
  ['instagram', 'Instagram'],
  ['indicacao', 'Indicação'],
  ['outro', 'Outro']
];

const RATING_OPTIONS = [
  ['5', '5 estrelas — excelente'],
  ['4', '4 estrelas — muito bom'],
  ['3', '3 estrelas — bom'],
  ['2', '2 estrelas — regular'],
  ['1', '1 estrela — ruim']
];

const ICON_OPTIONS = SERVICE_ICON_OPTIONS.map((item) => [item.value, item.label]);

let fieldCounter = 0;
const nextId = () => `adm-field-${++fieldCounter}`;

/* -------------------------------------------------------------------------- */
/* Componentes de formulário                                                  */
/* -------------------------------------------------------------------------- */

const bindAttr = (path) => `data-bind="${path}"`;
const listAttr = (list, index, field = '') =>
  `data-list="${list}" data-index="${index}"${field ? ` data-field="${field}"` : ''}`;

function textField(label, bind, value, opts = {}) {
  const id = nextId();
  const {
    type = 'text',
    placeholder = '',
    hint = '',
    cls = '',
    inputmode = '',
    maxlength = '',
    extra = ''
  } = opts;
  return `<div class="field ${cls}">
    <label for="${id}">${escapeHtml(label)}</label>
    <input class="input" id="${id}" type="${type}" ${bind} value="${escapeHtml(value ?? '')}"
      ${placeholder ? `placeholder="${escapeHtml(placeholder)}"` : ''}
      ${inputmode ? `inputmode="${escapeHtml(inputmode)}"` : ''}
      ${maxlength ? `maxlength="${Number(maxlength)}"` : ''} ${extra} />
    ${hint ? `<small>${escapeHtml(hint)}</small>` : ''}
  </div>`;
}

function areaField(label, bind, value, opts = {}) {
  const id = nextId();
  const { placeholder = '', hint = '', cls = '', maxlength = '', rows = '' } = opts;
  return `<div class="field ${cls}">
    <label for="${id}">${escapeHtml(label)}</label>
    <textarea class="textarea" id="${id}" ${bind}
      ${placeholder ? `placeholder="${escapeHtml(placeholder)}"` : ''}
      ${maxlength ? `maxlength="${Number(maxlength)}"` : ''}
      ${rows ? `rows="${Number(rows)}"` : ''}>${escapeHtml(value ?? '')}</textarea>
    ${hint ? `<small>${escapeHtml(hint)}</small>` : ''}
  </div>`;
}

function selectField(label, bind, value, options, opts = {}) {
  const id = nextId();
  const { hint = '', cls = '', extra = '' } = opts;
  const optsHtml = options
    .map(([optValue, optLabel]) => {
      const selected = String(optValue) === String(value ?? '') ? ' selected' : '';
      return `<option value="${escapeHtml(optValue)}"${selected}>${escapeHtml(optLabel)}</option>`;
    })
    .join('');
  return `<div class="field ${cls}">
    <label for="${id}">${escapeHtml(label)}</label>
    <select class="select" id="${id}" ${bind} ${extra}>${optsHtml}</select>
    ${hint ? `<small>${escapeHtml(hint)}</small>` : ''}
  </div>`;
}

function checkField(labelHtml, bind, checked, opts = {}) {
  const { cls = '', extra = '', disabled = false } = opts;
  return `<label class="check ${cls}">
    <input type="checkbox" ${bind} ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''} ${extra} />
    <span>${labelHtml}</span>
  </label>`;
}

function moveButtons(list, index, length, noun = 'item') {
  return `<div class="repeat-item__actions">
    <button class="icon-btn" type="button" data-action="move-item" data-list="${list}" data-index="${index}" data-dir="-1"
      aria-label="Mover ${noun} para cima" title="Mover para cima" ${index === 0 ? 'disabled' : ''}>${icon('chevron-up')}</button>
    <button class="icon-btn" type="button" data-action="move-item" data-list="${list}" data-index="${index}" data-dir="1"
      aria-label="Mover ${noun} para baixo" title="Mover para baixo" ${index === length - 1 ? 'disabled' : ''}>${icon('chevron-down')}</button>
    <button class="icon-btn icon-btn--danger" type="button" data-action="remove-item" data-list="${list}" data-index="${index}"
      aria-label="Remover ${noun}" title="Remover">${icon('trash')}</button>
  </div>`;
}

/* -------------------------------------------------------------------------- */
/* Moldura das abas                                                           */
/* -------------------------------------------------------------------------- */

function tabHead(title, description, meta) {
  return `<div class="tab-head">
    <div>
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(description)}</p>
    </div>
    <span class="tab-head__meta" id="tabMeta">${escapeHtml(meta)}</span>
  </div>`;
}

function logoSrc(content) {
  const value = content.brand.logoUrl || '';
  return safeHttpUrl(value) || '../assets/img/logo-mark.svg';
}

/* -------------------------------------------------------------------------- */
/* Início e marca                                                             */
/* -------------------------------------------------------------------------- */

function renderInicio(c, ctx) {
  const logoUrl = c.brand.logoUrl || '';
  return `${tabHead('Início e marca', 'Identidade, textos de abertura, anúncio do topo e informações para o Google.', ctx.tabMeta)}

  <section class="admin-card">
    <div class="admin-card__head">
      <div>
        <h2>Identidade da marca</h2>
        <p>Nome, assinatura e logo exibidos no cabeçalho, no rodapé e no painel.</p>
      </div>
    </div>
    <div class="form-grid">
      <div class="span-2 logo-upload">
        <img class="logo-upload__preview" id="logoPreview" src="${escapeHtml(logoSrc(c))}" alt="Prévia do logo atual" width="76" height="76" />
        <div class="logo-upload__info">
          <strong>Logo do site</strong>
          <span>PNG, JPG, WebP ou AVIF. A imagem é convertida para WebP e redimensionada para até 640 px. Sem logo, usamos a marca provisória da barbearia.</span>
          <div class="admin-toolbar" style="margin-top: 0">
            <button class="btn btn--outline btn--sm" type="button" data-action="pick-logo">${icon('upload')} Enviar logo</button>
            ${logoUrl ? `<button class="btn btn--ghost btn--sm" type="button" data-action="remove-logo">${icon('trash')} Remover logo</button>` : ''}
            <span class="pill pill--gold" id="logoUploading" hidden>Enviando...</span>
          </div>
          <input class="visually-hidden" id="logoFile" type="file" accept="image/png,image/jpeg,image/webp,image/avif" tabindex="-1" aria-hidden="true" />
        </div>
      </div>
      ${textField('Nome da barbearia', bindAttr('brand.name'), c.brand.name, { maxlength: 80, placeholder: 'Maurício Barber' })}
      ${textField('Assinatura curta', bindAttr('brand.tagline'), c.brand.tagline, { maxlength: 100, placeholder: 'Barbearia · Cidade — UF' })}
    </div>
  </section>

  <section class="admin-card">
    <div class="admin-card__head">
      <div>
        <h2>Google e redes sociais</h2>
        <p>Como o site aparece na busca e ao ser compartilhado no WhatsApp. Títulos muito longos são cortados pelo Google.</p>
      </div>
    </div>
    <div class="form-grid">
      ${textField('Título da página (SEO)', bindAttr('seo.title'), c.seo.title, {
        cls: 'span-2',
        maxlength: 70,
        hint: 'Ideal: até 60 caracteres, com o nome da barbearia e a cidade.'
      })}
      ${areaField('Descrição para busca e redes (SEO)', bindAttr('seo.description'), c.seo.description, {
        cls: 'span-2',
        maxlength: 180,
        hint: 'Ideal: até 155 caracteres. Aparece abaixo do título no Google e em compartilhamentos.'
      })}
    </div>
  </section>

  <section class="admin-card">
    <div class="admin-card__head">
      <div>
        <h2>Anúncio no topo</h2>
        <p>Faixa colorida que aparece acima do cabeçalho. Use para avisos, horários especiais ou promoções reais.</p>
      </div>
      <span class="admin-card__badge ${c.announcement.active ? 'admin-card__badge--green' : ''}">${c.announcement.active ? 'Ativo' : 'Desativado'}</span>
    </div>
    <div class="form-grid">
      <div class="span-2">
        ${checkField('<strong>Mostrar anúncio no topo do site</strong>', bindAttr('announcement.active'), c.announcement.active === true, { cls: 'check--boxed' })}
      </div>
      ${textField('Texto do anúncio', bindAttr('announcement.text'), c.announcement.text, { cls: 'span-2', maxlength: 140, placeholder: 'Ex.: Horário especial nesta sexta' })}
      ${textField('Texto do botão', bindAttr('announcement.linkLabel'), c.announcement.linkLabel, { maxlength: 40, placeholder: 'Chamar no WhatsApp' })}
      ${textField('Link do botão (opcional)', bindAttr('announcement.linkUrl'), c.announcement.linkUrl, {
        maxlength: 300,
        placeholder: 'https://... ou #contato',
        hint: 'Aceita link completo (https://...), âncora da página (#contato) ou caminho (/servicos). Em branco, abre o WhatsApp.'
      })}
    </div>
  </section>

  <section class="admin-card">
    <div class="admin-card__head">
      <div>
        <h2>Seção de abertura (hero)</h2>
        <p>Primeiro bloco que o visitante vê. O título é dividido em três partes; a do meio recebe destaque colorido.</p>
      </div>
    </div>
    <div class="form-grid">
      ${textField('Sobretítulo', bindAttr('hero.eyebrow'), c.hero.eyebrow, { cls: 'span-2', maxlength: 90, placeholder: 'Barbearia em ...' })}
      ${textField('Título — parte 1', bindAttr('hero.titleBefore'), c.hero.titleBefore, { maxlength: 40 })}
      ${textField('Título — destaque colorido', bindAttr('hero.titleHighlight'), c.hero.titleHighlight, { maxlength: 40 })}
      ${textField('Título — parte final', bindAttr('hero.titleAfter'), c.hero.titleAfter, { cls: 'span-2', maxlength: 60 })}
      ${areaField('Texto de apoio', bindAttr('hero.subtitle'), c.hero.subtitle, { cls: 'span-2', maxlength: 360, hint: 'Evite promessas ou números que não sejam verdadeiros.' })}
      ${textField('Botão principal (WhatsApp)', bindAttr('hero.primaryCta'), c.hero.primaryCta, { maxlength: 40, placeholder: 'Agendar pelo WhatsApp' })}
      ${textField('Botão secundário', bindAttr('hero.secondaryCta'), c.hero.secondaryCta, { maxlength: 40, placeholder: 'Ver serviços' })}
      ${textField('Observação abaixo dos botões', bindAttr('hero.note'), c.hero.note, { cls: 'span-2', maxlength: 140 })}
    </div>
  </section>`;
}

/* -------------------------------------------------------------------------- */
/* Serviços                                                                   */
/* -------------------------------------------------------------------------- */

function renderServicoItem(item, index, length) {
  const list = 'services.items';
  return `<article class="repeat-item" data-item-type="service">
    <div class="repeat-item__head">
      <span class="repeat-item__num">${index + 1}</span>
      <span class="repeat-item__title">${escapeHtml(item.name || 'Novo serviço')}</span>
      ${item.featured ? '<span class="pill pill--gold">Destaque</span>' : ''}
      ${item.visible === false ? '<span class="pill">Oculto</span>' : ''}
      ${moveButtons(list, index, length, 'serviço')}
    </div>
    <div class="form-grid">
      ${textField('Nome do serviço', listAttr(list, index, 'name'), item.name, { maxlength: 60, placeholder: 'Ex.: Corte de cabelo' })}
      ${textField('Duração aproximada', listAttr(list, index, 'duration'), item.duration, { maxlength: 20, placeholder: 'Ex.: 40 min' })}
      ${areaField('Descrição', listAttr(list, index, 'description'), item.description, {
        cls: 'span-2',
        maxlength: 240,
        hint: 'Explique o que está incluído. Não prometa resultados que não são garantidos.'
      })}
      ${selectField('Ícone', listAttr(list, index, 'icon'), item.icon, ICON_OPTIONS)}
      ${textField('Preço (R$)', listAttr(list, index, 'price'), item.price ?? '', {
        inputmode: 'decimal',
        placeholder: 'Ex.: 35,00',
        hint: 'Opcional. Em branco, o site mostra "Consulte no WhatsApp".',
        extra: 'data-value-type="price"'
      })}
      <div class="span-2" style="display: flex; flex-wrap: wrap; align-items: center; gap: 0.7rem 1.4rem">
        ${checkField('Serviço em destaque', listAttr(list, index, 'featured'), item.featured === true)}
        ${checkField('Mostrar no site', listAttr(list, index, 'visible'), item.visible !== false)}
        ${checkField('Exibir preço como "A partir de"', listAttr(list, index, 'priceFrom'), item.priceFrom === true)}
      </div>
    </div>
  </article>`;
}

function renderServicos(c, ctx) {
  const items = c.services.items || [];
  const list = 'services.items';
  return `${tabHead('Serviços', 'Organize os serviços oferecidos, destaque os principais e escolha se os preços aparecem no site.', ctx.tabMeta)}

  <section class="admin-card">
    <div class="admin-card__head">
      <div>
        <h2>Apresentação da seção</h2>
        <p>Textos que aparecem acima dos cartões de serviço.</p>
      </div>
    </div>
    <div class="form-grid">
      ${textField('Sobretítulo', bindAttr('services.eyebrow'), c.services.eyebrow, { maxlength: 60 })}
      ${textField('Título da seção', bindAttr('services.title'), c.services.title, { maxlength: 90 })}
      ${areaField('Texto de introdução', bindAttr('services.intro'), c.services.intro, { cls: 'span-2', maxlength: 300 })}
      <div class="span-2">
        ${checkField(
          '<strong>Mostrar preços no site</strong> — só ative depois de cadastrar os valores reais cobrados pela barbearia. Sem preço cadastrado, o cartão continua mostrando "Consulte no WhatsApp".',
          bindAttr('services.showPrices'),
          c.services.showPrices === true,
          { cls: 'check--boxed check--warning' }
        )}
      </div>
    </div>
  </section>

  <section class="admin-card">
    <div class="admin-card__head">
      <div>
        <h2>Serviços cadastrados</h2>
        <p>Use as setas para mudar a ordem em que aparecem no site. Serviços ocultos continuam salvos, mas não são exibidos.</p>
      </div>
      <span class="admin-card__badge ${c.services.showPrices ? 'admin-card__badge--green' : 'admin-card__badge--gold'}">${c.services.showPrices ? 'Preços visíveis' : 'Preços ocultos'}</span>
    </div>
    <div class="repeat-list">
      ${items.length ? items.map((item, i) => renderServicoItem(item, i, items.length)).join('') : '<div class="repeat-empty">Nenhum serviço cadastrado. Adicione o primeiro abaixo.</div>'}
    </div>
    <div class="admin-toolbar">
      <button class="btn btn--forest btn--sm" type="button" data-action="add-service">${icon('plus')} Adicionar serviço</button>
    </div>
  </section>`;
}

/* -------------------------------------------------------------------------- */
/* Sobre                                                                      */
/* -------------------------------------------------------------------------- */

function renderSobre(c, ctx) {
  const paragraphs = c.about.paragraphs || [];
  const highlights = c.about.highlights || [];
  return `${tabHead('Sobre a barbearia', 'Conte a história da Maurício Barber com honestidade e destaque o que o atendimento tem de melhor.', ctx.tabMeta)}

  <section class="admin-card">
    <div class="admin-card__head">
      <div>
        <h2>Textos da seção</h2>
        <p>Evite anos de experiência, números ou prêmios que não sejam comprováveis.</p>
      </div>
    </div>
    <div class="form-grid">
      ${textField('Sobretítulo', bindAttr('about.eyebrow'), c.about.eyebrow, { maxlength: 60 })}
      ${textField('Título', bindAttr('about.title'), c.about.title, { maxlength: 90 })}
      ${textField('Frase de destaque (opcional)', bindAttr('about.quote'), c.about.quote, { cls: 'span-2', maxlength: 140 })}
    </div>
  </section>

  <section class="admin-card">
    <div class="admin-card__head">
      <div>
        <h2>Parágrafos</h2>
        <p>Textos corridos que apresentam a barbearia. Cada item vira um parágrafo.</p>
      </div>
      <span class="admin-card__badge">${paragraphs.length} ${paragraphs.length === 1 ? 'parágrafo' : 'parágrafos'}</span>
    </div>
    <div class="repeat-list">
      ${
        paragraphs.length
          ? paragraphs
              .map(
                (paragraph, i) => `<article class="repeat-item">
        <div class="repeat-item__head">
          <span class="repeat-item__num">${i + 1}</span>
          <span class="repeat-item__title">Parágrafo ${i + 1}</span>
          ${moveButtons('about.paragraphs', i, paragraphs.length, 'parágrafo')}
        </div>
        ${areaField('Texto do parágrafo', listAttr('about.paragraphs', i), paragraph, { maxlength: 700 })}
      </article>`
              )
              .join('')
          : '<div class="repeat-empty">Nenhum parágrafo cadastrado. A seção Sobre aparece sem texto corrido até você adicionar um.</div>'
      }
    </div>
    <div class="admin-toolbar">
      <button class="btn btn--forest btn--sm" type="button" data-action="add-paragraph">${icon('plus')} Adicionar parágrafo</button>
    </div>
  </section>

  <section class="admin-card">
    <div class="admin-card__head">
      <div>
        <h2>Destaques</h2>
        <p>Pequenos cartões com ícone, título e uma frase. Ajudam a explicar o que torna o atendimento diferente.</p>
      </div>
      <span class="admin-card__badge">${highlights.length} ${highlights.length === 1 ? 'destaque' : 'destaques'}</span>
    </div>
    <div class="repeat-list">
      ${
        highlights.length
          ? highlights
              .map(
                (item, i) => `<article class="repeat-item">
        <div class="repeat-item__head">
          <span class="repeat-item__num">${i + 1}</span>
          <span class="repeat-item__title">${escapeHtml(item.title || 'Novo destaque')}</span>
          ${moveButtons('about.highlights', i, highlights.length, 'destaque')}
        </div>
        <div class="form-grid">
          ${textField('Título', listAttr('about.highlights', i, 'title'), item.title, { maxlength: 60 })}
          ${selectField('Ícone', listAttr('about.highlights', i, 'icon'), item.icon, ICON_OPTIONS)}
          ${areaField('Frase de apoio', listAttr('about.highlights', i, 'text'), item.text, { cls: 'span-2', maxlength: 180 })}
        </div>
      </article>`
              )
              .join('')
          : '<div class="repeat-empty">Nenhum destaque cadastrado.</div>'
      }
    </div>
    <div class="admin-toolbar">
      <button class="btn btn--forest btn--sm" type="button" data-action="add-highlight">${icon('plus')} Adicionar destaque</button>
    </div>
  </section>`;
}

/* -------------------------------------------------------------------------- */
/* Galeria                                                                    */
/* -------------------------------------------------------------------------- */

function renderGaleria(c, ctx) {
  const items = c.gallery.items || [];
  return `${tabHead('Galeria de fotos', 'Mostre fotos reais do ambiente e dos trabalhos. Nada de imagens de banco de imagens se passando pela barbearia.', ctx.tabMeta)}

  <section class="admin-card">
    <div class="admin-card__head">
      <div>
        <h2>Textos da galeria</h2>
        <p>Também valem quando ainda não há fotos publicadas: o site mostra uma mensagem explicando que a galeria está em preparação.</p>
      </div>
    </div>
    <div class="form-grid">
      ${textField('Sobretítulo', bindAttr('gallery.eyebrow'), c.gallery.eyebrow, { maxlength: 60 })}
      ${textField('Título', bindAttr('gallery.title'), c.gallery.title, { maxlength: 90 })}
      ${areaField('Introdução', bindAttr('gallery.intro'), c.gallery.intro, { cls: 'span-2', maxlength: 260 })}
      ${textField('Título quando não há fotos', bindAttr('gallery.emptyTitle'), c.gallery.emptyTitle, { maxlength: 80 })}
      ${areaField('Mensagem quando não há fotos', bindAttr('gallery.emptyText'), c.gallery.emptyText, { cls: 'span-2', maxlength: 320 })}
    </div>
  </section>

  <section class="admin-card">
    <div class="admin-card__head">
      <div>
        <h2>Fotos (${items.length})</h2>
        <p>As imagens são comprimidas no seu aparelho e enviadas em WebP com até 1600 px no maior lado. Envie somente fotos autorizadas e reais.</p>
      </div>
      <span class="admin-card__badge ${items.length ? 'admin-card__badge--green' : 'admin-card__badge--gold'}">${items.length ? 'Galeria publicada' : 'Sem fotos'}</span>
    </div>

    <button class="upload-drop" type="button" data-action="pick-gallery">
      ${icon('upload')}
      <span>Arraste fotos aqui ou clique para escolher (pode selecionar várias)</span>
    </button>
    <input class="visually-hidden" id="galleryFiles" type="file" accept="image/png,image/jpeg,image/webp,image/avif" multiple tabindex="-1" aria-hidden="true" />
    <p class="upload-progress" id="galleryUploadProgress" role="status" hidden></p>

    <div class="admin-subtitle">Fotos cadastradas</div>
    ${
      items.length
        ? `<div class="media-grid">${items
            .map((item, i) => {
              const src = safeHttpUrl(item.url) || '';
              return `<article class="media-card">
          <div class="media-card__preview">
            ${src ? `<img src="${escapeHtml(src)}" alt="" loading="lazy" />` : '<span class="pill">Sem imagem</span>'}
            <div class="media-card__actions">
              <button class="icon-btn" type="button" data-action="move-item" data-list="gallery.items" data-index="${i}" data-dir="-1" aria-label="Mover foto para trás" title="Mover para trás" ${i === 0 ? 'disabled' : ''}>${icon('chevron-left')}</button>
              <button class="icon-btn" type="button" data-action="move-item" data-list="gallery.items" data-index="${i}" data-dir="1" aria-label="Mover foto para frente" title="Mover para frente" ${i === items.length - 1 ? 'disabled' : ''}>${icon('chevron-right')}</button>
              <button class="icon-btn icon-btn--danger" type="button" data-action="remove-item" data-list="gallery.items" data-index="${i}" aria-label="Remover foto" title="Remover foto">${icon('trash')}</button>
            </div>
          </div>
          <div class="media-card__fields">
            ${textField('Legenda (opcional)', listAttr('gallery.items', i, 'caption'), item.caption, { maxlength: 90, placeholder: 'Ex.: Corte + barba' })}
            ${textField('Descrição para acessibilidade', listAttr('gallery.items', i, 'alt'), item.alt, {
              maxlength: 160,
              placeholder: 'Ex.: Cliente sorrindo após corte degradê',
              hint: 'Obrigatória. Descreva o que aparece na foto para quem usa leitor de tela.'
            })}
          </div>
        </article>`;
            })
            .join('')}</div>`
        : '<div class="repeat-empty">Nenhuma foto cadastrada ainda. Envie a primeira foto real da barbearia pelo botão acima.</div>'
    }
  </section>`;
}

/* -------------------------------------------------------------------------- */
/* Avaliações                                                                 */
/* -------------------------------------------------------------------------- */

function reviewPills(review) {
  const real = review.realConfirmed === true;
  const published = real && review.visible !== false;
  return `${real ? '<span class="pill pill--green">Real confirmada</span>' : '<span class="pill pill--red">Sem confirmação</span>'}
    ${published ? '<span class="pill pill--gold">Publicada</span>' : '<span class="pill">Não publicada</span>'}`;
}

function renderAvaliacaoItem(review, index, length) {
  const list = 'reviews.items';
  const real = review.realConfirmed === true;
  return `<article class="repeat-item" data-item-type="review">
    <div class="repeat-item__head">
      <span class="repeat-item__num">${index + 1}</span>
      <span class="repeat-item__title">${escapeHtml(review.author || 'Nova avaliação')}</span>
      <span class="js-review-status" data-review-status="${index}">${reviewPills(review)}</span>
      ${moveButtons(list, index, length, 'avaliação')}
    </div>

    <div class="review-fields">
      ${textField('Nome do cliente', listAttr(list, index, 'author'), review.author, { cls: 'review-author', maxlength: 80, placeholder: 'Como o cliente quer ser identificado' })}
      ${selectField('Nota', listAttr(list, index, 'rating'), String(review.rating ?? 5), RATING_OPTIONS, { cls: 'review-rating', extra: 'data-value-type="number"' })}
      ${textField('Mês e ano', listAttr(list, index, 'date'), review.date, { cls: 'review-date', type: 'month' })}
      ${selectField('Origem', listAttr(list, index, 'source'), review.source || 'whatsapp', SOURCE_OPTIONS, { cls: 'review-source' })}
    </div>

    <div class="review-body-grid">
      ${textField('Serviço realizado (opcional)', listAttr(list, index, 'service'), review.service, { maxlength: 60, placeholder: 'Ex.: Corte + barba' })}
      ${textField('Link da avaliação original (opcional)', listAttr(list, index, 'sourceUrl'), review.sourceUrl, { type: 'url', maxlength: 400, placeholder: 'https://...', inputmode: 'url' })}
      ${areaField('Texto da avaliação', listAttr(list, index, 'text'), review.text, {
        maxlength: 1200,
        placeholder: 'Copie aqui o que o cliente escreveu, sem inventar nem aumentar.',
        hint: 'Não altere o sentido do depoimento. Pequenos ajustes de ortografia são aceitáveis.'
      })}
    </div>

    <div class="review-guards">
      ${checkField(
        '<strong>Confirmo que esta avaliação é real</strong> — foi escrita por um cliente de verdade e o texto acima é fiel ao que ele disse.',
        listAttr(list, index, 'realConfirmed'),
        real,
        { cls: 'check--boxed check--warning', extra: `data-review-real="${index}"` }
      )}
      ${checkField(
        '<strong>Publicar no site</strong> — aparece na seção de avaliações e nos dados estruturados do Google. Só é liberado após a confirmação acima.',
        listAttr(list, index, 'visible'),
        real && review.visible !== false,
        { cls: 'check--boxed', extra: `data-review-visible="${index}"`, disabled: !real }
      )}
    </div>
  </article>`;
}

function renderAvaliacoes(c, ctx) {
  const items = c.reviews.items || [];
  return `${tabHead('Avaliações reais', 'Depoimentos de clientes reais, adicionados manualmente pela barbearia. Nenhuma avaliação é inventada ou gerada automaticamente.', ctx.tabMeta)}

  <div class="banner banner--info">
    ${icon('shield')}
    <div>
      <strong>Compromisso com a verdade:</strong> uma avaliação só aparece no site depois que você marcar a confirmação de que ela é real. Sem avaliações publicadas, o site mostra uma mensagem honesta e um convite para o cliente avaliar — nunca notas ou depoimentos fictícios.
    </div>
  </div>

  <section class="admin-card">
    <div class="admin-card__head">
      <div>
        <h2>Textos e links</h2>
        <p>Mensagem exibida enquanto não há avaliações publicadas. Os links do Google são opcionais e só aparecem se forem preenchidos.</p>
      </div>
    </div>
    <div class="form-grid">
      ${textField('Sobretítulo', bindAttr('reviews.eyebrow'), c.reviews.eyebrow, { maxlength: 60 })}
      ${textField('Título', bindAttr('reviews.title'), c.reviews.title, { maxlength: 90 })}
      ${areaField('Introdução', bindAttr('reviews.intro'), c.reviews.intro, { cls: 'span-2', maxlength: 260 })}
      ${textField('Título quando não há avaliações', bindAttr('reviews.emptyTitle'), c.reviews.emptyTitle, { maxlength: 90 })}
      ${areaField('Mensagem quando não há avaliações', bindAttr('reviews.emptyText'), c.reviews.emptyText, { cls: 'span-2', maxlength: 340 })}
      ${areaField('Convite para avaliar no WhatsApp', bindAttr('reviews.whatsappInviteText'), c.reviews.whatsappInviteText, {
        cls: 'span-2',
        maxlength: 300,
        hint: 'Mensagem que já vem escrita quando o cliente toca no botão de avaliar pelo WhatsApp.'
      })}
      ${textField('Link para avaliar no Google (opcional)', bindAttr('reviews.googleReviewUrl'), c.reviews.googleReviewUrl, {
        type: 'url',
        inputmode: 'url',
        cls: 'span-2',
        maxlength: 400,
        placeholder: 'https://g.page/r/.../review',
        hint: 'Cole o link real de avaliação do perfil da barbearia no Google. Em branco, o botão não aparece.'
      })}
      ${textField('Link do perfil no Google (opcional)', bindAttr('reviews.googleProfileUrl'), c.reviews.googleProfileUrl, {
        type: 'url',
        inputmode: 'url',
        cls: 'span-2',
        maxlength: 400,
        placeholder: 'https://maps.app.goo.gl/...',
        hint: 'Aparece como "Ver perfil no Google" na área de avaliações, quando preenchido.'
      })}
    </div>
  </section>

  <section class="admin-card">
    <div class="admin-card__head">
      <div>
        <h2>Avaliações cadastradas (${items.length})</h2>
        <p>Adicione somente depoimentos que o cliente realmente enviou (print, mensagem ou texto copiado). Você pode deixar uma avaliação salva sem publicar.</p>
      </div>
      <span class="admin-card__badge ${items.some((r) => r.realConfirmed === true && r.visible !== false) ? 'admin-card__badge--green' : 'admin-card__badge--gold'}">${
        items.filter((r) => r.realConfirmed === true && r.visible !== false).length
      } publicada(s)</span>
    </div>
    <div class="repeat-list">
      ${items.length ? items.map((item, i) => renderAvaliacaoItem(item, i, items.length)).join('') : '<div class="repeat-empty">Nenhuma avaliação cadastrada. O site está mostrando a mensagem honesta de "ainda não há avaliações".</div>'}
    </div>
    <div class="admin-toolbar">
      <button class="btn btn--forest btn--sm" type="button" data-action="add-review">${icon('plus')} Adicionar avaliação real</button>
    </div>
  </section>`;
}

/* -------------------------------------------------------------------------- */
/* Local e horários                                                           */
/* -------------------------------------------------------------------------- */

function renderLocal(c, ctx) {
  const loc = c.location;
  const hours = loc.hours || [];
  return `${tabHead('Local e horários', 'Endereço, horários de atendimento e observações. O mapa só carrega depois que o visitante clica, para proteger a privacidade.', ctx.tabMeta)}

  <section class="admin-card">
    <div class="admin-card__head">
      <div>
        <h2>Endereço</h2>
        <p>Enquanto a rua não for preenchida, o site mostra apenas cidade e estado, e o botão do mapa abre a busca da cidade no Google Maps. O número é opcional — deixe em branco se a ficha não informar.</p>
      </div>
      <span class="admin-card__badge ${loc.addressLine ? 'admin-card__badge--green' : 'admin-card__badge--gold'}">${loc.addressLine ? 'Endereço com rua' : 'Somente cidade'}</span>
    </div>
    <div class="form-grid form-grid--3">
      ${textField('Rua (e número, se houver)', bindAttr('location.addressLine'), loc.addressLine, {
        cls: 'span-2',
        maxlength: 140,
        placeholder: 'Ex.: Rua Principal, 123',
        hint: 'Ao preencher, o site passa a oferecer o mapa incorporado da barbearia.'
      })}
      ${textField('CEP (opcional)', bindAttr('location.postalCode'), loc.postalCode, { maxlength: 12, inputmode: 'numeric', placeholder: '00000-000' })}
      ${textField('Bairro', bindAttr('location.neighborhood'), loc.neighborhood, { maxlength: 80 })}
      ${textField('Complemento', bindAttr('location.complement'), loc.complement, { maxlength: 80, placeholder: 'Ex.: ao lado da praça' })}
      ${textField('Cidade', bindAttr('location.city'), loc.city, { maxlength: 80, placeholder: 'São Luís Gonzaga do Maranhão' })}
      ${textField('Estado (UF)', bindAttr('location.state'), loc.state, { maxlength: 2, placeholder: 'MA' })}
      ${textField('Ponto de referência', bindAttr('location.reference'), loc.reference, { cls: 'span-2', maxlength: 140, placeholder: 'Ex.: em frente à farmácia' })}
    </div>
  </section>

  <section class="admin-card">
    <div class="admin-card__head">
      <div>
        <h2>Horários de atendimento</h2>
        <p>Marque "Fechado" nos dias sem atendimento. Os horários abertos aparecem no site, no rodapé e nos dados para o Google.</p>
      </div>
    </div>
    <div class="form-grid">
      ${textField('Sobretítulo', bindAttr('location.eyebrow'), loc.eyebrow, { maxlength: 60 })}
      ${textField('Título', bindAttr('location.title'), loc.title, { maxlength: 90 })}
      ${areaField('Introdução', bindAttr('location.intro'), loc.intro, { cls: 'span-2', maxlength: 300 })}
      ${textField('Observação sobre horários', bindAttr('location.hoursNote'), loc.hoursNote, {
        cls: 'span-2',
        maxlength: 140,
        placeholder: 'Ex.: Domingo e feriados: fechado.'
      })}
    </div>
    <div class="admin-subtitle">Semana</div>
    <div class="hours-editor">
      ${hours
        .map(
          (day, i) => `<div class="hours-row-edit">
        <span class="hours-row-edit__label">${escapeHtml(day.label || day.key || `Dia ${i + 1}`)}</span>
        <input class="input" type="time" aria-label="Abertura — ${escapeHtml(day.label || '')}" ${listAttr('location.hours', i, 'open')} value="${escapeHtml(day.open || '')}" ${day.closed ? 'disabled' : ''} />
        <input class="input" type="time" aria-label="Fechamento — ${escapeHtml(day.label || '')}" ${listAttr('location.hours', i, 'close')} value="${escapeHtml(day.close || '')}" ${day.closed ? 'disabled' : ''} />
        <label class="check">
          <input type="checkbox" ${listAttr('location.hours', i, 'closed')} data-hours-closed="${i}" ${day.closed ? 'checked' : ''} />
          <span>Fechado</span>
        </label>
      </div>`
        )
        .join('')}
    </div>
  </section>`;
}

/* -------------------------------------------------------------------------- */
/* Contato e redes                                                            */
/* -------------------------------------------------------------------------- */

function renderContato(c, ctx) {
  return `${tabHead('Contato e redes', 'WhatsApp, redes sociais, link de agendamento e textos da seção de contato. Canais em branco ficam ocultos no site.', ctx.tabMeta)}

  <section class="admin-card">
    <div class="admin-card__head">
      <div>
        <h2>Textos da seção de contato</h2>
        <p>Aparecem no bloco "Fale com a gente", perto do formulário.</p>
      </div>
    </div>
    <div class="form-grid">
      ${textField('Sobretítulo', bindAttr('contactSection.eyebrow'), c.contactSection.eyebrow, { maxlength: 60 })}
      ${textField('Título', bindAttr('contactSection.title'), c.contactSection.title, { maxlength: 90 })}
      ${areaField('Introdução', bindAttr('contactSection.intro'), c.contactSection.intro, { cls: 'span-2', maxlength: 300 })}
      ${textField('Título do formulário', bindAttr('contactSection.formTitle'), c.contactSection.formTitle, { maxlength: 80 })}
      ${areaField('Texto acima do formulário', bindAttr('contactSection.formIntro'), c.contactSection.formIntro, { maxlength: 220 })}
    </div>
  </section>

  <section class="admin-card">
    <div class="admin-card__head">
      <div>
        <h2>WhatsApp e outros canais</h2>
        <p>O número do WhatsApp é obrigatório e alimenta todos os botões do site.</p>
      </div>
    </div>
    <div class="form-grid">
      ${textField('Número do WhatsApp', bindAttr('contact.whatsapp'), c.contact.whatsapp, {
        maxlength: 25,
        inputmode: 'tel',
        placeholder: '5599982730276',
        hint: 'Com DDI e DDD, somente números. Ex.: 5599982730276. Se digitar 10 ou 11 dígitos, completamos com 55.'
      })}
      ${textField('Como o WhatsApp aparece no site', bindAttr('contact.whatsappDisplay'), c.contact.whatsappDisplay, {
        maxlength: 30,
        placeholder: '(99) 98273-0276',
        hint: 'Formato bonito para exibir na seção de contato.'
      })}
      ${areaField('Mensagem inicial do WhatsApp', bindAttr('contact.whatsappMessage'), c.contact.whatsappMessage, {
        cls: 'span-2',
        maxlength: 300,
        hint: 'Texto que já vem preenchido quando o visitante toca em um botão de WhatsApp.'
      })}
      ${textField('Telefone fixo (opcional)', bindAttr('contact.phone'), c.contact.phone, { maxlength: 30, inputmode: 'tel', placeholder: '(99) 3000-0000' })}
      ${textField('E-mail (opcional)', bindAttr('contact.email'), c.contact.email, { type: 'email', maxlength: 120, inputmode: 'email', placeholder: 'contato@seudominio.com' })}
      ${textField('Link de agendamento (opcional)', bindAttr('contact.bookingUrl'), c.contact.bookingUrl, {
        type: 'url',
        inputmode: 'url',
        cls: 'span-2',
        maxlength: 400,
        placeholder: 'https://...',
        hint: 'Se preenchido, aparece como opção de agendamento no site. Em branco, os botões usam o WhatsApp.'
      })}
    </div>

    <div class="admin-subtitle">Redes sociais (opcional)</div>
    <div class="form-grid form-grid--3">
      ${textField('Instagram', bindAttr('contact.instagram'), c.contact.instagram, { maxlength: 200, placeholder: '@mauriciobarber', hint: 'Aceita @usuario ou link completo.' })}
      ${textField('Facebook', bindAttr('contact.facebook'), c.contact.facebook, { maxlength: 200, placeholder: '@mauriciobarber', hint: 'Aceita @usuario, nome da página ou link.' })}
      ${textField('TikTok', bindAttr('contact.tiktok'), c.contact.tiktok, { maxlength: 200, placeholder: '@mauriciobarber', hint: 'Aceita @usuario ou link completo.' })}
    </div>
  </section>

  <section class="admin-card">
    <div class="admin-card__head">
      <div>
        <h2>Rodapé</h2>
        <p>Frase curta e observação exibidas no fim de todas as páginas.</p>
      </div>
    </div>
    <div class="form-grid">
      ${areaField('Texto do rodapé', bindAttr('footer.text'), c.footer.text, { cls: 'span-2', maxlength: 220 })}
      ${textField('Observação do rodapé', bindAttr('footer.note'), c.footer.note, { cls: 'span-2', maxlength: 160 })}
    </div>
  </section>`;
}

/* -------------------------------------------------------------------------- */
/* Mensagens                                                                  */
/* -------------------------------------------------------------------------- */

const STATUS_LABELS = { new: 'Nova', read: 'Lida', archived: 'Arquivada' };
const STATUS_PILLS = { new: 'pill--red', read: 'pill--green', archived: '' };

function messageStatusPill(status) {
  return `<span class="pill ${STATUS_PILLS[status] || ''}">${escapeHtml(STATUS_LABELS[status] || status)}</span>`;
}

function renderMensagemCard(m, brandName) {
  const id = escapeHtml(m.id);
  const status = m.status || 'new';
  const firstName = String(m.name || '').trim().split(/\s+/)[0] || '';
  const reply = `Olá, ${firstName}! Aqui é da ${brandName}. Recebemos sua mensagem pelo site.`;
  const waHref = whatsappLink(m.phone_digits || m.phone, reply);
  const statusActions = [];
  if (status === 'new') {
    statusActions.push(`<button class="btn btn--outline btn--sm" type="button" data-action="message-status" data-id="${id}" data-status="read">${icon('check')} Marcar como lida</button>`);
  } else if (status === 'read') {
    statusActions.push(`<button class="btn btn--ghost btn--sm" type="button" data-action="message-status" data-id="${id}" data-status="new">${icon('refresh')} Marcar como não lida</button>`);
  } else if (status === 'archived') {
    statusActions.push(`<button class="btn btn--ghost btn--sm" type="button" data-action="message-status" data-id="${id}" data-status="read">${icon('refresh')} Restaurar</button>`);
  }
  if (status !== 'archived') {
    statusActions.push(`<button class="btn btn--ghost btn--sm" type="button" data-action="message-status" data-id="${id}" data-status="archived">${icon('archive')} Arquivar</button>`);
  }
  return `<article class="message-card ${status === 'new' ? 'message-card--new' : ''}">
    <div class="message-card__head">
      <span class="message-card__name">${escapeHtml(m.name)}</span>
      ${messageStatusPill(status)}
      <span class="pill">${icon('phone')} ${escapeHtml(m.phone || m.phone_digits || '')}</span>
      <span class="message-card__date">${escapeHtml(formatDateTimePtBr(m.created_at))}</span>
    </div>
    <div class="message-card__body">${escapeHtml(m.message)}</div>
    <div class="message-card__actions">
      ${waHref ? `<a class="btn btn--primary btn--sm" href="${escapeHtml(waHref)}" target="_blank" rel="noopener">${icon('whatsapp')} Responder no WhatsApp</a>` : ''}
      ${statusActions.join('')}
      <button class="btn btn--ghost btn--sm" type="button" data-action="message-delete" data-id="${id}">${icon('trash')} Excluir</button>
    </div>
  </article>`;
}

function renderMensagens(c, ctx) {
  const messages = ctx.messages || [];
  const filter = ctx.messagesFilter || 'all';
  const counts = {
    all: messages.length,
    new: messages.filter((m) => m.status === 'new').length,
    read: messages.filter((m) => m.status === 'read').length,
    archived: messages.filter((m) => m.status === 'archived').length
  };
  const filtered = filter === 'all' ? messages : messages.filter((m) => m.status === filter);
  const filters = [
    ['all', 'Todas'],
    ['new', 'Novas'],
    ['read', 'Lidas'],
    ['archived', 'Arquivadas']
  ];
  let body;
  if (ctx.messagesLoading && !ctx.messagesLoaded) {
    body = '<div class="repeat-empty">Carregando mensagens...</div>';
  } else if (ctx.messagesError) {
    body = `<div class="repeat-empty">Não foi possível carregar as mensagens agora. Verifique sua conexão e tente novamente.<div class="admin-toolbar" style="justify-content: center"><button class="btn btn--outline btn--sm" type="button" data-action="refresh-messages">${icon('refresh')} Tentar novamente</button></div></div>`;
  } else if (!filtered.length) {
    body = `<div class="repeat-empty">${
      countOrZero(counts.all) === 0
        ? 'Nenhuma mensagem recebida ainda. Quando alguém preencher o formulário do site, a mensagem aparece aqui.'
        : 'Nenhuma mensagem neste filtro.'
    }</div>`;
  } else {
    body = `<div class="message-list">${filtered.map((m) => renderMensagemCard(m, c.brand.name || 'Maurício Barber')).join('')}</div>`;
  }

  return `${tabHead('Mensagens recebidas', 'Mensagens enviadas pelo formulário do site. Responda pelo WhatsApp com um clique e organize a caixa de entrada.', ctx.tabMeta)}

  <section class="admin-card">
    <div class="admin-card__head">
      <div>
        <h2>Caixa de entrada</h2>
        <p>As mensagens ficam guardadas no Supabase e só podem ser lidas por administradoras autorizadas.</p>
      </div>
      <div class="admin-toolbar" style="margin-top: 0">
        <button class="btn btn--ghost btn--sm" type="button" data-action="refresh-messages" ${ctx.messagesLoading ? 'disabled' : ''}>${icon('refresh')} ${ctx.messagesLoading ? 'Atualizando...' : 'Atualizar'}</button>
        <button class="btn btn--forest btn--sm" type="button" data-action="mark-all-read" ${counts.new ? '' : 'disabled'}>${icon('check')} Marcar todas como lidas</button>
      </div>
    </div>
    <div class="admin-toolbar" style="margin-top: 0; margin-bottom: 1rem" role="group" aria-label="Filtrar mensagens">
      ${filters
        .map(
          ([value, label]) => `<button class="btn btn--sm ${filter === value ? 'btn--primary' : 'btn--outline'}" type="button" data-action="messages-filter" data-filter="${value}" aria-pressed="${filter === value}">${label} (${counts[value]})</button>`
        )
        .join('')}
    </div>
    ${body}
  </section>`;
}

const countOrZero = (value) => Number(value) || 0;

/* -------------------------------------------------------------------------- */
/* Backup e segurança                                                         */
/* -------------------------------------------------------------------------- */

function renderBackup(c, ctx) {
  return `${tabHead('Backup e segurança', 'Baixe uma cópia do conteúdo e das mensagens, restaure um backup e altere sua senha.', ctx.tabMeta)}

  <section class="admin-card">
    <div class="admin-card__head">
      <div>
        <h2>Backup do conteúdo</h2>
        <p>O JSON guarda todos os textos, serviços, avaliações, configurações e links das fotos. Guarde uma cópia em local seguro: ela pode conter dados de contato.</p>
      </div>
    </div>
    <div class="backup-grid">
      <div class="backup-tile">
        <span class="backup-tile__icon">${icon('download')}</span>
        <h3>Exportar conteúdo</h3>
        <p>Baixa um arquivo JSON com o conteúdo que está na tela, incluindo alterações ainda não salvas.</p>
        <button class="btn btn--primary btn--sm" type="button" data-action="export-json">${icon('download')} Baixar JSON</button>
      </div>
      <div class="backup-tile">
        <span class="backup-tile__icon">${icon('upload')}</span>
        <h3>Importar backup</h3>
        <p>Carrega um JSON exportado aqui. O conteúdo substitui o que está na tela e só é publicado depois de clicar em Salvar.</p>
        <button class="btn btn--primary btn--sm" type="button" data-action="pick-import">${icon('upload')} Escolher arquivo</button>
        <input class="visually-hidden" id="importFile" type="file" accept="application/json,.json" tabindex="-1" aria-hidden="true" />
      </div>
      <div class="backup-tile">
        <span class="backup-tile__icon">${icon('message')}</span>
        <h3>Exportar mensagens (CSV)</h3>
        <p>Baixa a lista de mensagens recebidas em CSV para abrir no Excel, Numbers ou Google Planilhas.</p>
        <button class="btn btn--outline btn--sm" type="button" data-action="export-csv">${icon('download')} Baixar CSV</button>
      </div>
      <div class="backup-tile">
        <span class="backup-tile__icon">${icon('refresh')}</span>
        <h3>Restaurar conteúdo inicial</h3>
        <p>Volta aos textos e serviços padrão de exemplo. Útil para recomeçar do zero. Não apaga fotos já enviadas.</p>
        <button class="btn btn--ghost btn--sm" type="button" data-action="reset-content">${icon('refresh')} Restaurar padrão</button>
      </div>
    </div>
  </section>

  <section class="admin-card">
    <div class="admin-card__head">
      <div>
        <h2>Conta e segurança</h2>
        <p>Você está conectada como <strong>${escapeHtml(ctx.email || '')}</strong>. O acesso ao painel é protegido pelo Supabase Auth e pelas regras de segurança do banco.</p>
      </div>
    </div>
    <div class="form-grid">
      <div>
        <div class="admin-subtitle" style="margin-top: 0; padding-top: 0; border-top: 0">Boas práticas</div>
        <ul class="security-list">
          <li>Use uma senha forte, só sua, e não compartilhe o acesso.</li>
          <li>Nunca use a mesma senha de e-mail, banco ou redes sociais.</li>
          <li>Cadastros públicos de novas contas devem ficar desativados no Supabase.</li>
          <li>Saia do painel ao usar um aparelho compartilhado.</li>
          <li>Faça backup do conteúdo de vez em quando e guarde o arquivo com cuidado.</li>
          <li>Nunca publique a chave <code>service_role</code> do Supabase no site.</li>
        </ul>
        <div class="admin-toolbar">
          <button class="btn btn--ghost btn--sm" type="button" data-action="logout">${icon('logout')} Sair do painel</button>
        </div>
      </div>

      <div>
        <div class="admin-subtitle" style="margin-top: 0; padding-top: 0; border-top: 0">Alterar senha</div>
        <form class="auth-form" id="changePasswordForm" novalidate>
          <div class="auth-alert" id="changePasswordAlert" role="alert" hidden></div>
          <div class="field">
            <label for="currentPassword">Senha atual</label>
            <input class="input" id="currentPassword" name="current-password" type="password" autocomplete="current-password" placeholder="Digite sua senha atual" required />
          </div>
          <div class="field">
            <label for="changeNewPassword">Nova senha</label>
            <input class="input" id="changeNewPassword" name="new-password" type="password" autocomplete="new-password" minlength="8" placeholder="Mínimo de 8 caracteres" required />
          </div>
          <div class="field">
            <label for="changeConfirmPassword">Confirme a nova senha</label>
            <input class="input" id="changeConfirmPassword" name="confirm-password" type="password" autocomplete="new-password" minlength="8" placeholder="Repita a nova senha" required />
          </div>
          <button class="btn btn--primary btn--sm" id="changePasswordSubmit" type="submit">${icon('lock')} Alterar senha</button>
        </form>
      </div>
    </div>
  </section>

  <section class="admin-card">
    <div class="admin-card__head">
      <div>
        <h2>Detalhes técnicos</h2>
        <p>Informações para conferir a configuração e pedir ajuda em caso de problema.</p>
      </div>
    </div>
    <ul class="security-list">
      <li><strong>Projeto Supabase:</strong> <code>${escapeHtml(ctx.supabaseHost || 'não configurado')}</code></li>
      <li><strong>Bucket de imagens:</strong> <code>${escapeHtml(ctx.imagesBucket || 'site-images')}</code></li>
      <li><strong>Versão do conteúdo salvo:</strong> <span id="backupVersion">${escapeHtml(String(ctx.version ?? '—'))}</span></li>
      <li><strong>Última publicação:</strong> <span id="backupUpdatedAt">${escapeHtml(ctx.updatedAt ? formatDateTimePtBr(ctx.updatedAt) : 'ainda não publicado no Supabase')}</span></li>
      <li><strong>Status atual:</strong> ${ctx.dirty ? 'há alterações não salvas na tela' : 'tudo salvo'}.</li>
    </ul>
  </section>`;
}

/* -------------------------------------------------------------------------- */
/* Exportação                                                                 */
/* -------------------------------------------------------------------------- */

export function renderTab(tab, ctx) {
  switch (tab) {
    case 'inicio':
      return renderInicio(ctx.content, ctx);
    case 'servicos':
      return renderServicos(ctx.content, ctx);
    case 'sobre':
      return renderSobre(ctx.content, ctx);
    case 'galeria':
      return renderGaleria(ctx.content, ctx);
    case 'avaliacoes':
      return renderAvaliacoes(ctx.content, ctx);
    case 'local':
      return renderLocal(ctx.content, ctx);
    case 'contato':
      return renderContato(ctx.content, ctx);
    case 'mensagens':
      return renderMensagens(ctx.content, ctx);
    case 'backup':
      return renderBackup(ctx.content, ctx);
    default:
      return renderInicio(ctx.content, ctx);
  }
}

export { reviewPills };
