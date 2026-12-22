/**
 * Conteúdo inicial do site Maurício Barber.
 * Também funciona como fallback caso o Supabase ainda não esteja configurado
 * ou esteja temporariamente indisponível.
 *
 * Nenhuma avaliação, foto ou preço fictício é publicado: os campos opcionais
 * começam vazios e são preenchidos pelo painel administrativo.
 */

export const SEED_CONTENT = {
  schemaVersion: 1,

  brand: {
    name: 'Maurício Barber',
    tagline: 'Barbearia · São Luís Gonzaga — MA',
    logoUrl: ''
  },

  seo: {
    title: 'Maurício Barber | Barbearia em São Luís Gonzaga do Maranhão — MA',
    description:
      'Corte de cabelo, barba e cuidados masculinos em São Luís Gonzaga do Maranhão — MA. Atendimento de segunda a sábado, das 08h às 19h. Agende seu horário pelo WhatsApp.'
  },

  announcement: {
    active: true,
    text: 'Agenda aberta de segunda a sábado · 08h às 19h',
    linkLabel: 'Chamar no WhatsApp',
    linkUrl: ''
  },

  hero: {
    eyebrow: 'Barbearia em São Luís Gonzaga — MA',
    titleBefore: 'Seu estilo',
    titleHighlight: 'no capricho,',
    titleAfter: 'do corte à barba.',
    subtitle:
      'Corte, barba e cuidados masculinos em São Luís Gonzaga do Maranhão. Ambiente acolhedor, atendimento atencioso e aquele acabamento que faz a diferença.',
    primaryCta: 'Agendar pelo WhatsApp',
    secondaryCta: 'Ver serviços',
    note: 'Combine seu horário pelo WhatsApp, de segunda a sábado.'
  },

  services: {
    eyebrow: 'Nossos serviços',
    title: 'Do corte à barba, tudo no capricho.',
    intro:
      'Escolha o que combina com o seu estilo. Para confirmar valores e horários, é só chamar no WhatsApp.',
    showPrices: false,
    items: [
      {
        id: 'corte',
        name: 'Corte de cabelo',
        description: 'Corte masculino com atenção aos detalhes, do comprimento ao acabamento.',
        duration: '40 min',
        price: null,
        priceFrom: false,
        featured: false,
        visible: true,
        icon: 'scissors'
      },
      {
        id: 'barba',
        name: 'Barba',
        description: 'Modelagem, alinhamento e finalização para deixar a barba no ponto.',
        duration: '30 min',
        price: null,
        priceFrom: false,
        featured: false,
        visible: true,
        icon: 'mustache'
      },
      {
        id: 'corte-barba',
        name: 'Corte + barba',
        description: 'O combo completo para renovar o visual em uma única visita.',
        duration: '1h10',
        price: null,
        priceFrom: false,
        featured: true,
        visible: true,
        icon: 'armchair'
      },
      {
        id: 'sobrancelha',
        name: 'Sobrancelha',
        description: 'Design e limpeza de sobrancelha para realçar o olhar.',
        duration: '15 min',
        price: null,
        priceFrom: false,
        featured: false,
        visible: true,
        icon: 'sparkle'
      },
      {
        id: 'pezinho',
        name: 'Pezinho / contorno',
        description: 'Acabamento no pezinho e nas laterais para manter o corte sempre alinhado.',
        duration: '15 min',
        price: null,
        priceFrom: false,
        featured: false,
        visible: true,
        icon: 'comb'
      },
      {
        id: 'infantil',
        name: 'Corte infantil',
        description: 'Corte para os pequenos, com paciência e aquele cuidado especial.',
        duration: '30 min',
        price: null,
        priceFrom: false,
        featured: false,
        visible: true,
        icon: 'heart'
      }
    ]
  },

  about: {
    eyebrow: 'Sobre a Maurício Barber',
    title: 'Mais que um corte: um tempo para você.',
    paragraphs: [
      'A Maurício Barber nasceu em São Luís Gonzaga do Maranhão com uma ideia simples: oferecer um corte bem feito, um atendimento de verdade e um ambiente onde você se sente em casa.',
      'Aqui cada cliente é recebido com atenção, o papo é leve e o capricho é levado a sério — do primeiro toque da máquina à finalização da barba. Seu visual sai alinhado, e você sai com a autoestima renovada.'
    ],
    highlights: [
      {
        icon: 'scissors',
        title: 'Capricho em cada detalhe',
        text: 'Cortes e barbas feitos com calma e atenção ao acabamento.'
      },
      {
        icon: 'heart',
        title: 'Atendimento atencioso',
        text: 'Você é ouvido sobre o que quer antes da tesoura entrar em ação.'
      },
      {
        icon: 'armchair',
        title: 'Ambiente acolhedor',
        text: 'Um espaço tranquilo para relaxar e sair satisfeito.'
      }
    ],
    quote: 'Seu estilo, seu tempo, seu momento.'
  },

  gallery: {
    eyebrow: 'Galeria',
    title: 'Um espaço para ver de perto.',
    intro: 'Em breve, fotos reais do ambiente e dos trabalhos da Maurício Barber.',
    emptyTitle: 'Galeria em preparação',
    emptyText:
      'Estamos organizando as fotos reais da barbearia para mostrar aqui. Enquanto isso, chame no WhatsApp para conhecer o espaço ou tirar dúvidas.',
    items: []
  },

  reviews: {
    eyebrow: 'Avaliações',
    title: 'A confiança de quem senta na cadeira.',
    intro: 'Depoimentos reais de clientes da Maurício Barber. Sem invenção, sem nota fabricada.',
    googleReviewUrl: '',
    googleProfileUrl: '',
    emptyTitle: 'Ainda não há avaliações publicadas por aqui',
    emptyText:
      'A Maurício Barber está começando a escrever essa história e preferimos ser transparentes: nenhuma avaliação foi inventada. Se você já cortou com a gente, sua opinião vale muito.',
    whatsappInviteText: 'Olá! Já cortei na Maurício Barber e quero compartilhar minha experiência.',
    items: []
  },

  // Endereço conferido na ficha do Google Maps da barbearia
  // ("Barbearia do Mauricio", Av. Juracy de Sales Fortes - Nova).
  // A ficha não informa número; não invente um.
  location: {
    eyebrow: 'Localização e horários',
    title: 'Onde nos encontrar',
    intro:
      'Estamos na Av. Juracy de Sales Fortes, no bairro Nova São Luís Gonzaga, em São Luís Gonzaga do Maranhão — MA. Chame no WhatsApp para combinar seu horário.',
    city: 'São Luís Gonzaga do Maranhão',
    state: 'MA',
    addressLine: 'Av. Juracy de Sales Fortes',
    neighborhood: 'Nova São Luís Gonzaga',
    complement: '',
    reference: '',
    postalCode: '65708-000',
    // Nome da ficha no Google Maps, usado junto com o endereço na busca do mapa.
    placeName: 'Barbearia do Mauricio',
    hoursNote: 'Domingo e feriados: fechado.',
    hours: [
      { key: 'mon', label: 'Segunda-feira', short: 'Seg', open: '08:00', close: '19:00', closed: false },
      { key: 'tue', label: 'Terça-feira', short: 'Ter', open: '08:00', close: '19:00', closed: false },
      { key: 'wed', label: 'Quarta-feira', short: 'Qua', open: '08:00', close: '19:00', closed: false },
      { key: 'thu', label: 'Quinta-feira', short: 'Qui', open: '08:00', close: '19:00', closed: false },
      { key: 'fri', label: 'Sexta-feira', short: 'Sex', open: '08:00', close: '19:00', closed: false },
      { key: 'sat', label: 'Sábado', short: 'Sáb', open: '08:00', close: '19:00', closed: false },
      { key: 'sun', label: 'Domingo', short: 'Dom', open: '', close: '', closed: true }
    ]
  },

  contactSection: {
    eyebrow: 'Fale com a gente',
    title: 'Vamos marcar seu próximo corte?',
    intro:
      'Tire dúvidas, confirme horários e agende do jeito mais fácil: pelo WhatsApp ou pelo formulário abaixo.',
    formTitle: 'Envie uma mensagem',
    formIntro: 'Preencha os campos e sua mensagem chega direto para a barbearia.'
  },

  contact: {
    whatsapp: '5599982730276',
    whatsappDisplay: '(99) 98273-0276',
    whatsappMessage: 'Olá! Gostaria de agendar um horário na Maurício Barber.',
    phone: '',
    email: '',
    instagram: '',
    facebook: '',
    tiktok: '',
    bookingUrl: ''
  },

  footer: {
    text: 'Corte, barba e cuidado masculino em São Luís Gonzaga do Maranhão — MA.',
    note: 'Feito com carinho para deixar seu visual sempre no capricho.'
  }
};

