#!/bin/bash
set -e

echo "============================================"
echo "  Recruta - Setup do Ambiente de Desenvolvimento"
echo "============================================"
echo ""

# Cores
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# 1. Verificar dependencias
echo -e "${YELLOW}[1/6] Verificando dependencias...${NC}"

command -v node >/dev/null 2>&1 || { echo -e "${RED}Node.js nao encontrado. Instale Node.js 18+${NC}"; exit 1; }
command -v npm >/dev/null 2>&1 || { echo -e "${RED}npm nao encontrado.${NC}"; exit 1; }
command -v psql >/dev/null 2>&1 || { echo -e "${RED}PostgreSQL nao encontrado. Instale PostgreSQL 14+${NC}"; exit 1; }

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
  echo -e "${RED}Node.js 18+ necessario. Versao atual: $(node -v)${NC}"
  exit 1
fi

echo -e "${GREEN}  Node.js $(node -v) - OK${NC}"
echo -e "${GREEN}  npm $(npm -v) - OK${NC}"
echo -e "${GREEN}  PostgreSQL - OK${NC}"

# 2. Criar banco de dados
echo ""
echo -e "${YELLOW}[2/6] Configurando banco de dados...${NC}"

if psql -U postgres -lqt 2>/dev/null | cut -d \| -f 1 | grep -qw recruta; then
  echo -e "${GREEN}  Banco 'recruta' ja existe${NC}"
else
  echo "  Criando banco de dados e usuario..."
  psql -U postgres -c "CREATE USER recruta WITH PASSWORD 'recruta123';" 2>/dev/null || true
  psql -U postgres -c "CREATE DATABASE recruta OWNER recruta;" 2>/dev/null || true
  psql -U postgres -c "GRANT ALL PRIVILEGES ON DATABASE recruta TO recruta;" 2>/dev/null || true
  echo -e "${GREEN}  Banco 'recruta' criado com sucesso${NC}"
fi

# 3. Configurar backend
echo ""
echo -e "${YELLOW}[3/6] Instalando dependencias do backend...${NC}"

cd backend

if [ ! -f .env ]; then
  cp .env.example .env
  sed -i 's|postgresql://user:password@localhost:5432/recruta|postgresql://recruta:recruta123@localhost:5432/recruta|' .env
  sed -i 's|sua-chave-secreta-aqui-troque-em-producao|recruta-dev-secret-change-in-production-2024|' .env
  echo -e "${GREEN}  Arquivo .env criado a partir do .env.example${NC}"
else
  echo -e "${GREEN}  Arquivo .env ja existe${NC}"
fi

npm install
echo -e "${GREEN}  Dependencias do backend instaladas${NC}"

# 4. Rodar migrations e seed
echo ""
echo -e "${YELLOW}[4/6] Executando migrations e seed...${NC}"

npx prisma generate
npx prisma migrate deploy

echo "  Executando seed com dados de demonstracao..."
npm run prisma:seed 2>/dev/null || echo -e "${YELLOW}  Seed ja executado anteriormente (dados existentes)${NC}"

echo -e "${GREEN}  Banco de dados configurado${NC}"

cd ..

# 5. Configurar frontend
echo ""
echo -e "${YELLOW}[5/6] Instalando dependencias do frontend...${NC}"

cd frontend

if [ ! -f .env.local ]; then
  cp .env.example .env.local
  echo -e "${GREEN}  Arquivo .env.local criado${NC}"
else
  echo -e "${GREEN}  Arquivo .env.local ja existe${NC}"
fi

npm install
echo -e "${GREEN}  Dependencias do frontend instaladas${NC}"

cd ..

# 6. Resumo
echo ""
echo "============================================"
echo -e "${GREEN}  Setup concluido com sucesso!${NC}"
echo "============================================"
echo ""
echo "  Para iniciar o projeto:"
echo ""
echo "  Terminal 1 (Backend):"
echo "    cd backend"
echo "    npm run start:dev"
echo ""
echo "  Terminal 2 (Frontend):"
echo "    cd frontend"
echo "    npm run dev"
echo ""
echo "  Acessos:"
echo "    Frontend:  http://localhost:3000"
echo "    API:       http://localhost:3001/api"
echo "    Swagger:   http://localhost:3001/api/docs"
echo ""
echo "  Credenciais de teste:"
echo "    Admin:      admin@empresademo.com / admin123"
echo "    Recrutador: recrutador@empresademo.com / admin123"
echo ""
