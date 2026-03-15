#!/bin/bash

# ──────────────────────────────────────────────────────────────────────────────
# diagnose.sh - Verifica se o ambiente de testes está configurado corretamente
#
# Uso:
#   docker compose exec app bash docker/scripts/diagnose.sh
# ──────────────────────────────────────────────────────────────────────────────

echo "🔍 Diagnóstico do Ambiente de Testes"
echo "===================================="
echo ""

# 1. Verificar NODE_ENV
echo "1️⃣  NODE_ENV:"
echo "   Atual: ${NODE_ENV:-não definido}"
echo ""

# 2. Verificar variáveis de banco de dados
echo "2️⃣  Configuração de Banco de Dados:"
echo "   DB_CONNECTION: ${DB_CONNECTION:-não definido}"
echo "   MYSQL_HOST: ${MYSQL_HOST:-não definido}"
echo "   MYSQL_PORT: ${MYSQL_PORT:-não definido}"
echo "   MYSQL_USER: ${MYSQL_USER:-não definido}"
echo "   MYSQL_DB_NAME: ${MYSQL_DB_NAME:-não definido}"
echo ""

# 3. Testar conexão com banco de dados
echo "3️⃣  Testando Conexão com Banco de Dados:"
if command -v mysql &> /dev/null; then
  mysql -h ${MYSQL_HOST} -P ${MYSQL_PORT} -u ${MYSQL_USER} -p${MYSQL_PASSWORD} -e "SELECT 1;" 2>/dev/null && echo "   ✓ Conexão bem-sucedida" || echo "   ✗ Falha na conexão"
else
  echo "   ⚠️  mysql-client não instalado"
fi
echo ""

# 4. Verificar arquivos de teste
echo "4️⃣  Arquivos de Teste:"
test_count=$(find tests -name "*.spec.ts" 2>/dev/null | wc -l)
echo "   Total de testes encontrados: $test_count"
find tests -name "*.spec.ts" 2>/dev/null | sed 's/^/   - /'
echo ""

# 5. Verificar dependências
echo "5️⃣  Dependências de Teste:"
if [ -f "node_modules/@japa/runner/package.json" ]; then
  echo "   ✓ @japa/runner instalado"
else
  echo "   ✗ @japa/runner NÃO instalado"
fi

if [ -f "node_modules/@japa/preset-adonis/package.json" ]; then
  echo "   ✓ @japa/preset-adonis instalado"
else
  echo "   ✗ @japa/preset-adonis NÃO instalado"
fi
echo ""

# 6. Verificar arquivo boot de testes
echo "6️⃣  Arquivos de Configuração:"
if [ -f "tests/bootstrap.ts" ]; then
  echo "   ✓ tests/bootstrap.ts existe"
else
  echo "   ✗ tests/bootstrap.ts NÃO existe"
fi

if [ -f "test.ts" ]; then
  echo "   ✓ test.ts existe"
else
  echo "   ✗ test.ts NÃO existe"
fi
echo ""

echo "===================================="
echo "✅ Diagnóstico concluído!"
