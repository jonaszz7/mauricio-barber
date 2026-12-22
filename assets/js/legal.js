/** Atualiza os dados de contato da página de privacidade com o conteúdo publicado. */
import { loadPublicContent } from './content.js?v=20261222';
import { whatsappLink } from './utils.js?v=20261222';

async function init() {
  const year = document.getElementById('footerYear');
  if (year) year.textContent = new Date().getFullYear();

  const { content } = await loadPublicContent();
  const { brand, contact, location } = content;

  for (const el of document.querySelectorAll('[data-legal="brand"]')) el.textContent = brand.name;
  for (const el of document.querySelectorAll('[data-legal="city"]')) {
    el.textContent = [location.city, location.state].filter(Boolean).join(' — ') || 'São Luís Gonzaga do Maranhão — MA';
  }

  const waDisplay = contact.whatsappDisplay || contact.whatsapp;
  const waUrl = whatsappLink(contact.whatsapp) || 'https://wa.me/5599982730276';
  for (const el of document.querySelectorAll('[data-legal="whatsapp"]')) {
    el.textContent = waDisplay;
    el.href = waUrl;
  }

  if (contact.email) {
    const wrap = document.querySelector('[data-legal="email-wrap"]');
    const link = document.querySelector('[data-legal="email"]');
    if (wrap && link) {
      link.textContent = contact.email;
      link.href = `mailto:${contact.email}`;
      wrap.hidden = false;
    }
  }
}

init();
