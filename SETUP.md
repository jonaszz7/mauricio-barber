# Configuração e publicação — Maurício Barber

Este guia explica, passo a passo, como colocar o site no ar e ativar o painel administrativo (`/admin`). O site público funciona sozinho com o conteúdo padrão; o painel e o formulário de contato precisam de um projeto gratuito no **Supabase**.

## Visão geral

| Peça | Onde fica | Para que serve |
| --- | --- | --- |
| Site público | GitHub Pages ou Cloudflare Pages (arquivos estáticos) | Página da barbearia, SEO, galeria, avaliações, localização e formulário |
| Painel `/admin` | Mesmo domínio do site | Editar textos, serviços, fotos, avaliações, horários e ler mensagens |
| Supabase (Auth + Postgres + Storage) | `https://supabase.com` | Login da administradora, conteúdo salvo, fotos e mensagens |
| WhatsApp | `wa.me` | Agendamentos, dúvidas e respostas às mensagens |

O site não usa servidor próprio, framework, banco local nem rastreadores. A chave usada no front-end é a **chave pública** do Supabase (**`Publishable key`** ou **`anon public`**), que é pública por natureza. **Nunca** coloque a chave `service_role` em nenhum arquivo do site.

---

## 1. Criar o projeto no Supabase

1. Acesse [supabase.com](https://supabase.com), crie uma conta gratuita e clique em **New project**.
2. Escolha um nome (ex.: `mauricio-barber`), uma senha forte para o banco (guarde-a em local seguro) e a região mais próxima do Brasil (ex.: South America / São Paulo).
3. Aguarde a criação do projeto.

### 1.1 Executar o esquema do banco

1. No painel do Supabase, abra **SQL Editor** → **New query**.
2. Copie todo o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e cole no editor.
3. Clique em **Run**. O arquivo pode ser executado mais de uma vez sem apagar dados.

O que ele cria:

- `public.site_content` — uma única linha (`id = 1`) com todo o conteúdo do site em JSON e um número de versão para evitar que duas pessoas sobrescrevam a edição uma da outra.
- `public.messages` — mensagens recebidas pelo formulário de contato.
- `public.admin_users` — lista de contas autorizadas a editar o site.
- Função `public.is_admin()` e políticas de **Row Level Security (RLS)**: leitura pública do conteúdo, escrita apenas para administradoras, mensagens visíveis apenas para administradoras.
- Função pública `public.submit_message(...)` — única porta de entrada para o formulário, com validação, campo armadilha (honeypot) e limites contra spam (3 mensagens por telefone a cada 10 minutos e 25 mensagens a cada 5 minutos no total).
- Bucket público `site-images` no Storage, com leitura pública e envio/alteração/exclusão apenas por administradoras.

### 1.2 Criar a conta da administradora

1. Abra **Authentication** → **Users** → **Add user** → **Create new user**.
2. Informe o e-mail e uma senha forte da administradora e marque **Auto Confirm User** (para entrar sem precisar confirmar e-mail).
3. Volte ao **SQL Editor** e rode o comando abaixo trocando `seu@email.com` pelo e-mail cadastrado:

```sql
insert into public.admin_users (user_id)
select id from auth.users where lower(email) = lower('seu@email.com')
on conflict (user_id) do nothing;

-- Conferir:
select u.email, a.created_at
from public.admin_users a
join auth.users u on u.id = a.user_id;
```

Sem essa linha em `admin_users`, o login será recusado com a mensagem “conta não autorizada” — é a proteção que impede qualquer pessoa de entrar só por ter criado uma conta.

### 1.3 Desativar cadastros públicos

Em **Authentication** → **Sign In / Providers** (o nome varia um pouco conforme a versão do painel), desative **Allow new users to sign up** / **User signups**. O painel não precisa de cadastro público: novas administradoras devem ser criadas manualmente por você.

### 1.4 Configurar os endereços de redirecionamento

Em **Authentication** → **URL Configuration**:

- **Site URL:** `https://jonaszz7.github.io/mauricio-barber/`
- **Redirect URLs:** adicione as URLs abaixo (uma por linha):
  - `https://jonaszz7.github.io/mauricio-barber/admin/`
  - `https://jonaszz7.github.io/mauricio-barber/admin/index.html`
  - `http://localhost:8765/admin/` (somente se for testar localmente)

Esses endereços são usados pelo e-mail de recuperação de senha. Se você usar um domínio próprio ou o Cloudflare Pages, adicione também as URLs equivalentes desse domínio (ex.: `https://mauriciobarber.com.br/admin/`).

### 1.5 Copiar a URL e a chave pública

Em **Project Settings** → **API** (ou **Data API**), copie:

- **Project URL** — algo como `https://abcdefghijklm.supabase.co`
- A **chave pública** do projeto. Dependendo da versão do painel, ela aparece como:
  - **Publishable key** — começa com `sb_publishable_...` (padrão em projetos novos); ou
  - **anon public** — a chave legada, uma sequência longa que começa com `eyJ...` (fica na aba de chaves legadas, se o painel estiver mostrando só as novas).

As duas são públicas por natureza e funcionam no site. Abra [`assets/js/config.js`](assets/js/config.js) e preencha:

```js
export const SITE_CONFIG = {
  supabaseUrl: 'https://SEU-PROJETO.supabase.co',
  supabaseAnonKey: 'SUA-CHAVE-PUBLICA',
  imagesBucket: 'site-images',
  adminPath: 'admin/'
};
```

> **Atenção:** use somente a chave pública (`Publishable key` ou `anon public`). Nunca use a chave **secret** (`sb_secret_...`) nem a **service_role**: elas ignoram todas as regras de segurança e nunca devem sair do painel do Supabase.

---

## 2. Publicar o site

### Opção A — GitHub Pages (recomendado para começar)

1. Envie o projeto para o repositório `https://github.com/jonaszz7/mauricio-barber` (branch `main`).
2. No GitHub, abra **Settings** → **Pages**.
3. Em **Build and deployment**, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)` e clique em **Save**.
4. Em alguns minutos o site estará em:
   - Site: `https://jonaszz7.github.io/mauricio-barber/`
   - Painel: `https://jonaszz7.github.io/mauricio-barber/admin/`

