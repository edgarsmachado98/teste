# Banco de Dados - Recruta

ORM: **Prisma**
Banco: **PostgreSQL**

## Diagrama de Entidades e Relacionamentos

```
┌─────────────────┐       ┌──────────────┐
│  Organization    │──1:N──│     User     │
│  (organizations) │       │   (users)    │
└──────┬──────────┘       └──────────────┘
       │
       ├──1:N──┐
       │       ▼
       │  ┌──────────┐     ┌───────────────┐
       │  │   Job     │──1:N│ PipelineStage │
       │  │  (jobs)   │     │(pipeline_stages)│
       │  └────┬─────┘     └───────┬───────┘
       │       │                    │
       │       │    ┌───────────┐  │
       │       └─N:M┤CandidateJob├─┘
       │            │(candidate_ │
       │            │   jobs)    │
       │            └─────┬─────┘
       │                  │
       │            ┌─────▼──────┐
       │            │StageHistory │
       │            │(stage_      │
       │            │  history)   │
       │            └────────────┘
       │
       └──1:N──┐
               ▼
          ┌───────────┐
          │ Candidate  │
          │(candidates)│
          └───────────┘
```

## Enums

### Plan
Plano da organizacao.
| Valor         | Descricao              |
| ------------- | ---------------------- |
| STARTER       | Plano inicial          |
| PROFESSIONAL  | Plano profissional     |
| ENTERPRISE    | Plano empresarial      |

### UserRole
Perfil de acesso do usuario.
| Valor     | Descricao                                |
| --------- | ---------------------------------------- |
| ADMIN     | Administrador, acesso total              |
| RECRUITER | Recrutador, pode gerenciar vagas e candidatos |
| MANAGER   | Gestor, participa de entrevistas e avalia |
| VIEWER    | Visualizacao apenas                      |

### ContractType
Tipo de contrato da vaga.
| Valor      | Descricao           |
| ---------- | ------------------- |
| CLT        | CLT                 |
| PJ         | Pessoa Juridica     |
| TEMPORARY  | Temporario          |
| INTERNSHIP | Estagio             |
| FREELANCER | Freelancer          |

### JobStatus
Status da vaga.
| Valor     | Descricao           |
| --------- | ------------------- |
| DRAFT     | Rascunho            |
| OPEN      | Aberta              |
| PAUSED    | Pausada             |
| CLOSED    | Encerrada           |
| CANCELLED | Cancelada           |

### CandidateSource
Origem do candidato.
| Valor    | Descricao                   |
| -------- | --------------------------- |
| EMAIL    | Recebido por email          |
| LINKEDIN | LinkedIn                    |
| INFOJOBS | InfoJobs                    |
| INDEED   | Indeed                      |
| WEBSITE  | Site de carreiras           |
| REFERRAL | Indicacao interna           |
| MANUAL   | Cadastro manual             |

## Tabelas

### organizations

| Coluna     | Tipo     | Restricoes              | Descricao                     |
| ---------- | -------- | ----------------------- | ----------------------------- |
| id         | UUID     | PK, default uuid()     | Identificador unico           |
| name       | String   | NOT NULL                | Nome da empresa               |
| slug       | String   | UNIQUE, NOT NULL        | Slug para URL                 |
| document   | String   | Nullable                | CNPJ                          |
| logo       | String   | Nullable                | URL do logotipo               |
| plan       | Plan     | default STARTER         | Plano contratado              |
| emailInbox | String   | Nullable                | Email para receber CVs        |
| createdAt  | DateTime | default now()           | Data de criacao               |
| updatedAt  | DateTime | auto updatedAt          | Data de atualizacao           |

### users

| Coluna         | Tipo     | Restricoes                | Descricao                 |
| -------------- | -------- | ------------------------- | ------------------------- |
| id             | UUID     | PK                        | Identificador unico       |
| email          | String   | NOT NULL                  | Email do usuario          |
| password       | String   | NOT NULL                  | Senha (bcrypt hash)       |
| name           | String   | NOT NULL                  | Nome completo             |
| role           | UserRole | default RECRUITER         | Perfil de acesso          |
| isActive       | Boolean  | default true              | Usuario ativo             |
| organizationId | UUID     | FK → organizations.id     | Organizacao               |
| createdAt      | DateTime | default now()             |                           |
| updatedAt      | DateTime | auto updatedAt            |                           |

**Indices:** UNIQUE(email, organizationId)

### jobs

| Coluna            | Tipo         | Restricoes            | Descricao              |
| ----------------- | ------------ | --------------------- | ---------------------- |
| id                | UUID         | PK                    | Identificador unico    |
| title             | String       | NOT NULL              | Titulo da vaga         |
| description       | String       | NOT NULL              | Descricao completa     |
| requirements      | String       | NOT NULL              | Requisitos             |
| responsibilities  | String       | Nullable              | Responsabilidades      |
| location          | String       | Nullable              | Localizacao            |
| workMode          | String       | Nullable              | Modo de trabalho       |
| salaryMin         | Float        | Nullable              | Salario minimo         |
| salaryMax         | Float        | Nullable              | Salario maximo         |
| contractType      | ContractType | default CLT           | Tipo de contrato       |
| department        | String       | Nullable              | Departamento           |
| numberOfPositions | Int          | default 1             | Numero de posicoes     |
| status            | JobStatus    | default DRAFT         | Status da vaga         |
| organizationId    | UUID         | FK → organizations.id |                        |
| createdById       | UUID         | NOT NULL              | Usuario criador        |
| createdAt         | DateTime     | default now()         |                        |
| updatedAt         | DateTime     | auto updatedAt        |                        |
| closedAt          | DateTime     | Nullable              | Data de encerramento   |

