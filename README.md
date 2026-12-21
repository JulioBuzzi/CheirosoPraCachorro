# Cheiroso pra Cachorro

Loja virtual, pet shop e agenda de banho e tosa do **Cheiroso pra Cachorro**, com área do cliente, painel administrativo e pagamento pelo Mercado Pago (Checkout Pro).

Idioma pt-BR, valores em reais (R$), fuso `America/Sao_Paulo`.

---

## 1. O que o sistema faz

**Site público**
- Página inicial: hero, diferenciais, categorias, produtos em destaque, serviços, depoimentos e chamada para agendamento.
- Loja: 9 categorias, busca, filtro por categoria e faixa de preço, ordenação, paginação e página do produto (galeria, estoque, produtos relacionados e botão de WhatsApp com mensagem pronta).
- Carrinho salvo no banco. Funciona sem login e é unido ao carrinho da conta quando o cliente entra. Tem quantidade, remoção, cupom e cálculo de frete por CEP.
- Checkout (exige login): retirada na loja ou entrega local. O **servidor recalcula tudo** (preço, promoção, cupom, frete e estoque) e não confia em nenhum valor vindo do navegador.
- Pagamento pelo Mercado Pago Checkout Pro (Pix, cartão e boleto, no ambiente do Mercado Pago), com as páginas "aprovado", "pendente", "recusado" e "pedido recebido".
- Serviços: Banho, Tosa completa, Tosa higiênica, Hidratação, Corte de unhas, Limpeza de ouvidos e Pacotes, cada um com preço, duração e portes atendidos.
- Agendamento real: horários livres calculados a partir do expediente, bloqueios, antecedência mínima, prazo máximo e capacidade por horário. Conflitos e pedidos simultâneos são barrados no servidor.
- Botão flutuante de WhatsApp em todas as páginas do site, com mensagem conforme a página (produto, serviço, pedido…). O número é configurado no painel.
- SEO: metadata por página, Open Graph (imagem gerada), `sitemap.xml` dinâmico, `robots.txt` (bloqueia indexação fora de produção), JSON-LD (PetStore e Product) e URLs amigáveis.

**Área do cliente** (`/conta`)
- Cadastro, login, recuperação de senha por e-mail, edição de perfil e endereço, e troca de senha.
- Histórico de pedidos com status, e cancelamento enquanto o pedido aguarda pagamento.
- Histórico de agendamentos, com cancelamento até X horas antes (configurável).
- Cada cliente só enxerga os próprios dados. A posse é conferida no servidor, em toda consulta.

**Painel administrativo** (`/admin`)
- Dashboard: faturamento do mês, pedidos, itens vendidos, agendamentos do dia e dos próximos dias, estoque baixo, últimas vendas e avisos de configuração pendente.
- Produtos (com upload de fotos), ajuste de estoque com histórico, categorias, serviços, pedidos (mudança de status com regras, notas internas, transações e "reconsultar no Mercado Pago"), agendamentos, horários e bloqueios, clientes, depoimentos, cupons, zonas de frete, pagamentos, usuários da equipe e configurações gerais.
- Perfis:
  - **Administrador** tem acesso total.
  - **Funcionário** cuida do dia a dia (pedidos, agendamentos, estoque, cadastro de produtos e serviços), mas **não** altera preços, cupons, frete, configurações nem usuários, e não vê pagamentos nem a auditoria. A trava vale no servidor, não só no menu.
- Toda ação administrativa importante é registrada em log de auditoria.

---

## 2. Tecnologias

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, PostgreSQL, Prisma 6, Zod 4, SDK oficial `mercadopago` 3, Argon2id (`@node-rs/argon2`) e Vitest.
Serviços externos opcionais: Supabase (Postgres e Storage) e Resend (e-mail).

---

## 3. Estrutura do projeto

