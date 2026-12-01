# Documentacao da API - Recruta

Base URL: `http://localhost:3001/api`
Swagger UI: `http://localhost:3001/api/docs`

## Formato de Resposta de Erro

Todas as respostas de erro seguem o formato:

```json
{
  "statusCode": 400,
  "message": ["descricao do erro"],
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

---

## Autenticacao

Endpoints publicos para registro e login.

### POST /api/auth/register

Registra uma nova organizacao e o usuario administrador.

**Body:**
```json
{
  "name": "Joao Silva",
  "email": "joao@empresa.com",
  "password": "senhaSegura123",
  "organizationName": "Empresa XPTO Ltda",
  "document": "12.345.678/0001-90"
}
```

| Campo              | Tipo   | Obrigatorio | Descricao               |
| ------------------ | ------ | ----------- | ----------------------- |
| name               | string | Sim         | Nome do usuario         |
| email              | string | Sim         | Email valido            |
| password           | string | Sim         | Minimo 8 caracteres     |
| organizationName   | string | Sim         | Nome da empresa         |
| document           | string | Nao         | CNPJ da empresa         |

**Resposta (201):**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "uuid",
    "name": "Joao Silva",
    "email": "joao@empresa.com",
    "role": "ADMIN"
  },
  "organization": {
    "id": "uuid",
    "name": "Empresa XPTO Ltda",
    "slug": "empresa-xpto-ltda"
  }
}
```

**Exemplo curl:**
```bash
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Joao Silva",
    "email": "joao@empresa.com",
    "password": "senhaSegura123",
    "organizationName": "Empresa XPTO Ltda"
  }'
```

### POST /api/auth/login

Autentica um usuario existente.

**Body:**
```json
{
  "email": "joao@empresa.com",
  "password": "senhaSegura123"
}
```

**Resposta (200):**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "uuid",
    "name": "Joao Silva",
    "email": "joao@empresa.com",
    "role": "ADMIN"
  },
  "organization": {
    "id": "uuid",
    "name": "Empresa XPTO Ltda",
    "slug": "empresa-xpto-ltda"
  }
}
```

**Exemplo curl:**
```bash
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "joao@empresa.com",
    "password": "senhaSegura123"
  }'
