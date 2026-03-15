#!/bin/bash

# ──────────────────────────────────────────────────────────────────────────────
# test.sh - Executa testes com setup correto do banco de dados
#
# Uso:
#   docker compose exec app bash docker/scripts/test.sh
#   docker compose exec app bash docker/scripts/test.sh --watch
# ──────────────────────────────────────────────────────────────────────────────

set -e

echo "🔧 Preparando ambiente de teste..."

# 1. Carregar .env.test
if [ -f .env.test ]; then
  export $(cat .env.test | xargs)
  echo "✓ .env.test carregado"
else
  echo "✗ Arquivo .env.test não encontrado"
  exit 1
fi

# 2. Aguardar banco de dados de teste estar pronto
echo "⏳ Aguardando banco de dados de teste..."
max_attempts=30
attempt=0

while [ $attempt -lt $max_attempts ]; do
  if nc -z mysql_test 3306 2>/dev/null; then
    echo "✓ Banco de dados de teste está pronto"
    break
  fi
  attempt=$((attempt + 1))
  sleep 1
done

if [ $attempt -eq $max_attempts ]; then
  echo "✗ Timeout aguardando banco de dados de teste"
  exit 1
fi

# 3. Executar migrações no banco de teste
echo "🗄️  Executando migrações..."
NODE_ENV=test node ace migration:run --force 2>&1 || {
  echo "⚠️  Aviso: Migrações já podem ter sido executadas"
}

# 4. Executar testes
echo "🧪 Executando testes..."
NODE_ENV=test node ace test "$@"

echo "✅ Testes concluídos!"