```
prisma/
  schema.prisma          modelo de dados
  migrations/            migrations (inclui CHECK constraints de integridade)
  seed.ts                dados DEMONSTRATIVOS (produtos, serviços, horários)
scripts/create-admin.ts  criação segura do primeiro administrador
public/illustrations/    ilustrações originais (SVG) usadas no lugar de fotos
src/
  proxy.ts               CSP com nonce, headers de segurança, CSRF, proteção de rotas
  app/
    (site)/              páginas públicas e área do cliente
    admin/               painel administrativo
    api/                 rotas de API (auth, carrinho, checkout, agenda, admin, webhooks, cron, health)
  components/            componentes de interface
  lib/                   utilitários (env, dinheiro, datas, validação, logger)
  server/                regras de negócio (só rodam no servidor)
    auth/                senhas, sessões e permissões
    payments/            gateway do Mercado Pago, assinatura do webhook, sincronização
    pricing.ts           motor de preços (fonte da verdade dos valores)
    orders.ts            pedidos, reserva e liberação de estoque, expiração
    appointments.ts      disponibilidade e agendamentos
tests/                   testes automatizados (banco PostgreSQL real)
```

---

## 4. Instalação e execução local

Pré-requisitos: Node.js 22.12 ou mais recente (versão LTS; versões antigas quebram o Tailwind) e PostgreSQL 14 ou mais recente.

```bash
npm install
```

```bash
cp .env.example .env
```

Edite o `.env` e ajuste pelo menos `DATABASE_URL` e `DIRECT_URL`. Depois, crie as tabelas:

```bash
npm run db:deploy
```

Carregue os dados demonstrativos (opcional, mas recomendado para conhecer o sistema):

```bash
npm run db:seed
```

Crie o primeiro administrador (veja a seção 5):

```bash
npm run admin:create -- --email voce@exemplo.com --name "Seu Nome"
```

Inicie o servidor:

```bash
npm run dev
```

Acesse http://localhost:3000 e o painel em http://localhost:3000/admin.

Para rodar a versão de produção localmente: `npm run build` e depois `npm start`.

### Banco de dados

- Local: `DATABASE_URL` e `DIRECT_URL` podem ser iguais.
- Supabase: em `DATABASE_URL` use a *Transaction pooler* (porta 6543, com `?pgbouncer=true`). Em `DIRECT_URL` use a conexão direta ou *Session* (porta 5432). As migrations usam a `DIRECT_URL`.
- Para criar novas migrations em desenvolvimento: `npm run db:migrate`.

---

## 5. Criação do administrador

Não existe nenhuma senha de administrador fixa no código. O primeiro admin é criado por linha de comando, por quem tem acesso ao servidor e ao banco:

```bash
npm run admin:create -- --email dono@seudominio.com.br --name "Nome do Dono"
```

- A senha é pedida no terminal, sem aparecer na tela. Ela precisa ter no mínimo 12 caracteres, com maiúscula, minúscula e número.
- Se o e-mail já tiver conta de cliente, a conta é promovida a administrador.
- Se já existir um administrador, o script recusa (use `--force` só se souber o que está fazendo).
- Em ambientes sem terminal interativo, dá para usar as variáveis `ADMIN_EMAIL`, `ADMIN_NAME` e `ADMIN_PASSWORD` só durante a execução do comando, sem gravá-las em arquivo.

Os demais usuários (administradores e funcionários) são criados pelo painel, em **Usuários**. O sistema não deixa remover o último administrador nem rebaixar a si mesmo.

---

## 6. Mercado Pago

### 6.1 Credenciais

1. Acesse https://www.mercadopago.com.br/developers/panel/app e crie uma aplicação do tipo **Checkout Pro**.
2. Copie o **Access Token de teste** para `MERCADOPAGO_TEST_ACCESS_TOKEN` e o **Access Token de produção** para `MERCADOPAGO_PROD_ACCESS_TOKEN`.
3. `MERCADOPAGO_MODE=test` usa o token de teste e `production` usa o de produção. Com `APP_ENV=production`, o sistema **recusa iniciar** em modo `test`.
4. O Access Token fica só no servidor. Nenhuma variável secreta usa o prefixo `NEXT_PUBLIC_`. A Public Key não é necessária: no Checkout Pro o cliente paga na página do próprio Mercado Pago, e o sistema **não recebe nem guarda dados de cartão**.

### 6.2 Webhook (obrigatório)

1. No painel da aplicação, em **Webhooks**, cadastre a URL `https://SEU-DOMINIO/api/webhooks/mercadopago` e marque o evento **Pagamentos**.
2. Copie a **assinatura secreta** gerada para `MERCADOPAGO_WEBHOOK_SECRET`.

