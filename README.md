# Maurício Barber

Site institucional e painel administrativo da barbearia **Maurício Barber**, em São Luís Gonzaga do Maranhão — MA. O objetivo é simples: um site bonito, acolhedor e colorido, fácil de manter pelo próprio dono, que passa confiança sem inventar nada.

- **Site público:** página única estática, sem framework, com HTML semântico, CSS próprio e módulos ES.
- **Painel administrativo:** [`/admin`](admin/index.html), protegido por login real no Supabase Auth.
- **Conteúdo:** textos, serviços, galeria, avaliações, horários e contato são editáveis pelo painel; sem editar código para o dia a dia.
- **Contato:** botões de WhatsApp, formulário com consentimento LGPD e caixa de entrada de mensagens no painel.
- **Publicação:** pronto para GitHub Pages ou Cloudflare Pages.

## O que o site tem

- **Abertura (hero)** com ilustração original em SVG, título com destaque colorido, botões de WhatsApp e atalho para serviços.
- **Anúncio no topo** editável (pode ser desativado).
- **Serviços** com ícones, duração, destaque, visibilidade e preços opcionais (começam ocultos).
- **Sobre** com parágrafos e cartões de destaque.
- **Galeria** com envio de fotos reais pelo painel, compressão automática para WebP, legendas, descrição de acessibilidade e visualização ampliada (lightbox).
- **Avaliações** somente reais: publicação bloqueada até a administradora confirmar que o depoimento é verdadeiro; enquanto não houver avaliações, uma mensagem honesta convida o cliente a avaliar.
- **Localização e horários** com resumo dos dias abertos, tabela de horários e mapa do Google carregado apenas após clique (sem cookies antes disso).
- **Contato** com WhatsApp em destaque, canais opcionais (telefone, e-mail, link de agendamento, redes sociais) e formulário que grava no Supabase ou, sem configuração, abre o WhatsApp.
- **Rodapé** com links úteis, Política de Privacidade e créditos.
- **Extras:** botão flutuante de WhatsApp, página 404 personalizada, política de privacidade em LGPD, `robots.txt`, `sitemap.xml`, imagem Open Graph 1200×630, favicons, manifest PWA básico e dados estruturados `HairSalon`.
- **Acessibilidade:** link “pular para o conteúdo”, foco visível, contraste, rótulos ARIA, descrição alternativa nas fotos, respeito a `prefers-reduced-motion` e navegação por teclado.
- **Privacidade:** sem Google Analytics, pixels ou cookies de rastreamento; fontes auto-hospedadas; Supabase, hospedagem, WhatsApp e Google Maps descritos na política.

## Compromissos de conteúdo

- **Zero avaliações fictícias.** O conteúdo inicial tem `reviews.items = []`. O painel exige marcar “Confirmo que esta avaliação é real” antes de habilitar a publicação. Dados estruturados de avaliação (`aggregateRating`/`review`) só são gerados quando existe pelo menos uma avaliação real, confirmada e publicada.
- **Zero fotos falsas.** A galeria começa vazia e explica que as fotos reais estão sendo organizadas. Só entram imagens enviadas pelo painel.
- **Zero preços inventados.** Os serviços começam com `price: null` e `showPrices: false`; o site mostra “Consulte no WhatsApp”. Preços só aparecem depois de ativados e preenchidos no painel.
- **Texto honesto.** Os textos iniciais são sugestões editáveis, sem números de clientes, anos de experiência, prêmios ou promessas inventadas.
- **Canais ocultos quando vazios.** Instagram, Facebook, TikTok, e-mail, telefone, link de agendamento e rua só aparecem quando preenchidos.

## Tecnologia

