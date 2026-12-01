# Guia de Deploy - Recruta

## Pre-requisitos

- **Node.js** 18 ou superior
- **PostgreSQL** 14 ou superior
- **npm** ou **yarn**

## Desenvolvimento Local

### 1. Clonar o repositorio

```bash
git clone https://github.com/seu-usuario/recruta.git
cd recruta
```

### 2. Configurar o Backend

```bash
cd backend

# Instalar dependencias
npm install

# Copiar e editar variaveis de ambiente
cp .env.example .env
```

Edite o arquivo `.env` com suas configuracoes:

```env
DATABASE_URL="postgresql://usuario:senha@localhost:5432/recruta?schema=public"
JWT_SECRET="uma-chave-secreta-forte-e-unica"
JWT_EXPIRES_IN="7d"
PORT=3001
NODE_ENV=development
```

```bash
# Criar o banco e aplicar migracoes
npx prisma migrate dev

# Iniciar o servidor de desenvolvimento
npm run start:dev
```

### 3. Configurar o Frontend

```bash
cd frontend

# Instalar dependencias
npm install

# Iniciar o servidor de desenvolvimento
npm run dev
```

### 4. Acessar a aplicacao

| Servico       | URL                                    |
| ------------- | -------------------------------------- |
| Frontend      | http://localhost:3000                   |
| API Backend   | http://localhost:3001/api               |
| Swagger       | http://localhost:3001/api/docs          |
| Prisma Studio | Executar `npx prisma studio` na pasta backend |

## Variaveis de Ambiente

### Backend (.env)

| Variavel          | Obrigatoria | Descricao                                |
| ----------------- | ----------- | ---------------------------------------- |
| DATABASE_URL      | Sim         | URL de conexao com PostgreSQL            |
| JWT_SECRET        | Sim         | Chave secreta para assinar tokens JWT    |
| JWT_EXPIRES_IN    | Nao         | Tempo de expiracao do token (padrao: 7d) |
| PORT              | Nao         | Porta do servidor (padrao: 3001)         |
| NODE_ENV          | Nao         | Ambiente (development/production)        |
| MAIL_HOST         | Nao*        | Servidor IMAP para receber emails        |
| MAIL_PORT         | Nao*        | Porta IMAP (padrao: 993)                |
| MAIL_USER         | Nao*        | Email para receber curriculos            |
| MAIL_PASS         | Nao*        | Senha do email                           |
| STORAGE_ENDPOINT  | Nao*        | Endpoint S3-compativel                   |
| STORAGE_BUCKET    | Nao*        | Nome do bucket                           |
| STORAGE_ACCESS_KEY| Nao*        | Chave de acesso S3                       |
| STORAGE_SECRET_KEY| Nao*        | Chave secreta S3                         |
| STORAGE_REGION    | Nao*        | Regiao do bucket                         |

\* Necessario para funcionalidades de fases futuras (recebimento de email e storage de arquivos).

### Frontend

| Variavel              | Obrigatoria | Descricao                        |
| --------------------- | ----------- | -------------------------------- |
| NEXT_PUBLIC_API_URL   | Nao         | URL da API (padrao: http://localhost:3001/api) |

## Deploy em Producao

### Docker Compose

Crie um arquivo `docker-compose.yml` na raiz do projeto:

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: recruta
      POSTGRES_USER: recruta
      POSTGRES_PASSWORD: senha_segura_aqui
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    environment:
      DATABASE_URL: postgresql://recruta:senha_segura_aqui@postgres:5432/recruta?schema=public
      JWT_SECRET: sua_chave_secreta_de_producao
      JWT_EXPIRES_IN: 7d
      PORT: 3001
      NODE_ENV: production
    ports:
      - "3001:3001"
    depends_on:
      - postgres

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    environment:
      NEXT_PUBLIC_API_URL: https://api.seudominio.com/api
    ports:
      - "3000:3000"
    depends_on:
      - backend

volumes:
  postgres_data:
```

### Dockerfile do Backend

Crie `backend/Dockerfile`:

```dockerfile
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
COPY prisma ./prisma/
RUN npm ci
COPY . .
RUN npx prisma generate
RUN npm run build

FROM node:18-alpine
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/package*.json ./
EXPOSE 3001
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main"]
```

### Dockerfile do Frontend

Crie `frontend/Dockerfile`:

```dockerfile
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:18-alpine
WORKDIR /app
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/public ./public
EXPOSE 3000
CMD ["npm", "start"]
```

### Executar em Producao

```bash
# Build e iniciar os containers
docker-compose up -d --build

# Verificar logs
docker-compose logs -f

# Parar
docker-compose down
```

## Checklist de Producao

- [ ] Alterar `JWT_SECRET` para uma chave forte e unica
- [ ] Configurar `DATABASE_URL` para o banco de producao
- [ ] Configurar `FRONTEND_URL` no backend para o dominio real
- [ ] Configurar `NEXT_PUBLIC_API_URL` no frontend
- [ ] Habilitar HTTPS (via proxy reverso como Nginx ou Cloudflare)
- [ ] Configurar backup automatico do banco de dados
- [ ] Configurar monitoramento e alertas
- [ ] Revisar CORS no backend para aceitar apenas o dominio do frontend

## Migracoes em Producao

```bash
# Aplicar migracoes pendentes (nao gera novas, apenas aplica)
npx prisma migrate deploy
```

**Nunca** execute `prisma migrate dev` em producao. Use `migrate deploy`.