**Indices:** INDEX(organizationId, status)

### candidates

| Coluna          | Tipo            | Restricoes            | Descricao              |
| --------------- | --------------- | --------------------- | ---------------------- |
| id              | UUID            | PK                    | Identificador unico    |
| name            | String          | NOT NULL              | Nome completo          |
| email           | String          | NOT NULL              | Email                  |
| phone           | String          | Nullable              | Telefone               |
| linkedinUrl     | String          | Nullable              | URL do LinkedIn        |
| city            | String          | Nullable              | Cidade                 |
| state           | String          | Nullable              | Estado                 |
| resumeUrl       | String          | Nullable              | URL do curriculo       |
| resumeText      | String          | Nullable              | Texto extraido do CV   |
| skills          | String[]        |                       | Lista de habilidades   |
| experienceYears | Int             | Nullable              | Anos de experiencia    |
| education       | JSON            | Nullable              | Formacao academica     |
| experience      | JSON            | Nullable              | Experiencia profissional |
| source          | CandidateSource | default MANUAL        | Origem do candidato    |
| organizationId  | UUID            | FK → organizations.id |                        |
| createdAt       | DateTime        | default now()         |                        |
| updatedAt       | DateTime        | auto updatedAt        |                        |

**Indices:** UNIQUE(email, organizationId), INDEX(organizationId)

### pipeline_stages

| Coluna         | Tipo    | Restricoes            | Descricao                                  |
| -------------- | ------- | --------------------- | ------------------------------------------ |
| id             | UUID    | PK                    | Identificador unico                        |
| name           | String  | NOT NULL              | Nome da etapa                              |
| description    | String  | Nullable              | Descricao da etapa                         |
| order          | Int     | NOT NULL              | Ordem de exibicao                          |
| color          | String  | default #6B7280       | Cor para exibicao                          |
| isDefault      | Boolean | default false         | true = template da org, false = da vaga    |
| jobId          | UUID    | FK → jobs.id, Nullable | null = etapa padrao da organizacao         |
| organizationId | UUID    | FK → organizations.id |                                            |

**Indices:** INDEX(organizationId, jobId, order)

### candidate_jobs

| Coluna          | Tipo     | Restricoes                 | Descricao                |
| --------------- | -------- | -------------------------- | ------------------------ |
| id              | UUID     | PK                         | Identificador unico      |
| candidateId     | UUID     | FK → candidates.id         | Candidato                |
| jobId           | UUID     | FK → jobs.id               | Vaga                     |
| stageId         | UUID     | FK → pipeline_stages.id    | Etapa atual              |
| rating          | Int      | Nullable                   | Avaliacao (1-5)          |
| notes           | String   | Nullable                   | Observacoes              |
| rejectionReason | String   | Nullable                   | Motivo de reprovacao     |
| appliedAt       | DateTime | default now()              | Data de aplicacao        |
| updatedAt       | DateTime | auto updatedAt             |                          |

**Indices:** UNIQUE(candidateId, jobId), INDEX(jobId, stageId)

### stage_history

| Coluna         | Tipo     | Restricoes              | Descricao                     |
| -------------- | -------- | ----------------------- | ----------------------------- |
| id             | UUID     | PK                      | Identificador unico           |
| candidateJobId | UUID     | FK → candidate_jobs.id  | Aplicacao do candidato        |
| toStageId      | UUID     | FK → pipeline_stages.id | Etapa de destino              |
| movedById      | UUID     | FK → users.id, Nullable | Usuario que moveu             |
| notes          | String   | Nullable                | Observacoes da movimentacao   |
| movedAt        | DateTime | default now()           | Data da movimentacao          |

**Indices:** INDEX(candidateJobId)

## Isolamento Multi-Tenant

Todas as tabelas principais possuem `organizationId`. Todas as queries no backend filtram por esse campo, extraido do token JWT do usuario autenticado.

A tabela `candidate_jobs` nao possui `organizationId` diretamente, mas o isolamento e garantido pela relacao com `jobs` (que pertence a uma organizacao).

## Etapas Padrao do Pipeline

Ao registrar uma nova organizacao, 8 etapas padrao sao criadas automaticamente:

| Ordem | Nome              | Cor       |
| ----- | ----------------- | --------- |
| 1     | Novo              | #6B7280   |
| 2     | Triagem           | #3B82F6   |
| 3     | Entrevista RH     | #8B5CF6   |
| 4     | Teste Tecnico     | #F59E0B   |
| 5     | Entrevista Gestor | #10B981   |
| 6     | Proposta          | #EC4899   |
| 7     | Contratado        | #059669   |
| 8     | Reprovado         | #EF4444   |

Essas etapas sao marcadas com `isDefault: true` e `jobId: null`. Ao criar uma nova vaga, essas etapas sao copiadas para a vaga com o `jobId` preenchido.

## Comandos Prisma

```bash
# Gerar o cliente Prisma (apos alterar o schema)
npx prisma generate

# Criar e aplicar uma nova migracao (desenvolvimento)
npx prisma migrate dev --name descricao_da_alteracao

# Aplicar migracoes em producao
npx prisma migrate deploy

# Abrir o Prisma Studio (interface visual do banco)
npx prisma studio

# Executar o seed (dados iniciais)
npx prisma db seed

# Resetar o banco (CUIDADO: apaga todos os dados)
npx prisma migrate reset
```