- HTML, CSS e JavaScript (ES modules), sem etapa de build.
- [Supabase](https://supabase.com): Auth (e-mail/senha), Postgres com RLS, Storage para imagens.
- Supabase JS v2.121.0 (UMD) vendorizado em `assets/js/vendor/supabase.js`, usado apenas no painel. O site público lê o conteúdo pela API REST com `fetch`.
- Fontes [Fraunces](https://fonts.google.com/specimen/Fraunces) e [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans), auto-hospedadas em `assets/fonts/`.

### Como os dados conversam

1. O site público chama `GET /rest/v1/site_content?id=eq.1` com a chave pública (`Publishable key` ou `anon`). Se o Supabase não estiver configurado ou falhar, usa `assets/js/seed.js`.
2. O formulário chama a função RPC `submit_message(p_name, p_phone, p_message, p_honeypot)`, que valida, aplica limites e grava em `messages`.
3. O painel faz login no Supabase Auth, confirma a permissão com `rpc('is_admin')`, carrega `site_content` e salva com controle otimista de versão (`version`). Conflitos são avisados em vez de sobrescrever o trabalho de outra pessoa.
4. Fotos são comprimidas no navegador (canvas → WebP) e enviadas ao bucket público `site-images`. A exclusão de imagens antigas acontece somente depois de salvar o conteúdo.

## Rodar localmente

Não é necessário instalar dependências para usar o site. Precisa apenas de um servidor estático (módulos ES não funcionam bem via `file://`):

```bash
python3 -m http.server 8765
```

- Site: http://localhost:8765/
- Painel: http://localhost:8765/admin/ (mostra as instruções de configuração enquanto o Supabase não estiver conectado)

Para rodar a verificação automática:

```bash
node scripts/check.mjs
```

## Configurar e publicar

O passo a passo completo está em [`SETUP.md`](SETUP.md). Em resumo:

1. Criar um projeto no Supabase e executar `supabase/schema.sql`.
2. Criar a conta da administradora em Authentication → Users (com **Auto Confirm User**).
3. Inserir o e-mail dela em `public.admin_users` (comando no SETUP).
4. Desativar cadastros públicos e configurar as URLs de redirecionamento do Auth.
5. Copiar **Project URL** e a chave pública (**Publishable key** ou **anon public**) para `assets/js/config.js` (nunca `sb_secret_`/`service_role`).
6. Publicar no GitHub Pages (branch `main`, pasta raiz) ou no Cloudflare Pages.

Depois de configurado:

- Site: `https://jonaszz7.github.io/mauricio-barber/`
- Painel: `https://jonaszz7.github.io/mauricio-barber/admin/`

## Estrutura do projeto

```text
.
├── index.html                  # Site público
├── privacidade.html            # Política de Privacidade (LGPD)
├── 404.html                    # Página 404
├── robots.txt / sitemap.xml
├── site.webmanifest / .nojekyll
├── admin/index.html            # Painel administrativo
├── assets/
│   ├── css/
│   │   ├── base.css            # Tokens, fontes, botões, formulários
│   │   ├── site.css            # Site público
│   │   └── admin.css           # Painel
│   ├── fonts/                  # Fraunces (normal e itálica) + Plus Jakarta Sans
│   ├── img/                    # Marca, favicons, OG, ilustrações SVG
│   └── js/
│       ├── config.js           # URL e chave anon do Supabase
│       ├── seed.js             # Conteúdo padrão e mergeContent()
│       ├── utils.js            # Links, WhatsApp, endereço, formatação
│       ├── icons.js            # Ícones SVG inline
│       ├── content.js          # Leitura pública + RPC do formulário
│       ├── site.js             # Renderização e interações do site
│       ├── legal.js            # Dados dinâmicos da política
│       ├── admin.js            # Autenticação, edição, salvamento, upload, mensagens
│       ├── admin-ui.js         # Telas do painel
│       └── vendor/supabase.js  # Supabase JS v2 (UMD)
├── supabase/schema.sql         # Tabelas, funções, RLS, bucket
├── scripts/check.mjs           # Verificação de links, arquivos e sintaxe
└── .github/workflows/check.yml # CI opcional no GitHub Actions
```

## Personalização rápida

- **Cores e tipografia:** variáveis no início de `assets/css/base.css`.
- **Conteúdo padrão (fallback):** `assets/js/seed.js`. O conteúdo publicado vem do Supabase depois do primeiro salvamento no painel.
- **SEO estático:** título, descrição, Open Graph e JSON-LD inicial em `index.html`; o JavaScript atualiza os URLs conforme o domínio publicado.
- **Domínio próprio:** além do SETUP, revise `robots.txt`, `sitemap.xml` e as metatags estáticas de `index.html`.
- **WhatsApp:** `contact.whatsapp` e `contact.whatsappDisplay` no painel; o número é normalizado para o formato internacional do `wa.me`.

## Segurança

- Row Level Security em todas as tabelas; escrita de conteúdo, leitura de mensagens e gerenciamento de imagens somente para contas em `admin_users`.
- A função pública de mensagens é `SECURITY DEFINER`, com validação de tamanhos, honeypot e limites por telefone e globais; o público não tem permissão de ler nem alterar `messages`.
- O painel nunca usa a chave `service_role` nem `sb_secret_...`.
- Senhas são tratadas exclusivamente pelo Supabase Auth; o site não armazena nem trafega senhas fora do Supabase.
- Uploads aceitam apenas imagens raster (WebP, JPEG, PNG, AVIF), com limite de 10 MB no bucket; o painel comprime antes de enviar.

## Créditos

- Tipografia: Fraunces e Plus Jakarta Sans (SIL Open Font License 1.1), hospedadas localmente.
- Ilustrações, marca provisória, ícones e textos: criados para este projeto.
- Conteúdo, marca e dados da barbearia: **Maurício Barber**.
