# 💳 Payment Gateway API

Sistema gerenciador de pagamentos **multi-gateway** desenvolvido com **AdonisJS 5 (Node.js)**. Suporta Stripe como gateway principal e Mercado Pago como fallback automático, com controle de acesso por roles (RBAC), TDD com Japa e containerização completa com Docker.

---

## Índice

- [Requisitos](#-requisitos)
- [Tecnologias](#-tecnologias)
- [Arquitetura](#-arquitetura)
- [Instalação e execução](#-instalação-e-execução)
- [Variáveis de ambiente](#-variáveis-de-ambiente)
- [Banco de dados](#-banco-de-dados)
- [Roles e permissões](#-roles-e-permissões)
- [Rotas da API](#-rotas-da-api)
- [Webhooks](#-webhooks)
- [Lógica multi-gateway](#-lógica-multi-gateway)
- [Como adicionar um novo gateway](#-como-adicionar-um-novo-gateway)
- [Testes](#-testes)
- [Estrutura do projeto](#-estrutura-do-projeto)
- [Usuários padrão](#-usuários-padrão-após-seed)
- [Segurança](#-segurança)
- [Comandos úteis](#-comandos-úteis)

---

## 📋 Requisitos

- **Docker** e **Docker Compose** v2+
- **Node.js** 20+
- **npm** 9+

---

## 🛠 Tecnologias

| Tecnologia                   | Versão    | Finalidade                            |
| ---------------------------- | --------- | ------------------------------------- |
| AdonisJS                     | 5.x       | Framework principal                   |
| Lucid ORM                    | 18.x      | Gerenciamento do banco de dados       |
| MySQL                        | 8.0       | Banco de dados relacional             |
| Stripe SDK                   | 14.x      | Gateway 1 (prioridade 1)              |
| MercadoPago SDK              | 2.x       | Gateway 2 (fallback, prioridade 2)    |
| `@adonisjs/auth`             | 8.x       | Autenticação stateless via API tokens |
| `@adonisjs/bouncer`          | 2.x       | Autorização e controle de acesso      |
| Japa + `@japa/preset-adonis` | 3.x / 2.x | Testes (TDD)                          |
| Docker Compose               | v2        | Orquestração dos serviços             |

---

## 🏗 Arquitetura

```
┌──────────────────────────────────────────────────────────────────┐
│                         AdonisJS API                              │
│                                                                  │
│  start/routes.ts                                                 │
│       ↓                                                          │
│  app/Middleware  →  app/Controllers  →  app/Services             │
│                                              ↓                   │
│                                       GatewayManager             │
│                                    ┌─────────┴──────────┐        │
│                              StripeService    MercadoPagoService  │
│                                              ↓                   │
│                                         Lucid ORM                │
│                                              ↓                   │
│                                           MySQL                  │
└──────────────────────────────────────────────────────────────────┘
          ↑ POST /webhooks/stripe      ↑ POST /webhooks/mercadopago
     Stripe Dashboard            Painel Mercado Pago
```

### Fluxo de cobrança com fallback

```
POST /api/v1/purchase
        ↓
   GatewayManager
        ↓
   Stripe (priority=1) ──✅ sucesso──→ Salva transação → 201
        ↓ falha
   MercadoPago (priority=2) ──✅ sucesso──→ Salva transação → 201
        ↓ falha
   422 Unprocessable — All gateways failed
```

---

## 🚀 Instalação e execução

### 🐳 Com Docker (recomendado)

```bash
# 1. Clone o repositório
git clone <repo-url>
cd payment-gateway

# 2. Configure as variáveis de ambiente
cp .env.example .env
# Edite o .env com suas chaves do Stripe e Mercado Pago
# e gere o APP_KEY:
node ace generate:key

# 3. Suba todos os serviços (app + mysql + mysql_test)
docker compose up -d

# 4. Execute as migrations
docker compose exec app node ace migration:run

# 5. Popule o banco com dados iniciais
docker compose exec app node ace db:seed
```

API disponível em: **http://localhost:3333**

---

### 💻 Sem Docker (local)

```bash
# Pré-requisito: MySQL 8.0 rodando localmente

# 1. Instale as dependências
npm install

# 2. Configure o ambiente
cp .env.example .env
# Ajuste MYSQL_HOST=127.0.0.1 e demais credenciais

# 3. Gere o APP_KEY
node ace generate:key

# 4. Execute as migrations e seed
node ace migration:run
node ace db:seed

# 5. Inicie o servidor
node ace serve --watch
```

---

### 🏭 Modo produção (Docker)

```bash
# Usa o stage `runner` do Dockerfile (multi-stage build otimizado)
docker compose --profile prod up -d
```

---

## 🔑 Variáveis de ambiente

Copie `.env.example` para `.env` e preencha:

| Variável                | Obrigatória | Descrição                                          |
| ----------------------- | :---------: | -------------------------------------------------- |
| `APP_KEY`               |     ✅      | Chave secreta — gerar com `node ace generate:key`  |
| `PORT`                  |             | Porta da aplicação (padrão: `3333`)                |
| `NODE_ENV`              |             | `development` ou `production`                      |
| `MYSQL_HOST`            |     ✅      | `127.0.0.1` (local) ou `mysql` (Docker)            |
| `MYSQL_PORT`            |     ✅      | Padrão: `3306`                                     |
| `MYSQL_USER`            |     ✅      | Usuário do banco                                   |
| `MYSQL_PASSWORD`        |     ✅      | Senha do banco                                     |
| `MYSQL_DB_NAME`         |     ✅      | Nome do banco                                      |
| `STRIPE_SECRET_KEY`     |     ✅      | `sk_test_...` (sandbox) · `sk_live_...` (produção) |
| `STRIPE_WEBHOOK_SECRET` |     ✅      | `whsec_...` — gerado no Dashboard Stripe           |
| `MP_ACCESS_TOKEN`       |     ✅      | `TEST-...` (sandbox) · `APP_USR-...` (produção)    |
| `MP_WEBHOOK_SECRET`     |             | Chave HMAC para validar webhooks do MP             |
| `MP_NOTIFICATION_URL`   |             | URL pública para notificações do MP                |

---

## 🗄 Banco de dados

### Diagrama de entidades

```
users
  id · name · email · password · role (ADMIN|MANAGER|FINANCE|USER)

gateways
  id · name · slug · is_active · priority

clients
  id · name · email

products
  id · name · amount (centavos) · is_active

transactions
  id · client_id (FK) · gateway_id (FK)
     · external_id · status (pending|paid|refunded|failed)
     · amount · card_last_numbers

transaction_products  [pivot]
  id · transaction_id (FK) · product_id (FK) · quantity · unit_amount

webhook_logs
  id · gateway · event_type · payload · created_at
```

### Executar migrations

```bash
node ace migration:run        # executa todas as pendentes
node ace migration:rollback   # reverte o último batch
node ace migration:status     # exibe o estado atual
```

---

## 🔐 Roles e permissões

| Recurso                                |  ADMIN  | MANAGER | FINANCE |  USER   |
| -------------------------------------- | :-----: | :-----: | :-----: | :-----: |
| Gerenciar gateways (toggle/prioridade) |   ✅    |   ❌    |   ❌    |   ❌    |
| CRUD de usuários                       |   ✅    |   ✅    |   ❌    |   ❌    |
| CRUD de produtos                       |   ✅    |   ✅    |   ✅    |   ❌    |
| Listar clientes                        |   ✅    |   ✅    |   ✅    |   ✅    |
| Listar / ver transações                |   ✅    |   ✅    |   ✅    |   ✅    |
| Realizar reembolso                     |   ✅    |   ❌    |   ✅    |   ❌    |
| Realizar compra                        | público | público | público | público |

> **ADMIN** tem acesso irrestrito independentemente das demais permissões.

---

## 🛣 Rotas da API

**Base URL:** `http://localhost:3333/api/v1`

Rotas privadas exigem o header:

```
Authorization: Bearer <token>
```

---

### 🔓 Públicas

| Método | Rota        | Descrição                  |
| ------ | ----------- | -------------------------- |
| `POST` | `/login`    | Autenticar e receber token |
| `POST` | `/purchase` | Realizar uma compra        |

**Body — login:**

```json
{
  "email": "admin@payment.com",
  "password": "Admin@123456"
}
```

**Resposta — login (200):**

```json
{
  "message": "Login successful",
  "token": "oat_xxx",
  "user": {
    "id": 1,
    "name": "Admin User",
    "email": "admin@payment.com",
    "role": "ADMIN"
  }
}
```

**Body — compra:**

```json
{
  "client": { "name": "João Silva", "email": "joao@email.com" },
  "card": { "number": "4242424242424242", "cvv": "123" },
  "items": [
    { "product_id": 1, "quantity": 2 },
    { "product_id": 2, "quantity": 1 }
  ]
}
```

> O total da compra é sempre calculado no backend com base nos preços cadastrados dos produtos.

**Resposta — compra (201):**

```json
{
  "id": 1,
  "status": "paid",
  "amount": 22970,
  "gateway": "Stripe",
  "client": { "id": 1, "name": "João Silva", "email": "joao@email.com" },
  "products": [...],
  "cardLastNumbers": "4242",
  "createdAt": "2024-01-01T00:00:00.000Z"
}
```

---

### 🔒 Auth

| Método | Rota      | Descrição                    |
| ------ | --------- | ---------------------------- |
| `POST` | `/logout` | Revogar token atual          |
| `GET`  | `/me`     | Dados do usuário autenticado |

---

### 🔒 Gateways `[ADMIN]`

| Método  | Rota                     | Descrição                       |
| ------- | ------------------------ | ------------------------------- |
| `GET`   | `/gateways`              | Lista todos os gateways         |
| `PATCH` | `/gateways/:id/toggle`   | Ativa ou desativa o gateway     |
| `PATCH` | `/gateways/:id/priority` | Altera a prioridade de execução |

**Body — priority:**

```json
{ "priority": 1 }
```

---

### 🔒 Usuários `[ADMIN, MANAGER]`

| Método   | Rota         | Descrição               |
| -------- | ------------ | ----------------------- |
| `GET`    | `/users`     | Lista todos os usuários |
| `GET`    | `/users/:id` | Detalhe de um usuário   |
| `POST`   | `/users`     | Cria um novo usuário    |
| `PUT`    | `/users/:id` | Atualiza um usuário     |
| `DELETE` | `/users/:id` | Remove um usuário       |

**Body — criar usuário:**

```json
{
  "name": "Novo Usuário",
  "email": "novo@email.com",
  "password": "Senha@123456",
  "role": "FINANCE"
}
```

> Roles disponíveis: `ADMIN` · `MANAGER` · `FINANCE` · `USER`

---

### 🔒 Produtos `[ADMIN, MANAGER, FINANCE]`

| Método   | Rota            | Descrição                      |
| -------- | --------------- | ------------------------------ |
| `GET`    | `/products`     | Lista produtos ativos          |
| `GET`    | `/products/:id` | Detalhe de um produto          |
| `POST`   | `/products`     | Cria um produto                |
| `PUT`    | `/products/:id` | Atualiza um produto            |
| `DELETE` | `/products/:id` | Desativa produto (soft delete) |

**Body — criar produto:**

```json
{ "name": "Plano Pro", "amount": 9990 }
```

> `amount` em **centavos** — ex: `9990` = R$ 99,90

---

### 🔒 Clientes `[autenticado]`

| Método | Rota           | Descrição                                  |
| ------ | -------------- | ------------------------------------------ |
| `GET`  | `/clients`     | Lista todos os clientes                    |
| `GET`  | `/clients/:id` | Detalhes do cliente + histórico de compras |

---

### 🔒 Transações `[autenticado]`

| Método | Rota                       | Descrição                    |
| ------ | -------------------------- | ---------------------------- |
| `GET`  | `/transactions`            | Lista todas as transações    |
| `GET`  | `/transactions/:id`        | Detalhes de uma transação    |
| `POST` | `/transactions/:id/refund` | Reembolso `[ADMIN, FINANCE]` |

---

## 🔔 Webhooks

Rotas **públicas** que recebem eventos assíncronos dos gateways. Todos os eventos recebidos são registrados na tabela `webhook_logs`.

| Método | Rota                    | Gateway      |
| ------ | ----------------------- | ------------ |
| `POST` | `/webhooks/stripe`      | Stripe       |
| `POST` | `/webhooks/mercadopago` | Mercado Pago |

### Stripe

Configure o endpoint em: `https://dashboard.stripe.com/webhooks`

| Evento recebido                 | Ação no banco         |
| ------------------------------- | --------------------- |
| `payment_intent.succeeded`      | `status` → `paid`     |
| `payment_intent.payment_failed` | `status` → `failed`   |
| `charge.refunded`               | `status` → `refunded` |

Testar localmente:

```bash
stripe listen --forward-to localhost:3333/webhooks/stripe
```

### Mercado Pago

Configure em: `https://www.mercadopago.com.br/developers/panel/notifications`

Suporta dois formatos de notificação:

- **Webhooks v2** (recomendado): body JSON `{ type, action, data: { id } }`
- **IPN legado**: query params `?topic=payment&id=XXX`

Testar localmente:

```bash
ngrok http 3333
# Configure https://xxxx.ngrok.io/webhooks/mercadopago no painel do MP
```

---

## ⚙️ Lógica multi-gateway

O `GatewayManager` (`app/Services/GatewayManager.ts`) orquestra o fallback:

1. Consulta gateways **ativos** no banco, ordenados por **prioridade asc**
2. Itera sobre cada gateway e tenta processar o pagamento
3. Em caso de **sucesso**, retorna imediatamente
4. Em caso de **falha**, loga o erro e tenta o próximo
5. Se **todos** falharem, lança erro 422 com o resumo das falhas

A prioridade é dinâmica — alterável via `PATCH /gateways/:id/priority` sem reiniciar a aplicação.

---

## ➕ Como adicionar um novo gateway

**1. Crie o service** implementando `IGatewayService` (`contracts/IGatewayService.ts`):

```typescript
// app/Services/Gateways/PaypalService.ts
import {
  IGatewayService,
  GatewayPaymentPayload,
  GatewayPaymentResponse,
  GatewayRefundResponse,
} from "Contracts/IGatewayService";

export default class PaypalService implements IGatewayService {
  public readonly slug = "paypal";

  public async charge(
    payload: GatewayPaymentPayload,
  ): Promise<GatewayPaymentResponse> {
    // sua implementação
    return { externalId: "...", status: "approved", cardLastNumbers: "1234" };
  }

  public async refund(externalId: string): Promise<GatewayRefundResponse> {
    // sua implementação
    return { success: true };
  }
}
```

**2. Registre no `GatewayManager`:**

```typescript
// app/Services/GatewayManager.ts
import PaypalService from './Gateways/PaypalService'

private registry = new Map([
  ['stripe',      new StripeService()],
  ['mercadopago', new MercadoPagoService()],
  ['paypal',      new PaypalService()],  // ← adicionar aqui
])
```

**3. Insira no banco:**

```sql
INSERT INTO gateways (name, slug, is_active, priority)
VALUES ('PayPal', 'paypal', true, 3);
```

**4. Adicione as variáveis de ambiente** necessárias no `.env` e no `docker-compose.yml`.

---

## 🧪 Testes

> ⚠️ **Importante:** Veja o guia completo em [`docker/TESTING.md`](docker/TESTING.md) para troubleshooting e detalhes.

### Executar testes

```bash
# Com Docker (recomendado) — setup automático
docker compose exec app bash docker/scripts/test.sh

# Com Docker — comando manual
docker compose exec app NODE_ENV=test node ace test

# Local
NODE_ENV=test node ace test

# Watch mode
NODE_ENV=test node ace test --watch
```

### Apenas uma suite

```bash
# Apenas testes unitários
docker compose exec app NODE_ENV=test node ace test --suites unit

# Apenas testes funcionais
docker compose exec app NODE_ENV=test node ace test --suites functional
```

### Diagnosticar problemas

Se os testes não funcionarem:

```bash
docker compose exec app bash docker/scripts/diagnose.sh
```

### Cobertura de testes

| Arquivo                       | Tipo       | Cenários cobertos                                                         |
| ----------------------------- | ---------- | ------------------------------------------------------------------------- |
| `auth.spec.ts`                | Functional | Login válido, credenciais inválidas, validação de campos                  |
| `products.spec.ts`            | Functional | CRUD por role, validação de `amount`, acesso negado                       |
| `transactions.spec.ts`        | Functional | Listagem, RBAC no reembolso                                               |
| `webhooks.spec.ts`            | Functional | Validação de assinatura, formatos IPN/v2, proteção de regressão de status |
| `gateway_manager.spec.ts`     | Unit       | Fallback automático, gateway inativo, falha total, reembolso por slug     |
| `stripe_service.spec.ts`      | Unit       | Charge, recusa de cartão, status inválido, refund                         |
| `mercadopago_service.spec.ts` | Unit       | Charge, conversão centavos→reais, tokenização, rejected, refund           |

---

## 📁 Estrutura do projeto

```
payment-gateway/
│
├── app/
│   ├── Controllers/
│   │   └── Http/
│   │       ├── AuthController.ts
│   │       ├── ClientsController.ts
│   │       ├── GatewaysController.ts
│   │       ├── MercadoPagoWebhookController.ts
│   │       ├── ProductsController.ts
│   │       ├── StripeWebhookController.ts
│   │       ├── TransactionsController.ts
│   │       └── UsersController.ts
│   │
│   ├── Middleware/
│   │   └── RoleMiddleware.ts
│   │
│   ├── Models/
│   │   ├── Client.ts
│   │   ├── Gateway.ts
│   │   ├── Product.ts
│   │   ├── Transaction.ts
│   │   ├── User.ts
│   │   └── WebhookLog.ts
│   │
│   └── Services/
│       ├── GatewayManager.ts          ← orquestra fallback entre gateways
│       ├── PaymentService.ts          ← lógica de negócio de compras
│       └── Gateways/
│           ├── StripeService.ts       ← Gateway 1 (priority=1)
│           └── MercadoPagoService.ts  ← Gateway 2 (priority=2, fallback)
│
├── commands/
│   └── index.ts                       ← comandos Ace customizados
│
├── contracts/
│   ├── auth.ts                        ← tipagem do guard 'api' e provider 'user'
│   └── IGatewayService.ts             ← interface contrato para novos gateways
│
├── database/
│   ├── migrations/
│   │   ├── 1700000001_users.ts
│   │   ├── 1700000002_gateways.ts
│   │   ├── 1700000003_clients.ts
│   │   ├── 1700000004_products.ts
│   │   ├── 1700000005_transactions.ts
│   │   ├── 1700000006_transaction_products.ts
│   │   └── 1700000007_webhook_logs.ts
│   └── seeders/
│       └── InitialDataSeeder.ts
│
├── providers/
│   └── AppProvider.ts                 ← provider de inicialização da aplicação
│
├── start/
│   ├── bouncer.ts                     ← políticas de autorização
│   ├── kernel.ts                      ← registro de middlewares nomeados
│   └── routes.ts                      ← definição de todas as rotas
│
├── tests/
│   ├── functional/
│   │   ├── auth.spec.ts
│   │   ├── products.spec.ts
│   │   ├── transactions.spec.ts
│   │   └── webhooks.spec.ts
│   ├── unit/
│   │   ├── gateway_manager.spec.ts
│   │   ├── mercadopago_service.spec.ts
│   │   └── stripe_service.spec.ts
│   └── bootstrap.ts
│
├── docker/
│   └── mysql/
│       └── init.sql                   ← cria bancos principal e de teste
│
├── .dockerignore
├── .env.example
├── ace                                ← CLI do AdonisJS
├── ace-manifest.json
├── docker-compose.yml
├── Dockerfile                         ← multi-stage: development / builder / runner
├── env.ts                             ← validação e tipagem das variáveis de ambiente
├── package.json
├── server.ts                          ← entrypoint HTTP
├── test.ts                            ← entrypoint dos testes
└── tsconfig.json
```

---

## 👤 Usuários padrão (após seed)

| Email               | Senha          | Role    |
| ------------------- | -------------- | ------- |
| admin@payment.com   | Admin@123456   | ADMIN   |
| manager@payment.com | Manager@123456 | MANAGER |
| finance@payment.com | Finance@123456 | FINANCE |
| user@payment.com    | User@123456    | USER    |

---

## 🔒 Segurança

- Senhas armazenadas com **bcrypt** via `@adonisjs/auth`
- Números completos de cartão **nunca armazenados** — apenas os últimos 4 dígitos
- Chaves dos gateways exclusivamente em **variáveis de ambiente**
- Webhooks validados via **HMAC-SHA256** (Stripe e Mercado Pago)
- Tokens de API com expiração de **7 dias**
- Proteção contra **regressão de status** (ex: `refunded` não pode voltar a `paid`)
- Variáveis obrigatórias validadas em startup via `env.ts`

---

## 🧰 Comandos úteis

```bash
# Instalar dependências
npm install

# Gerar APP_KEY
node ace generate:key

# Migrations
node ace migration:run
node ace migration:rollback
node ace migration:status

# Seed
node ace db:seed

# Testes
node ace test
node ace test --watch

# Build de produção
node ace build --production

# Docker — desenvolvimento
docker compose up -d
docker compose exec app node ace migration:run
docker compose exec app node ace db:seed
docker compose exec app node ace test
docker compose logs -f app
docker compose down

# Docker — produção
docker compose --profile prod up -d

# Rebuild após mudança de dependências
docker compose build --no-cache app

# Stripe — testar webhooks localmente
stripe listen --forward-to localhost:3333/webhooks/stripe
```