/** Retorna uma cópia profunda do conteúdo inicial. */
export function cloneSeed() {
  return JSON.parse(JSON.stringify(SEED_CONTENT));
}

/**
 * Mescla o conteúdo salvo no banco sobre o conteúdo padrão.
 * - Objetos são mesclados chave a chave (campos novos ganham valor padrão).
 * - Arrays e valores primitivos vindos do banco substituem os padrões
 *   (permite que o admin apague todos os itens de uma lista).
 */
export function mergeContent(remote) {
  function merge(base, incoming) {
    if (Array.isArray(base)) {
      return Array.isArray(incoming) ? JSON.parse(JSON.stringify(incoming)) : JSON.parse(JSON.stringify(base));
    }
    if (base && typeof base === 'object') {
      const remoteObj =
        incoming && typeof incoming === 'object' && !Array.isArray(incoming) ? incoming : {};
      const result = {};
      const keys = new Set([...Object.keys(base), ...Object.keys(remoteObj)]);
      for (const key of keys) {
        if (key in base) {
          result[key] = key in remoteObj ? merge(base[key], remoteObj[key]) : JSON.parse(JSON.stringify(base[key]));
        } else {
          result[key] = JSON.parse(JSON.stringify(remoteObj[key]));
        }
      }
      return result;
    }
    return incoming === undefined ? base : incoming;
  }
  return merge(SEED_CONTENT, remote || {});
}
