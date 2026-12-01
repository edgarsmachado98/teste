import { PrismaClient, UserRole, JobStatus, ContractType, CandidateSource } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Iniciando seed...');

  const hashedPassword = await bcrypt.hash('admin123', 12);

  const org = await prisma.organization.create({
    data: {
      name: 'Empresa Demo',
      slug: 'empresa-demo',
      document: '12.345.678/0001-90',
      emailInbox: 'vagas@empresademo.com',
    },
  });

  console.log('Organizacao criada:', org.name);

  const stages = await Promise.all([
    prisma.pipelineStage.create({
      data: { name: 'Novo', order: 1, color: '#6B7280', isDefault: true, organizationId: org.id },
    }),
    prisma.pipelineStage.create({
      data: { name: 'Triagem', order: 2, color: '#3B82F6', isDefault: true, organizationId: org.id },
    }),
    prisma.pipelineStage.create({
      data: { name: 'Entrevista RH', order: 3, color: '#8B5CF6', isDefault: true, organizationId: org.id },
    }),
    prisma.pipelineStage.create({
      data: { name: 'Teste Tecnico', order: 4, color: '#F59E0B', isDefault: true, organizationId: org.id },
    }),
    prisma.pipelineStage.create({
      data: { name: 'Entrevista Gestor', order: 5, color: '#10B981', isDefault: true, organizationId: org.id },
    }),
    prisma.pipelineStage.create({
      data: { name: 'Proposta', order: 6, color: '#EC4899', isDefault: true, organizationId: org.id },
    }),
    prisma.pipelineStage.create({
      data: { name: 'Contratado', order: 7, color: '#059669', isDefault: true, organizationId: org.id },
    }),
    prisma.pipelineStage.create({
      data: { name: 'Reprovado', order: 8, color: '#EF4444', isDefault: true, organizationId: org.id },
    }),
  ]);

  console.log('Etapas do pipeline criadas:', stages.length);

  const admin = await prisma.user.create({
    data: {
      email: 'admin@empresademo.com',
      password: hashedPassword,
      name: 'Administrador',
      role: UserRole.ADMIN,
      organizationId: org.id,
    },
  });

  const recruiter = await prisma.user.create({
    data: {
      email: 'recrutador@empresademo.com',
      password: hashedPassword,
      name: 'Maria Recrutadora',
      role: UserRole.RECRUITER,
      organizationId: org.id,
    },
  });

  console.log('Usuarios criados: admin e recrutador');

  const job1 = await prisma.job.create({
    data: {
      title: 'Desenvolvedor Full Stack',
      description: 'Buscamos desenvolvedor full stack para atuar em projetos inovadores.',
      requirements: 'Node.js, React, TypeScript, PostgreSQL. Minimo 3 anos de experiencia.',
      responsibilities: 'Desenvolver features, code review, mentoria de juniors.',
      location: 'Sao Paulo - SP',
      workMode: 'hibrido',
      salaryMin: 8000,
      salaryMax: 15000,
      contractType: ContractType.CLT,
      department: 'Tecnologia',
      numberOfPositions: 2,
      status: JobStatus.OPEN,
      organizationId: org.id,
      createdById: admin.id,
    },
  });

  const job2 = await prisma.job.create({
    data: {
      title: 'Analista de RH',
      description: 'Vaga para analista de RH com foco em recrutamento e selecao.',
      requirements: 'Graduacao em Psicologia ou RH. Experiencia com R&S.',
      location: 'Sao Paulo - SP',
      workMode: 'presencial',
      salaryMin: 4000,
      salaryMax: 6000,
      contractType: ContractType.CLT,
      department: 'Recursos Humanos',
      status: JobStatus.OPEN,
      organizationId: org.id,
      createdById: admin.id,
    },
  });

  console.log('Vagas criadas:', job1.title, '|', job2.title);

  const jobStages1 = await Promise.all(
    stages.map((s) =>
      prisma.pipelineStage.create({
        data: {
          name: s.name,
          order: s.order,
          color: s.color,
          jobId: job1.id,
          organizationId: org.id,
        },
      }),
    ),
  );

  const jobStages2 = await Promise.all(
    stages.map((s) =>
      prisma.pipelineStage.create({
        data: {
          name: s.name,
          order: s.order,
          color: s.color,
          jobId: job2.id,
          organizationId: org.id,
        },
      }),
    ),
  );

  const candidates = await Promise.all([
    prisma.candidate.create({
      data: {
        name: 'Joao Silva',
        email: 'joao.silva@email.com',
        phone: '(11) 99999-1111',
        city: 'Sao Paulo',
        state: 'SP',
        skills: ['Node.js', 'React', 'TypeScript', 'PostgreSQL'],
        experienceYears: 5,
        source: CandidateSource.LINKEDIN,
        organizationId: org.id,
      },
    }),
    prisma.candidate.create({
      data: {
        name: 'Ana Oliveira',
        email: 'ana.oliveira@email.com',
        phone: '(11) 99999-2222',
        city: 'Campinas',
        state: 'SP',
        skills: ['Python', 'React', 'Docker'],
        experienceYears: 3,
        source: CandidateSource.EMAIL,
        organizationId: org.id,
      },
    }),
    prisma.candidate.create({
      data: {
        name: 'Carlos Santos',
        email: 'carlos.santos@email.com',
        phone: '(21) 99999-3333',
        city: 'Rio de Janeiro',
        state: 'RJ',
        skills: ['Java', 'Spring Boot', 'Angular'],
        experienceYears: 7,
        source: CandidateSource.INFOJOBS,
        organizationId: org.id,
      },
    }),
    prisma.candidate.create({
      data: {
        name: 'Lucia Ferreira',
        email: 'lucia.ferreira@email.com',
        phone: '(11) 99999-4444',
        city: 'Sao Paulo',
        state: 'SP',
        skills: ['Recrutamento', 'Entrevista', 'TOTVS'],
        experienceYears: 4,
        source: CandidateSource.MANUAL,
        organizationId: org.id,
      },
    }),
  ]);

  console.log('Candidatos criados:', candidates.length);

  await prisma.candidateJob.create({
    data: {
      candidateId: candidates[0].id,
      jobId: job1.id,
      stageId: jobStages1[2].id, // Entrevista RH
    },
  });

  await prisma.candidateJob.create({
    data: {
      candidateId: candidates[1].id,
      jobId: job1.id,
      stageId: jobStages1[1].id, // Triagem
    },
  });

  await prisma.candidateJob.create({
    data: {
      candidateId: candidates[2].id,
      jobId: job1.id,
      stageId: jobStages1[0].id, // Novo
    },
  });

  await prisma.candidateJob.create({
    data: {
      candidateId: candidates[3].id,
      jobId: job2.id,
      stageId: jobStages2[3].id, // Teste Tecnico
    },
  });

  console.log('Candidaturas vinculadas');
  console.log('\n--- Seed concluido! ---');
  console.log('Login: admin@empresademo.com / admin123');
  console.log('Login: recrutador@empresademo.com / admin123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
