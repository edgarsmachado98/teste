# Roadmap do Produto - Recruta

## Fase 1 - MVP Core (Atual)

Modulo core funcional para gestao basica de recrutamento.

### Funcionalidades

- [x] **Arquitetura multi-tenant** - Isolamento de dados por organizacao
- [x] **Autenticacao e autorizacao** - Registro, login, JWT, controle por roles (ADMIN, RECRUITER, MANAGER, VIEWER)
- [x] **Gestao de vagas (CRUD)** - Criar, listar, editar, encerrar vagas com filtros e paginacao
- [x] **Gestao de candidatos (CRUD)** - Cadastro manual de candidatos com dados completos
- [x] **Pipeline Kanban** - Quadro visual com etapas configuraveis, movimentacao de candidatos, historico
- [x] **Dashboard** - Metricas de vagas, candidatos e distribuicao por etapa
- [x] **Gestao de usuarios** - CRUD de usuarios da organizacao com perfis de acesso
- [x] **Documentacao Swagger** - Documentacao interativa da API
- [x] **Pagina de carreiras** - Interface publica para candidatos

### Stack

- Backend: NestJS + Prisma + PostgreSQL
- Frontend: Next.js + Tailwind CSS
- Auth: JWT

---

## Fase 2 - Valor Diferenciado

Funcionalidades que diferenciam o produto no mercado e geram valor real para o RH.

### Recebimento de Curriculos por Email

- [ ] Monitoramento de caixa de entrada IMAP (`vagas@empresa.com`)
- [ ] Parsing automatico de curriculos (PDF, DOCX) com IA (Claude API)
- [ ] Extracao de dados: nome, contato, formacao, experiencia, habilidades
- [ ] Vinculacao automatica do candidato a vaga pelo assunto do email
- [ ] Cadastro automatico no banco de talentos

### Portal do Candidato

- [ ] Acesso via link unico enviado por email (magic link)
- [ ] Upload de documentos obrigatorios (RG, CPF, CTPS, comprovantes)
- [ ] Checklist visual de documentos pendentes/aprovados
- [ ] Validacao de documentos pelo RH (Pendente → Em analise → Aprovado/Reprovado)
- [ ] Verificacao de informacoes (diplomas, certidoes, exames admissionais)

### Publicacao Multicanal de Vagas

- [ ] Integracao com LinkedIn Jobs API
- [ ] Integracao com InfoJobs API
- [ ] Feed XML para Indeed e Catho
- [ ] Despublicacao automatica ao encerrar vaga
- [ ] Rastreamento de origem dos candidatos por canal

### Comunicacao

- [ ] Templates de email configuravel (rejeicao, convite, proposta)
- [ ] Envio automatico de notificacoes ao candidato em cada mudanca de etapa
- [ ] Agendamento de entrevistas com integracao Google Calendar / Outlook
- [ ] Link para sala virtual automatica (Google Meet / Zoom)

---

## Fase 3 - Retencao e Acompanhamento

Funcionalidades pos-contratacao e inteligencia de dados para reter clientes.

### Acompanhamento do Periodo de Experiencia

- [ ] Configuracao de ciclos avaliativos (30, 60, 90 dias)
- [ ] Envio automatico de questionarios para o colaborador (autoavaliacao)
- [ ] Envio automatico de questionarios para o gestor direto
- [ ] Avaliacao 360 opcional (colegas de equipe)
- [ ] Dashboard de acompanhamento com alertas de vencimento
- [ ] Relatorio consolidado para decisao de efetivacao

### Banco de Talentos Inteligente

- [ ] Candidatos nao aprovados permanecem no banco para vagas futuras
- [ ] Busca avancada por habilidades, localizacao, pretensao salarial
- [ ] Match automatico com IA ao abrir nova vaga (sugere candidatos do banco)
- [ ] Notificacao para recontatar candidatos promissores

### Analytics e Relatorios

- [ ] Tempo medio por etapa do funil de selecao
- [ ] Taxa de conversao por canal de origem
- [ ] Custo por contratacao
- [ ] Motivos de reprovacao mais frequentes
- [ ] SLA de retorno ao candidato
- [ ] Exportacao de relatorios em PDF e Excel

### Programa de Indicacao Interna

- [ ] Colaboradores indicam candidatos pela plataforma
- [ ] Rastreamento da indicacao ao longo do funil
- [ ] Regras de bonificacao configuravel
- [ ] Dashboard de indicacoes por colaborador

---

## Fase 4 - Enterprise

Funcionalidades para grandes empresas e escalabilidade do produto.

### API Publica

- [ ] API REST documentada para integracoes de terceiros
- [ ] Webhooks para eventos (novo candidato, mudanca de etapa, contratacao)
- [ ] SDK para integradores

### SSO (Single Sign-On)

- [ ] Login com Google Workspace
- [ ] Login com Microsoft Azure AD
- [ ] SAML 2.0

### White-Label

- [ ] Dominio customizado por cliente
- [ ] Logo e cores customizaveis
- [ ] Email de saida com dominio do cliente

### Integracao com Folha de Pagamento

- [ ] TOTVS Protheus / RM
- [ ] Senior Sistemas
- [ ] SAP SuccessFactors
- [ ] Exportacao para eSocial

### Conformidade LGPD Completa

- [ ] Termo de consentimento para tratamento de dados
- [ ] Politica de retencao de dados (exclusao automatica apos X meses)
- [ ] Portal para o candidato solicitar exclusao dos seus dados
- [ ] Log de auditoria de acessos aos dados pessoais
- [ ] Relatorio de impacto a protecao de dados (RIPD)

### Onboarding Digital

- [ ] Checklist de integracao para o novo colaborador
- [ ] Assinatura digital de documentos (contrato, politicas internas)
- [ ] Trilha de treinamentos obrigatorios com controle de conclusao

---

## Prioridade de Implementacao

```
Fase 1 (MVP Core)          ████████████████████ Concluido
Fase 2 (Diferenciacao)     ░░░░░░░░░░░░░░░░░░░░ Proximo
Fase 3 (Retencao)          ░░░░░░░░░░░░░░░░░░░░ Futuro
Fase 4 (Enterprise)        ░░░░░░░░░░░░░░░░░░░░ Longo prazo
```

## Criterios para Avancar de Fase

- **Fase 1 → 2**: Pelo menos 5 clientes usando o MVP em producao
- **Fase 2 → 3**: Pelo menos 20 clientes, feedback validando as funcionalidades da fase 2
- **Fase 3 → 4**: Demanda de empresas maiores, pelo menos 50 clientes ativos