O que o webhook faz:
- Confere a assinatura `x-signature` (HMAC-SHA256) e recusa notificações sem assinatura ou com assinatura inválida (resposta 401).
- **Não confia no conteúdo da notificação**: consulta o pagamento direto na API do Mercado Pago, pelo Access Token.
- Confere se o valor e a moeda batem com o pedido. Se não baterem, o pedido não é marcado como pago.
- É idempotente: notificações repetidas são ignoradas e o pedido é travado no banco durante a atualização.
- Trata os status aprovado, pendente, em análise, recusado, cancelado, estornado e chargeback. Um pagamento aprovado nunca volta a "pendente". Um estorno marca o pedido como reembolsado.
- O retorno do navegador (página "aprovado") **nunca** marca o pedido como pago: a página apenas pede ao servidor que reconsulte o Mercado Pago e mostra o status registrado no banco.

### 6.3 Estoque e expiração

- O estoque é reservado no momento em que o pedido é criado, com atualização atômica que impede vender além do disponível, mesmo com compras simultâneas.
- Pedidos não pagos expiram em `orderExpirationMinutes` (padrão: 120 minutos, configurável). A expiração devolve o estoque e o uso do cupom.
- A expiração roda pela tarefa `/api/cron/maintenance` (uma vez por dia na Vercel Hobby, pelo `vercel.json`). Ela também roda a cada novo checkout e a cada acesso ao dashboard do painel.
- Se um pagamento for aprovado depois que o pedido expirou, o sistema tenta reservar o estoque de novo. Se não houver estoque, o pedido fica marcado para revisão manual no painel.

### 6.4 Como testar pagamentos

> O Mercado Pago **não** foi testado contra a API real neste desenvolvimento, porque não havia credenciais disponíveis. Toda a lógica (webhook, assinatura, idempotência, valores, estoque) foi testada com testes automatizados que simulam o gateway. Faça o roteiro abaixo antes de publicar.

