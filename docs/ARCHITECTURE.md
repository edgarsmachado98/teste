# Arquitetura - Recruta

## Visao Geral

O **Recruta** e uma plataforma SaaS multi-tenant de recrutamento e selecao. Cada empresa cliente (organizacao) possui seu espaco isolado com usuarios, vagas, candidatos e pipeline de selecao.

## Stack Tecnologica

| Camada       | Tecnologia                        |
| ------------ | --------------------------------- |
| Backend      | NestJS (TypeScript)               |
| Frontend     | Next.js 14 (App Router, TypeScript) |
| Banco de Dados | PostgreSQL                      |
| ORM          | Prisma                            |
| Autenticacao | JWT (passport-jwt)                |
| Documentacao API | Swagger (OpenAPI)             |
| Estilizacao  | Tailwind CSS                      |

## Estrutura do Projeto

```
recruta/
├── backend/
│   ├── prisma/
│   │   └── schema.prisma          # Schema do banco de dados
│   ├── src/
│   │   ├── main.ts                # Ponto de entrada da aplicacao
│   │   ├── app.module.ts          # Modulo raiz
│   │   ├── common/
│   │   │   ├── decorators/
│   │   │   │   └── current-user.decorator.ts
│   │   │   ├── filters/
│   │   │   │   └── http-exception.filter.ts
│   │   │   └── guards/
│   │   │       └── roles.guard.ts
│   │   ├── prisma/
│   │   │   ├── prisma.module.ts
│   │   │   └── prisma.service.ts
│   │   ├── auth/
│   │   │   ├── auth.module.ts
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.service.ts
│   │   │   ├── dto/
│   │   │   ├── guards/
│   │   │   └── strategies/
│   │   ├── organizations/
│   │   │   ├── organizations.module.ts
│   │   │   ├── organizations.controller.ts
│   │   │   ├── organizations.service.ts
│   │   │   └── dto/
│   │   ├── users/
│   │   │   ├── users.module.ts
│   │   │   ├── users.controller.ts
│   │   │   ├── users.service.ts
│   │   │   └── dto/
│   │   ├── jobs/
│   │   │   ├── jobs.module.ts
│   │   │   ├── jobs.controller.ts
│   │   │   ├── jobs.service.ts
│   │   │   └── dto/
│   │   ├── candidates/
│   │   │   ├── candidates.module.ts
│   │   │   ├── candidates.controller.ts
│   │   │   ├── candidates.service.ts
│   │   │   └── dto/
│   │   └── pipeline/
│   │       ├── pipeline.module.ts
│   │       ├── pipeline.controller.ts
│   │       ├── pipeline.service.ts
│   │       └── dto/
│   ├── package.json
│   ├── tsconfig.json
│   └── nest-cli.json
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx
│   │   │   ├── globals.css
│   │   │   ├── (auth)/
│   │   │   │   ├── login/page.tsx
│   │   │   │   └── registro/page.tsx
│   │   │   └── dashboard/
│   │   │       ├── layout.tsx
│   │   │       ├── page.tsx
│   │   │       ├── vagas/page.tsx
│   │   │       ├── candidatos/page.tsx
│   │   │       ├── pipeline/page.tsx
│   │   │       └── configuracoes/page.tsx
│   │   ├── components/
│   │   │   ├── ui/           # Componentes reutilizaveis
│   │   │   ├── layout/       # Sidebar, Header
│   │   │   ├── dashboard/
│   │   │   └── pipeline/
│   │   ├── lib/
│   │   │   ├── api.ts        # Cliente Axios configurado
│   │   │   └── utils.ts      # Funcoes utilitarias
│   │   ├── hooks/
│   │   │   └── useAuth.ts
│   │   └── types/
│   │       └── index.ts      # Tipagens TypeScript
│   ├── package.json
│   ├── tailwind.config.ts
│   └── tsconfig.json
└── docs/                      # Documentacao do projeto
```

## Estrategia Multi-Tenant

O isolamento de dados e feito a nivel de linha (**Row-Level Isolation**). Toda entidade principal possui uma coluna `organizationId` que referencia a tabela `organizations`.

**Todas as queries** no backend sao filtradas pelo `organizationId` do usuario autenticado, extraido do token JWT. Isso garante que nenhuma empresa acesse dados de outra.

```
Token JWT → { sub, email, organizationId, role }
                                ↑
                    Usado em todas as queries
```

## Fluxo de Autenticacao

1. **Registro**: O primeiro usuario cria uma nova organizacao e se torna ADMIN.
   - Cria a organizacao no banco
   - Cria 8 etapas padrao do pipeline (Novo → Contratado/Reprovado)
   - Cria o usuario com role ADMIN
   - Retorna JWT token

2. **Login**: Valida credenciais e retorna JWT.
   - Busca usuario por email (ativo)
   - Valida senha com bcrypt
   - Retorna JWT com sub, email, organizationId, role

3. **Autorizacao**: Todas as rotas protegidas usam `JwtAuthGuard`.
   - Roles adicionais via `RolesGuard` + decorator `@Roles()`
   - Roles disponíveis: ADMIN, RECRUITER, MANAGER, VIEWER

## Modulos

### Auth
Registro de novas organizacoes e login de usuarios. Gera tokens JWT.

### Organizations
Dados da organizacao do usuario logado. Dashboard com metricas agregadas (total de vagas, candidatos, distribuicao por etapa).

### Users
CRUD de usuarios dentro da organizacao. Apenas ADMIN pode criar, editar e remover usuarios.

### Jobs (Vagas)
CRUD de vagas com filtros (status, departamento, busca textual). Ao criar uma vaga, as etapas padrao da organizacao sao copiadas para a vaga.

### Candidates (Candidatos)
CRUD de candidatos com busca, filtros por origem e habilidades. Inclui funcionalidade de aplicar candidato a uma vaga (cria relacao CandidateJob na primeira etapa do pipeline).

### Pipeline
Gerencia as etapas do processo seletivo. Fornece dados para o quadro Kanban (etapas + candidatos). Permite mover candidatos entre etapas, reordenar etapas e consultar historico de movimentacoes.

## Modelo de Dados (Resumo)

```
Organization ─┬── User
              ├── Job ──── PipelineStage
              ├── Candidate
              └── PipelineStage (default)

Candidate ──── CandidateJob ──── Job
                    │
                    └── StageHistory
```

- **Organization**: Empresa cliente (tenant)
- **User**: Usuarios do RH (ADMIN, RECRUITER, MANAGER, VIEWER)
- **Job**: Vaga de emprego com status e dados da posicao
- **Candidate**: Candidato com dados pessoais, CV e habilidades
- **PipelineStage**: Etapa do pipeline (pode ser padrao da org ou especifica da vaga)
- **CandidateJob**: Relacao candidato-vaga com etapa atual e avaliacao
- **StageHistory**: Historico de movimentacoes do candidato entre etapas

## API

- Prefixo: `/api`
- Documentacao Swagger: `/api/docs`
- Autenticacao: Bearer token no header `Authorization`
- Formato de erro padrao: `{ statusCode, message[], timestamp }`