```

---

## Organizacao

Requer autenticacao: `Authorization: Bearer <token>`

### GET /api/organizations/me

Retorna os dados da organizacao do usuario logado.

**Resposta (200):**
```json
{
  "id": "uuid",
  "name": "Empresa XPTO Ltda",
  "slug": "empresa-xpto-ltda",
  "document": "12.345.678/0001-90",
  "logo": null,
  "plan": "STARTER",
  "emailInbox": null,
  "createdAt": "2024-01-15T10:00:00.000Z",
  "_count": {
    "users": 3,
    "jobs": 10,
    "candidates": 150
  }
}
```

### PATCH /api/organizations/me

Atualiza dados da organizacao.

**Body:**
```json
{
  "name": "Novo Nome Ltda",
  "logo": "https://logo.com/img.png",
  "emailInbox": "vagas@empresa.com"
}
```

Todos os campos sao opcionais.

### GET /api/organizations/dashboard

Retorna metricas do dashboard.

**Resposta (200):**
```json
{
  "totalJobs": 10,
  "openJobs": 5,
  "totalCandidates": 150,
  "newCandidatesThisMonth": 23,
  "candidatesByStage": [
    { "stage": "Novo", "color": "#6B7280", "count": 45 },
    { "stage": "Triagem", "color": "#3B82F6", "count": 30 },
    { "stage": "Entrevista RH", "color": "#8B5CF6", "count": 15 }
  ]
}
```

---

## Usuarios

Requer autenticacao: `Authorization: Bearer <token>`

### POST /api/users

Cria um novo usuario na organizacao. **Apenas ADMIN.**

**Body:**
```json
{
  "name": "Maria Santos",
  "email": "maria@empresa.com",
  "password": "senhaSegura123",
  "role": "RECRUITER"
}
```

| Campo    | Tipo     | Obrigatorio | Valores aceitos                        |
| -------- | -------- | ----------- | -------------------------------------- |
| name     | string   | Sim         |                                        |
| email    | string   | Sim         | Email valido                           |
| password | string   | Sim         | Minimo 8 caracteres                    |
| role     | UserRole | Sim         | ADMIN, RECRUITER, MANAGER, VIEWER      |

### GET /api/users

Lista todos os usuarios da organizacao.

**Resposta (200):** Array de usuarios com id, name, email, role, isActive, createdAt.

### GET /api/users/:id

Retorna um usuario pelo ID.

### PATCH /api/users/:id

Atualiza um usuario. **Apenas ADMIN.**

**Body (todos opcionais):**
```json
{
  "name": "Novo Nome",
  "role": "MANAGER",
  "isActive": false
}
```

### DELETE /api/users/:id

Remove um usuario. **Apenas ADMIN.**

---

## Vagas

Requer autenticacao: `Authorization: Bearer <token>`

### POST /api/jobs

Cria uma nova vaga. As etapas padrao do pipeline da organizacao sao copiadas para a vaga.

**Body:**
```json
{
  "title": "Desenvolvedor Full Stack",
  "description": "Buscamos um dev full stack para...",
  "requirements": "3+ anos de experiencia com React e Node.js",
  "responsibilities": "Desenvolver e manter aplicacoes web",
  "location": "Sao Paulo - SP",
  "workMode": "hibrido",
  "salaryMin": 8000,
  "salaryMax": 12000,
  "contractType": "CLT",
  "department": "Tecnologia",
  "numberOfPositions": 2
}
```

| Campo              | Tipo         | Obrigatorio | Valores aceitos                                     |
| ------------------ | ------------ | ----------- | --------------------------------------------------- |
| title              | string       | Sim         |                                                     |
| description        | string       | Sim         |                                                     |
| requirements       | string       | Sim         |                                                     |
| responsibilities   | string       | Nao         |                                                     |
| location           | string       | Nao         |                                                     |
| workMode           | string       | Nao         | presencial, remoto, hibrido                         |
| salaryMin          | number       | Nao         |                                                     |
| salaryMax          | number       | Nao         |                                                     |
| contractType       | ContractType | Nao         | CLT, PJ, TEMPORARY, INTERNSHIP, FREELANCER          |
| department         | string       | Nao         |                                                     |
| numberOfPositions  | number       | Nao         | Padrao: 1                                           |

### GET /api/jobs

Lista vagas com paginacao e filtros.

**Query Parameters:**

| Parametro  | Tipo      | Padrao | Descricao                            |
| ---------- | --------- | ------ | ------------------------------------ |
| status     | JobStatus | -      | Filtrar por status                   |
| department | string    | -      | Filtrar por departamento             |
| search     | string    | -      | Busca no titulo e descricao          |
| page       | number    | 1      | Pagina                               |
| limit      | number    | 20     | Itens por pagina                     |

**Resposta (200):**
```json
{
  "data": [
    {
      "id": "uuid",
      "title": "Desenvolvedor Full Stack",
      "status": "OPEN",
      "department": "Tecnologia",
      "contractType": "CLT",
      "createdAt": "2024-01-15T10:00:00.000Z",
      "_count": { "candidates": 12 }
    }
  ],
  "total": 50,
  "page": 1,
  "totalPages": 3
}
```

### GET /api/jobs/stats

Retorna contagem de vagas por status.

**Resposta (200):**
```json
{
  "open": 5,
  "closed": 10,
  "draft": 3,
  "total": 18
}
```

### GET /api/jobs/:id

Retorna detalhes de uma vaga.

### PATCH /api/jobs/:id

Atualiza uma vaga. Aceita todos os campos de criacao mais `status` (JobStatus).

### DELETE /api/jobs/:id

Remove uma vaga. **Apenas ADMIN ou RECRUITER.**

---

## Candidatos

Requer autenticacao: `Authorization: Bearer <token>`

### POST /api/candidates

Cadastra um novo candidato.

**Body:**
```json
{
  "name": "Ana Costa",
  "email": "ana@email.com",
  "phone": "(11) 99999-0000",
  "linkedinUrl": "https://linkedin.com/in/anacosta",
  "city": "Sao Paulo",
  "state": "SP",
  "skills": ["React", "Node.js", "TypeScript"],
  "experienceYears": 5,
  "education": [
    { "degree": "Bacharelado em Ciencia da Computacao", "institution": "USP", "year": 2018 }
  ],
  "experience": [
    { "title": "Dev Senior", "company": "Tech Corp", "startDate": "2020-01", "endDate": "2024-01" }
  ],
  "source": "LINKEDIN"
}
```

| Campo           | Tipo            | Obrigatorio | Descricao                                                |
| --------------- | --------------- | ----------- | -------------------------------------------------------- |
| name            | string          | Sim         |                                                          |
| email           | string          | Sim         | Email valido. Unico por organizacao.                     |
| phone           | string          | Nao         |                                                          |
| linkedinUrl     | string          | Nao         | URL valida                                               |
| city            | string          | Nao         |                                                          |
| state           | string          | Nao         |                                                          |
| skills          | string[]        | Nao         |                                                          |
| experienceYears | number          | Nao         |                                                          |
| education       | JSON            | Nao         | Array de objetos {degree, institution, year}             |
| experience      | JSON            | Nao         | Array de objetos {title, company, startDate, endDate}    |
| source          | CandidateSource | Nao         | EMAIL, LINKEDIN, INFOJOBS, INDEED, WEBSITE, REFERRAL, MANUAL |

### GET /api/candidates

Lista candidatos com paginacao e filtros.

**Query Parameters:**

| Parametro | Tipo            | Padrao | Descricao                        |
| --------- | --------------- | ------ | -------------------------------- |
| search    | string          | -      | Busca por nome ou email          |
| source    | CandidateSource | -      | Filtrar por origem               |
| skills    | string          | -      | Habilidades separadas por virgula |
| page      | number          | 1      |                                  |
| limit     | number          | 20     |                                  |

**Resposta (200):**
```json
{
  "data": [
    {
      "id": "uuid",
      "name": "Ana Costa",
      "email": "ana@email.com",
      "phone": "(11) 99999-0000",
      "skills": ["React", "Node.js"],
      "source": "LINKEDIN",
      "createdAt": "2024-01-15T10:00:00.000Z",
      "_count": { "jobs": 2 }
    }
  ],
  "total": 150,
  "page": 1,
  "totalPages": 8
}
```

### GET /api/candidates/stats

Retorna estatisticas de candidatos.

**Resposta (200):**
```json
{
  "total": 150,
  "bySource": { "LINKEDIN": 50, "EMAIL": 40, "MANUAL": 30, "WEBSITE": 20, "REFERRAL": 10 },
  "newThisMonth": 23
}
```

### GET /api/candidates/:id

Retorna detalhes do candidato com suas aplicacoes (vagas e etapas atuais).

### PATCH /api/candidates/:id

Atualiza dados do candidato.

### DELETE /api/candidates/:id

Remove um candidato. **Apenas ADMIN ou RECRUITER.**

### POST /api/candidates/:id/apply

Aplica o candidato a uma vaga. O candidato e inserido na primeira etapa do pipeline da vaga.

**Body:**
```json
{
  "jobId": "uuid-da-vaga",
  "notes": "Indicado pelo gestor da area"
}
```

---

## Pipeline

Requer autenticacao: `Authorization: Bearer <token>`

### GET /api/pipeline/jobs/:jobId

Retorna todas as etapas da vaga com seus candidatos. Dados para o quadro Kanban.

**Resposta (200):**
```json
[
  {
    "id": "uuid",
    "name": "Novo",
    "order": 1,
    "color": "#6B7280",
    "candidates": [
      {
        "id": "candidate-job-uuid",
        "candidateId": "uuid",
        "rating": null,
        "notes": null,
        "appliedAt": "2024-01-15T10:00:00.000Z",
        "candidate": {
          "id": "uuid",
          "name": "Ana Costa",
          "email": "ana@email.com",
          "phone": "(11) 99999-0000"
        }
      }
    ]
  }
]
```

### POST /api/pipeline/jobs/:jobId/stages

Cria uma nova etapa no pipeline de uma vaga.

**Body:**
```json
{
  "name": "Teste Pratico",
  "description": "Teste pratico de programacao",
  "order": 4,
  "color": "#F59E0B"
}
```

### PATCH /api/pipeline/stages/:stageId

Atualiza uma etapa do pipeline.

### DELETE /api/pipeline/stages/:stageId

Remove uma etapa. **Apenas ADMIN ou RECRUITER.** Falha se houver candidatos na etapa.

### PUT /api/pipeline/jobs/:jobId/stages/reorder

Reordena as etapas do pipeline.

**Body:**
```json
{
  "stageIds": ["uuid-1", "uuid-2", "uuid-3", "uuid-4"]
}
```

### PATCH /api/pipeline/applications/:candidateJobId/move

Move um candidato para outra etapa do pipeline.

**Body:**
```json
{
  "toStageId": "uuid-da-nova-etapa",
  "notes": "Passou na entrevista com o RH"
}
```

### GET /api/pipeline/applications/:candidateJobId/history

Retorna o historico de movimentacoes de um candidato em uma vaga.

**Resposta (200):**
```json
[
  {
    "id": "uuid",
    "toStage": { "name": "Triagem", "color": "#3B82F6" },
    "movedBy": { "name": "Maria Santos" },
    "notes": "Curriculo aprovado na triagem inicial",
    "movedAt": "2024-01-16T14:00:00.000Z"
  }
]
```

### GET /api/pipeline/defaults

Retorna as etapas padrao da organizacao (template usado ao criar novas vagas).

**Resposta (200):**
```json
[
  { "id": "uuid", "name": "Novo", "order": 1, "color": "#6B7280" },
  { "id": "uuid", "name": "Triagem", "order": 2, "color": "#3B82F6" },
  { "id": "uuid", "name": "Entrevista RH", "order": 3, "color": "#8B5CF6" },
  { "id": "uuid", "name": "Teste Tecnico", "order": 4, "color": "#F59E0B" },
  { "id": "uuid", "name": "Entrevista Gestor", "order": 5, "color": "#10B981" },
  { "id": "uuid", "name": "Proposta", "order": 6, "color": "#EC4899" },
  { "id": "uuid", "name": "Contratado", "order": 7, "color": "#059669" },
  { "id": "uuid", "name": "Reprovado", "order": 8, "color": "#EF4444" }
]
```
