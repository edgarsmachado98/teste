# Recruta - Plataforma de Recrutamento e Selecao

Plataforma SaaS multi-tenant para gestao completa do processo de recrutamento e selecao.

## Funcionalidades (MVP Core)

- **Multi-tenant**: Cada empresa tem seu espaco isolado
- **Gestao de Vagas**: CRUD completo com status, departamento, faixa salarial
- **Gestao de Candidatos**: Cadastro, busca por habilidades, historico
- **Pipeline Kanban**: Etapas configuraveis, movimentacao de candidatos
- **Dashboard**: Metricas em tempo real do processo seletivo
- **Autenticacao JWT**: Login seguro com controle de roles (Admin, Recrutador, Gestor, Visualizador)

## Tech Stack

| Camada | Tecnologia |
|--------|-----------|
| Backend | NestJS (TypeScript) |
| Frontend | Next.js 14 + Tailwind CSS |
| Banco de Dados | PostgreSQL + Prisma ORM |
| Autenticacao | JWT + Passport |
| Documentacao API | Swagger |
| Containerizacao | Docker + Docker Compose |

## Inicio Rapido

### Pre-requisitos

- Node.js 18+
- PostgreSQL 14+
- npm ou yarn

### Backend

```bash
cd backend
npm install
cp .env.example .env  # edite com suas credenciais do PostgreSQL
npx prisma migrate dev
npx prisma db seed    # dados de demonstracao (opcional)
npm run start:dev
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Acessos

- **Frontend**: http://localhost:3000
- **API**: http://localhost:3001
- **Swagger**: http://localhost:3001/api/docs

### Login Demo (apos seed)

- **Admin**: admin@empresademo.com / admin123
- **Recrutador**: recrutador@empresademo.com / admin123

### Docker Compose

```bash
docker-compose up -d
```

## Estrutura do Projeto

```
├── backend/              # API NestJS
│   ├── src/
│   │   ├── auth/         # Autenticacao (registro, login, JWT)
│   │   ├── organizations/# Gestao da organizacao + dashboard
│   │   ├── users/        # CRUD de usuarios
│   │   ├── jobs/         # CRUD de vagas
│   │   ├── candidates/   # CRUD de candidatos
│   │   ├── pipeline/     # Pipeline kanban + historico
│   │   ├── prisma/       # Prisma service
│   │   └── common/       # Decorators, guards, filters
│   └── prisma/
│       ├── schema.prisma # Schema do banco
│       └── seed.ts       # Dados iniciais
├── frontend/             # App Next.js
│   └── src/
│       ├── app/          # Paginas (App Router)
│       ├── components/   # Componentes reutilizaveis
│       ├── hooks/        # Custom hooks
│       ├── lib/          # Utilitarios e cliente API
│       └── types/        # Tipos TypeScript
├── docs/                 # Documentacao completa
│   ├── ARCHITECTURE.md
│   ├── API.md
│   ├── DATABASE.md
│   └── DEPLOYMENT.md
└── docker-compose.yml
```

## Documentacao

- [Arquitetura](docs/ARCHITECTURE.md)
- [API (Endpoints)](docs/API.md)
- [Banco de Dados](docs/DATABASE.md)
- [Deploy](docs/DEPLOYMENT.md)

## Roadmap

- **Fase 2**: Parsing de CV por email com IA, portal do candidato, publicacao em LinkedIn/InfoJobs/Indeed
- **Fase 3**: Questionarios de periodo de experiencia, banco de talentos com IA, analytics
- **Fase 4**: API publica, SSO, white-label, integracao com folha de pagamento, LGPD

## Licenca

Proprietario - Todos os direitos reservados.