O arquivo `.nojekyll` já está incluído para que o GitHub Pages sirva todos os arquivos sem processar Jekyll.

### Opção B — Cloudflare Pages

1. Em [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Selecione o repositório `jonaszz7/mauricio-barber`.
3. Configuração de build:
   - Framework preset: **None**
   - Build command: deixe vazio
   - Build output directory: `/` (ou deixe vazio, conforme a interface pedir)
4. Publique. O site ficará em `https://mauricio-barber.pages.dev` (ou no domínio próprio que você conectar).

Ao usar outro domínio, faça também:

- Adicione as URLs do novo domínio em **Authentication → URL Configuration** no Supabase.
- Substitua `https://jonaszz7.github.io/mauricio-barber/` pelo novo endereço em `robots.txt`, `sitemap.xml` e nas metatags estáticas de `index.html` (o JavaScript atualiza `canonical`, Open Graph e dados estruturados em tempo de execução, mas o HTML inicial e o sitemap precisam ficar coerentes para buscadores).

### Checklist pós-publicação

- [ ] Abrir o site e conferir textos, WhatsApp, serviços, horários e mapa.
- [ ] Abrir `/admin/` e entrar com a conta da administradora.
- [ ] Salvar uma pequena alteração e recarregar o site para confirmar que o conteúdo do Supabase aparece.
- [ ] Enviar uma mensagem de teste pelo formulário e vê-la na aba **Mensagens** do painel.
- [ ] Enviar uma foto de teste na galeria, salvar e conferir no site.
- [ ] Testar “Esqueci minha senha” e confirmar que o e-mail chega com o link para `/admin/`.
- [ ] Conferir se os cadastros públicos estão desativados no Supabase.

---

## 3. Como usar o painel

Acesse `https://jonaszz7.github.io/mauricio-barber/admin/` (ou `/admin/` no seu domínio).

- **Início e marca:** nome, assinatura, logo, título/descrição para o Google, anúncio do topo e textos da abertura.
- **Serviços:** ordem, ícone, duração, descrição, destaque, visibilidade e preços. Os preços começam **ocultos**; só aparecem no site depois que você ativar “Mostrar preços” e cadastrar valores reais. Sem preço, o site mostra “Consulte no WhatsApp”.
- **Sobre:** título, parágrafos e cartões de destaque. Evite anos de experiência, prêmios ou números que não sejam verdadeiros.
- **Galeria:** envie fotos reais (PNG, JPG, WebP ou AVIF). Elas são comprimidas no seu aparelho para WebP (até 1600 px) antes de subir. Preencha sempre a descrição de acessibilidade. Fotos removidas só são apagadas do Storage depois que você salva.
- **Avaliações:** cadastre apenas depoimentos reais, copiados do jeito que o cliente enviou. A publicação fica bloqueada até você marcar **“Confirmo que esta avaliação é real”**. Enquanto não houver nenhuma publicada, o site mostra uma mensagem honesta e um convite para avaliar — nunca avaliações ou notas inventadas.
- **Local e horários:** endereço e horários. Sem rua cadastrada, o site mostra só cidade/UF e o mapa abre a busca da cidade no Google Maps. Com rua, o mapa incorporado passa a carregar sob clique do visitante (sem cookies/rastreadores antes disso).
- **Contato e redes:** WhatsApp (número, exibição e mensagem inicial), telefone, e-mail, link de agendamento, Instagram, Facebook, TikTok, textos da seção de contato e rodapé. Canais em branco ficam ocultos.
- **Mensagens:** caixa de entrada do formulário, com filtros, marcação de lida/não lida, arquivamento, exclusão e botão para responder no WhatsApp.
- **Backup e segurança:** exportar/importar o conteúdo em JSON, exportar mensagens em CSV, restaurar o conteúdo padrão, trocar a senha e sair do painel.

### Como as alterações são publicadas

Nada é publicado até você clicar em **Salvar alterações**. O botão fica no topo do painel. Se outra pessoa salvar uma versão mais nova enquanto você edita, o painel mostra um aviso de conflito e pede para recarregar o conteúdo mais recente antes de salvar novamente — assim uma edição não apaga a outra.

O site público lê o conteúdo direto do Supabase a cada carregamento. Se o Supabase estiver indisponível ou ainda não configurado, ele mostra o conteúdo padrão de `assets/js/seed.js`. O formulário de contato, quando o Supabase não está configurado, abre o WhatsApp com a mensagem já preenchida.

---

## 4. Backups e manutenção

- **Conteúdo:** na aba **Backup e segurança**, clique em **Baixar JSON** periodicamente (ex.: uma vez por mês ou antes de mudanças grandes). Guarde o arquivo em local seguro, pois ele pode conter dados de contato.
- **Mensagens:** exporte em **CSV** quando precisar de uma cópia. As mensagens ficam no banco; a Política de Privacidade menciona retenção de até 12 meses. Você pode excluir mensagens antigas pelo painel ou rodar no SQL Editor:

```sql
delete from public.messages where created_at < now() - interval '12 months';
```

- **Fotos:** o JSON guarda apenas os links das imagens. As fotos ficam no bucket `site-images` do Supabase Storage; se quiser uma cópia, baixe a pasta pelo painel do Supabase.
- **Banco completo:** planos pagos do Supabase oferecem backups automáticos. No plano gratuito, faça exportações manuais pelo painel e, se quiser, um dump pelo próprio Supabase.
- **Projetos gratuitos do Supabase** podem ser pausados após um período sem uso; se o site ficar sem dados ou o painel não conectar, verifique o status do projeto no Supabase e reative-o.

---

## 5. Segurança e privacidade (resumo)

- Login real via **Supabase Auth** (e-mail + senha); nenhuma senha é guardada no site.
- Autorização por lista `admin_users` + RLS; a chave `anon` não consegue escrever conteúdo, ler mensagens nem enviar imagens.
- Cadastros públicos desativados no Supabase.
- Formulário público passa por função com validação de tamanho, honeypot e limite de frequência; o visitante precisa marcar o consentimento (LGPD) antes de enviar.
- Sem Google Analytics, pixels, cookies de rastreamento ou fontes externas: as fontes são hospedadas no próprio site e o mapa do Google só carrega após clique.
- A página [`privacidade.html`](privacidade.html) explica o tratamento de dados e é atualizada automaticamente com nome, cidade, WhatsApp e e-mail publicados no painel.

Recomendações: use senha única e forte para o painel, não compartilhe a conta, mantenha o arquivo `config.js` apenas com a chave pública (`Publishable key` ou `anon public`) e revise a Política de Privacidade sempre que mudar a forma de contato ou contratar novos serviços.

---

## 6. Solução de problemas

| Sintoma | Causa provável | O que fazer |
| --- | --- | --- |
| `/admin/` mostra “Falta pouco para ativar o painel” | `config.js` sem URL/chave válidas ou `vendor/supabase.js` não carregou | Preencha `supabaseUrl` e `supabaseAnonKey` com a URL do projeto e a chave pública (`Publishable key` ou `anon public`); publique novamente e recarregue sem cache |
| Login diz “E-mail ou senha incorretos” | Conta inexistente, senha errada ou e-mail não confirmado | Confira em Authentication → Users; crie a conta com **Auto Confirm User** ou use “Esqueci minha senha” |
| Login diz “conta não autorizada” | Falta a linha em `admin_users` | Rode o `insert into public.admin_users ...` do passo 1.2 com o e-mail exato |
| “Não foi possível verificar a permissão desta conta” / “Tabela não encontrada” | `supabase/schema.sql` não foi executado (ou foi executado pela metade) | Execute o `schema.sql` inteiro no SQL Editor; ele pode ser rodado de novo sem apagar dados |
| “O banco recusou a alteração” | RLS ativa e conta fora de `admin_users`, ou sessão sem permissão | Confira a linha em `admin_users`, saia e entre novamente; rode o `schema.sql` de novo se necessário |
| Upload de foto recusado | Bucket/políticas ausentes ou conta sem permissão | Execute o `schema.sql` novamente e verifique se está logada como administradora |
| Site público não mostra as alterações | Alteração não salva, cache antigo ou falha ao ler o Supabase | Confirme o aviso “Salvo em...” no painel, recarregue com cache limpo e veja o console do navegador; verifique a política de leitura pública de `site_content` |
| Formulário abre o WhatsApp em vez de enviar | Supabase não configurado ou função `submit_message` ausente | Preencha `config.js` e execute o `schema.sql` |
| E-mail de recuperação abre página errada | URL de redirecionamento fora da lista | Ajuste **Site URL** e **Redirect URLs** no Supabase (passo 1.4) |
| Mensagem “Muitas tentativas” | Limite de frequência do Supabase Auth ou do formulário | Aguarde alguns minutos e tente novamente |
| Mapa não aparece | Rua não cadastrada (comportamento esperado) | Preencha “Rua e número” em Local e horários; o mapa incorporado só carrega após clique do visitante |
| Quero usar domínio próprio | URLs estáticas ainda apontam para o GitHub Pages | Atualize `robots.txt`, `sitemap.xml`, metatags de `index.html` e as URLs no Supabase |

---

## 7. Estrutura de arquivos

```text
.
├── index.html                  # Site público (página única)
├── privacidade.html            # Política de Privacidade (LGPD)
├── 404.html                    # Página de erro personalizada
├── robots.txt / sitemap.xml    # SEO
├── site.webmanifest / .nojekyll
├── admin/
│   └── index.html              # Painel administrativo
├── assets/
│   ├── css/                    # base.css, site.css, admin.css
│   ├── fonts/                  # Fraunces e Plus Jakarta Sans (auto-hospedadas)
│   ├── img/                    # logo, ícones, ilustrações, imagem Open Graph
│   └── js/                     # seed, utils, icons, content, site, legal, admin, admin-ui
│       └── vendor/supabase.js  # Supabase JS v2 (UMD, para o painel)
├── supabase/
│   └── schema.sql              # Tabelas, funções, RLS e bucket
├── scripts/
│   └── check.mjs               # Verificação automática de links, arquivos e sintaxe
└── SETUP.md / README.md
```

Para testar localmente, sirva a pasta com um servidor estático (não abra apenas com `file://`, pois módulos ES e o Supabase precisam de HTTP):

```bash
python3 -m http.server 8765
# Site: http://localhost:8765/
# Painel: http://localhost:8765/admin/
```

Antes de publicar, rode `node scripts/check.mjs` para verificar sintaxe, links internos e arquivos essenciais.
