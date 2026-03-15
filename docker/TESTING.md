# Testing Guide — Payment Gateway

## Problema

Quando você executa `docker compose exec app node ace test`, os testes não estão sendo executados corretamente porque:

1. ❌ O `.env.test` tinha `NODE_ENV=development` (deveria ser `test`)
2. ❌ A configuração de banco de dados não diferencia entre desenvolvimento e testes
3. ❌ A conexão com `mysql_test` não estava configurada
4. ❌ Faltava um script de setup para preparar o ambiente de testes

## Solução

### ✅ Configurações Corrigidas

1. **`.env.test`** — Atualizado com:
   - `NODE_ENV=test` (era `development`)
   - `MYSQL_HOST=mysql_test` (era `127.0.0.1`)
   - `MYSQL_DB_NAME=payment_gateway_test` (era `payment_gateway`)

2. **`config/database.ts`** — Agora detecta ambiente de teste:

   ```ts
   port: Env.get("MYSQL_PORT", Env.get("NODE_ENV") === "test" ? 3307 : 3306),
   database: Env.get("MYSQL_DB_NAME", Env.get("NODE_ENV") === "test" ? "payment_gateway_test" : "payment_gateway"),
   ```

3. **`docker-compose.yml`** — Adicionada dependência do `mysql_test` no serviço `app`

### 📋 Como Executar os Testes

#### Opção 1: Script Helper (Recomendado)

```bash
# Executar testes com setup automático
docker compose exec app bash docker/scripts/test.sh

# Executar testes em watch mode
docker compose exec app bash docker/scripts/test.sh --watch
```

#### Opção 2: Comando Manual

```bash
# 1. Entrar no container
docker compose exec app bash

# 2. Rodar migrações de teste (uma única vez)
NODE_ENV=test node ace migration:run --force

# 3. Executar testes
NODE_ENV=test node ace test

# 4. Ou com npm
npm test
```

#### Opção 3: Diretamente

```bash
# Executar testes sem entrar no container
docker compose exec app NODE_ENV=test node ace test
```

### 🔍 Diagnosticar Problemas

Se os testes ainda não funcionarem, execute o script de diagnóstico:

```bash
docker compose exec app bash docker/scripts/diagnose.sh
```

Este script verifica:

- ✓ Variáveis de ambiente
- ✓ Conexão com banco de dados
- ✓ Arquivos de teste encontrados
- ✓ Dependências instaladas
- ✓ Arquivos de configuração

### 🗄️ Estrutura do Banco de Dados

```
Desenvolvimento: mysql:3306 → payment_gateway
Testes:        mysql_test:3306 → payment_gateway_test
```

Os dados são isolados automaticamente graças ao container separado `mysql_test`.

### 📊 Suites de Testes Disponíveis

Con figurado em `.adonisrc.json`:

```json
"suites": [
  {
    "name": "unit",
    "files": ["tests/unit/**/*.spec.ts"],
    "timeout": 30000
  },
  {
    "name": "functional",
    "files": ["tests/functional/**/*.spec.ts"],
    "timeout": 60000
  }
]
```

Executar apenas uma suite:

```bash
NODE_ENV=test node ace test --suites unit
NODE_ENV=test node ace test --suites functional
```

### 🐛 Troubleshooting

| Problema                                                 | Solução                                |
| -------------------------------------------------------- | -------------------------------------- |
| ❌ `Cannot find module '@japa/runner'`                   | `npm install` dentro do container      |
| ❌ `Connection refused (mysql_test)`                     | Aguarde o serviço `mysql_test` iniciar |
| ❌ `ENOENT: no such file or directory, scandir 'config'` | Verifique se `config/` existe          |
| ❌ `Tests not found`                                     | Verifique se há `.spec.ts` em `tests/` |

### ✅ Verificação Final

Depois de configurar, você deve ver:

```
[ info ]  running tests...

  GatewayManager — Stripe + MercadoPago
    ✓ usa Stripe (priority=1) quando disponível (XX ms)
    ✓ cai para MercadoPago quando Stripe falha (XX ms)
    ✓ lança erro quando Stripe e MercadoPago falham (XX ms)
    ✓ pula Stripe inativo e usa MercadoPago diretamente (XX ms)
    ...

Tests: X passed, X skipped, X failed
```

---

**Nota:** Os testes agora rodam em um bank de dados isolado (`mysql_test`) e não afetam o banco de desenvolvimento.