1. Use `MERCADOPAGO_MODE=test` e as credenciais de teste.
2. Para o webhook chegar até a sua máquina, a URL precisa ser pública e HTTPS: publique um ambiente de teste na Vercel (*Preview*) ou use um túnel (ngrok, Cloudflare Tunnel) e ajuste `APP_URL`.
3. Em **Contas de teste**, no painel do desenvolvedor, crie um usuário comprador de teste e faça a compra logado com ele.
4. Use os cartões de teste do Mercado Pago (https://www.mercadopago.com.br/developers/pt/docs/checkout-pro/additional-content/your-integrations/test/cards). O **nome do titular** define o resultado: `APRO` para aprovado, `OTHE` para recusado, `CONT` para pendente.
5. Confira no painel `/admin/pedidos` que o status mudou sozinho e, em `/admin/pagamentos`, a transação registrada.
6. Na tela de Webhooks do Mercado Pago, dá para "simular" uma notificação e ver se a resposta foi 200.

---

## 7. WhatsApp

Em **/admin/configuracoes**, preencha o número com DDI e DDD, só com números (exemplo: `5511999999999`). Enquanto o número estiver vazio, o botão flutuante e os links de WhatsApp não aparecem, para não existir botão quebrado.

---

## 8. Frete

O sistema **não inventa preços de frete**. Você cadastra em **/admin/frete** as zonas de entrega local, por faixa de CEP, com valor, prazo e, se quiser, frete grátis acima de um valor. Um CEP fora das zonas cadastradas não pode escolher entrega, só retirada. Retirada e entrega podem ser ligadas ou desligadas em Configurações. O cálculo fica isolado em `src/server/shipping.ts`, pronto para uma futura integração com Correios ou transportadoras.

---

## 9. Publicação (Vercel + Supabase)

1. **Banco**: crie um projeto no Supabase (região São Paulo) e pegue as URLs *Transaction pooler* (`DATABASE_URL`) e *Direct/Session* (`DIRECT_URL`).
2. **Storage**: no Supabase, crie o bucket **público** `produtos` e preencha `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` (a service role key fica só no servidor). Sem isso, o upload de fotos é desativado em produção.
3. **Vercel**: importe o repositório e cadastre todas as variáveis do `.env.example` em *Settings → Environment Variables*, separando *Production* e *Preview* (Preview com credenciais de teste do Mercado Pago e `APP_ENV=staging`). O `vercel.json` já define a região `gru1`, o build (que roda `prisma migrate deploy`) e a tarefa diária.
4. **Produção** exige `APP_ENV=production`, `MERCADOPAGO_MODE=production` e `APP_URL` em HTTPS. O sistema confere isso ao iniciar.
5. **Domínio**: adicione o domínio em *Settings → Domains* e aponte o DNS. O HTTPS é automático, e o sistema envia HSTS em produção.
6. **Primeiro admin**: rode o `npm run admin:create` uma única vez, da sua máquina, com `DIRECT_URL` e `DATABASE_URL` apontando para o banco de produção, exportadas só no terminal.
7. **Dados demonstrativos**: o `npm run db:seed` é opcional. Em produção, prefira cadastrar os produtos reais pelo painel, ou apague/desative os produtos `DEMO-*` e os depoimentos marcados como demonstrativos.
8. **E-mail**: crie uma conta no Resend, verifique o domínio e preencha `RESEND_API_KEY` e `MAIL_FROM`. Sem isso, a recuperação de senha não envia e-mail em produção.
9. **Backups**: o Supabase faz backup diário nos planos pagos. Para Point-in-Time Recovery, ative o add-on PITR. Também dá para agendar um `pg_dump` externo.
10. **Monitoramento**: `GET /api/health` responde se a aplicação e o banco estão ok (use em UptimeRobot, Better Stack etc.). Os logs ficam na Vercel, sem senhas, tokens nem dados de cartão.

### Rotação de segredos

- **Access Token do Mercado Pago**: gere um novo no painel, atualize na Vercel e faça redeploy.
- **Assinatura do webhook**: gere outra no painel do Mercado Pago e atualize `MERCADOPAGO_WEBHOOK_SECRET` em seguida.
- **CRON_SECRET, Resend e Supabase**: troque o valor e faça redeploy.
- **Sessões**: as sessões são tokens aleatórios guardados como hash no banco, sem chave de assinatura para rotacionar. Para derrubar todas as sessões, apague as linhas da tabela `Session`. A troca de senha já encerra as sessões do usuário.

---

## 10. Variáveis de ambiente

| Variável | Obrigatória | Descrição |
|---|---|---|
| `DATABASE_URL` | sim | Conexão PostgreSQL usada pela aplicação (pooler no Supabase) |
| `DIRECT_URL` | sim | Conexão direta, usada pelas migrations |
| `APP_URL` | sim | URL pública, sem barra final (HTTPS em produção) |
| `APP_ENV` | sim | `development`, `test`, `staging` ou `production` |
| `MERCADOPAGO_MODE` | sim | `test` ou `production` |
| `MERCADOPAGO_TEST_ACCESS_TOKEN` | para pagar em teste | Access Token de teste |
| `MERCADOPAGO_PROD_ACCESS_TOKEN` | para pagar em produção | Access Token de produção |
| `MERCADOPAGO_WEBHOOK_SECRET` | sim, para receber pagamentos | Assinatura secreta do webhook |
| `MERCADOPAGO_STATEMENT_DESCRIPTOR` | não | Nome na fatura do cartão |
| `CRON_SECRET` | recomendado | Protege `/api/cron/maintenance` |
| `RESEND_API_KEY`, `MAIL_FROM` | para enviar e-mails | Envio da recuperação de senha |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` | para upload em produção | Fotos dos produtos e serviços |

Sem credenciais do Mercado Pago, o botão de pagar fica desativado e a API responde 503 com uma explicação. Nenhum pagamento é simulado.

---

## 11. Segurança implementada

- Senhas com Argon2id. Sessão com token aleatório em cookie `HttpOnly`, `Secure` (em produção) e `SameSite=Lax`, guardado como hash no banco, com expiração deslizante de 7 dias.
- Bloqueio após 5 senhas erradas (15 minutos) e limite de requisições (rate limit) em login, cadastro, recuperação de senha, checkout, agendamento e upload. Contas inexistentes respondem no mesmo tempo, para não revelar quais e-mails existem.
- Controle de acesso no servidor em toda rota (perfil + permissão), com proteção contra IDOR (o dono do registro é conferido em todas as consultas).
- Proteção CSRF pela verificação de Origin e `Sec-Fetch-Site`, mais cookies SameSite.
- CSP com nonce por requisição e `strict-dynamic`, além de HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy` e `Permissions-Policy`. O CORS não é aberto: a API aceita apenas a mesma origem.
- Validação com Zod em todas as entradas. Consultas só pelo Prisma (parametrizadas). O React escapa toda a saída.
- Uploads aceitam só JPG, PNG ou WebP, conferidos pelo conteúdo do arquivo (não pela extensão), com limite de 2 MB. SVG não é aceito.
- Logs com remoção automática de senhas, tokens, cookies, CPF e dados de cartão.
- Proteção contra redirecionamento aberto no login. `.env` fora do Git. `npm audit` sem vulnerabilidades conhecidas.

---

## 12. Testes

```bash
npm test
```

```bash
npm run typecheck
```

Os testes usam um banco PostgreSQL real separado (`cheiroso_test`, criado e migrado automaticamente a partir do `DATABASE_URL`) e apagam os dados antes de cada teste.

**Resultado na entrega: 66 testes, todos passando**, cobrindo:
- Cadastro, login, bloqueio por senhas erradas, recuperação de senha e sessões.
- Permissões de administrador e funcionário, último admin e proteção de rotas (proxy).
- Produtos, estoque, carrinho (incluindo a união de carrinhos), preços, promoções, cupons e frete.
- Checkout com compras simultâneas do último item, cupom com uso limitado sob concorrência e falha do Mercado Pago (desfaz tudo).
- Webhooks: assinatura, idempotência, sincronizações simultâneas, valor divergente, pendente, recusado, aprovação tardia e estorno.
- Pedidos: IDOR, cancelamento e transições de status.
- Agendamentos: horários, conflito, duplicidade, 5 pedidos simultâneos no mesmo horário, capacidade, dia fechado, horário passado, antecedência, bloqueio, porte e regras de cancelamento.
- Segurança: CSRF, CSP, headers, redirecionamento seguro, validação de imagem, configurações, remoção de dados sensíveis dos logs e rate limit concorrente.

Também foram feitos, durante o desenvolvimento, testes de navegador (Playwright/Chromium) em desktop, iPhone SE e Galaxy S9+ (fluxo completo de compra até o checkout, agendamento, painel admin e funcionário barrado), além de verificação de acessibilidade WCAG 2 A/AA (axe) nas páginas públicas e do painel. O build de produção também foi conferido.

---

## 13. Informações que o dono precisa definir

Tudo o que hoje é **demonstrativo** está marcado como tal no site e pode ser trocado pelo painel:

- [ ] Produtos reais (nome, foto, preço, estoque, SKU). Os 20 produtos `DEMO-*` são exemplos.
- [ ] Preços, durações e portes reais dos serviços (hoje: "a partir de", demonstrativo).
- [ ] Horário de funcionamento real, intervalo entre horários e quantos atendimentos simultâneos.
- [ ] Regras de cancelamento (antecedência) e de expiração de pedidos.
- [ ] Zonas e valores de entrega local (nenhuma está cadastrada).
- [ ] Número de WhatsApp, e-mail de contato, endereço, horário e Instagram (em Configurações). CNPJ e telefone fixo ainda não têm campo próprio.
- [ ] Depoimentos reais de clientes (os atuais são demonstrativos e aparecem identificados).
- [ ] Credenciais do Mercado Pago (teste e produção) e a assinatura do webhook.
- [ ] Domínio, conta no Resend e projeto no Supabase.
- [ ] Textos de política de privacidade, trocas e devoluções e termos de uso (exigência do CDC e da LGPD). **O sistema ainda não tem essas páginas**, porque dependem de informações jurídicas da empresa.
- [ ] Fotos reais (hoje o site usa ilustrações originais em SVG).

---

## 14. Limitações conhecidas

- Mercado Pago não testado contra a API real (veja 6.4).
- O agendamento usa o fuso fixo -03:00, já que o Brasil não tem horário de verão desde 2019.
- Com capacidade maior que 1 por horário, a contagem de vagas é conservadora: atendimentos longos ocupam uma vaga em todos os horários que atravessam.
- Na Vercel Hobby a tarefa agendada roda uma vez por dia. A expiração de pedidos também acontece no checkout e no dashboard do painel.
- Ainda não há cálculo automático de frete pelos Correios nem integração com transportadoras.
