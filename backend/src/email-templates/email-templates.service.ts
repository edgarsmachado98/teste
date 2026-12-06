import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEmailTemplateDto } from './dto/create-email-template.dto';
import { UpdateEmailTemplateDto } from './dto/update-email-template.dto';

@Injectable()
export class EmailTemplatesService {
  constructor(private prisma: PrismaService) {}

  async create(organizationId: string, dto: CreateEmailTemplateDto) {
    return this.prisma.emailTemplate.create({
      data: {
        ...dto,
        organization: { connect: { id: organizationId } },
      },
    });
  }

  async findAll(organizationId: string, category?: string) {
    const where: any = { organizationId };
    if (category) where.category = category;

    return this.prisma.emailTemplate.findMany({
      where,
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
  }

  async findOne(id: string, organizationId: string) {
    const template = await this.prisma.emailTemplate.findFirst({
      where: { id, organizationId },
    });
    if (!template) throw new NotFoundException('Template nao encontrado');
    return template;
  }

  async update(id: string, organizationId: string, dto: UpdateEmailTemplateDto) {
    await this.findOne(id, organizationId);
    return this.prisma.emailTemplate.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: string, organizationId: string) {
    await this.findOne(id, organizationId);
    return this.prisma.emailTemplate.delete({ where: { id } });
  }

  async duplicate(id: string, organizationId: string) {
    const original = await this.findOne(id, organizationId);
    return this.prisma.emailTemplate.create({
      data: {
        name: `${original.name} (copia)`,
        subject: original.subject,
        body: original.body,
        category: original.category,
        isDefault: false,
        organization: { connect: { id: organizationId } },
      },
    });
  }

  preview(body: string, variables: Record<string, string>) {
    let result = body;
    for (const [key, value] of Object.entries(variables)) {
      result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value);
    }
    return { html: result };
  }

  getAvailableVariables() {
    return [
      { key: 'candidateName', label: 'Nome do candidato', example: 'Maria Silva' },
      { key: 'candidateEmail', label: 'Email do candidato', example: 'maria@email.com' },
      { key: 'jobTitle', label: 'Titulo da vaga', example: 'Desenvolvedor Frontend' },
      { key: 'jobDepartment', label: 'Departamento', example: 'Engenharia' },
      { key: 'companyName', label: 'Nome da empresa', example: 'TechCorp' },
      { key: 'interviewDate', label: 'Data da entrevista', example: '15/01/2025' },
      { key: 'interviewTime', label: 'Horario da entrevista', example: '14:00' },
      { key: 'interviewLocation', label: 'Local da entrevista', example: 'Sala 3 - Sede SP' },
      { key: 'stageName', label: 'Etapa atual', example: 'Entrevista Tecnica' },
      { key: 'offerSalary', label: 'Salario da proposta', example: 'R$ 12.000,00' },
      { key: 'recruiterName', label: 'Nome do recrutador', example: 'Ana Costa' },
      { key: 'recruiterEmail', label: 'Email do recrutador', example: 'ana@techcorp.com' },
    ];
  }

  async seedDefaults(organizationId: string) {
    const existing = await this.prisma.emailTemplate.count({ where: { organizationId } });
    if (existing > 0) return { message: 'Templates ja existem' };

    const defaults = [
      {
        name: 'Candidatura Recebida',
        subject: 'Recebemos sua candidatura - {{jobTitle}}',
        body: '<p>Ola <strong>{{candidateName}}</strong>,</p><p>Recebemos sua candidatura para a vaga de <strong>{{jobTitle}}</strong> na {{companyName}}.</p><p>Nosso time esta analisando seu perfil e entraremos em contato em breve com os proximos passos.</p><p>Atenciosamente,<br/>Equipe {{companyName}}</p>',
        category: 'APPLICATION_RECEIVED' as const,
        isDefault: true,
      },
      {
        name: 'Convite para Entrevista',
        subject: 'Convite para entrevista - {{jobTitle}}',
        body: '<p>Ola <strong>{{candidateName}}</strong>,</p><p>Temos o prazer de convidar voce para uma entrevista para a vaga de <strong>{{jobTitle}}</strong>.</p><p><strong>Data:</strong> {{interviewDate}}<br/><strong>Horario:</strong> {{interviewTime}}<br/><strong>Local:</strong> {{interviewLocation}}</p><p>Por favor, confirme sua presenca respondendo este email.</p><p>Atenciosamente,<br/>{{recruiterName}}<br/>{{companyName}}</p>',
        category: 'INTERVIEW_INVITE' as const,
        isDefault: true,
      },
      {
        name: 'Lembrete de Entrevista',
        subject: 'Lembrete: Entrevista amanha - {{jobTitle}}',
        body: '<p>Ola <strong>{{candidateName}}</strong>,</p><p>Este e um lembrete da sua entrevista agendada para amanha.</p><p><strong>Vaga:</strong> {{jobTitle}}<br/><strong>Data:</strong> {{interviewDate}}<br/><strong>Horario:</strong> {{interviewTime}}<br/><strong>Local:</strong> {{interviewLocation}}</p><p>Boa sorte!</p><p>Atenciosamente,<br/>{{companyName}}</p>',
        category: 'INTERVIEW_REMINDER' as const,
        isDefault: true,
      },
      {
        name: 'Avanco de Etapa',
        subject: 'Atualizacao do seu processo - {{jobTitle}}',
        body: '<p>Ola <strong>{{candidateName}}</strong>,</p><p>Temos otimas noticias! Voce avancou para a etapa de <strong>{{stageName}}</strong> no processo seletivo para <strong>{{jobTitle}}</strong>.</p><p>Em breve entraremos em contato com mais detalhes.</p><p>Atenciosamente,<br/>{{companyName}}</p>',
        category: 'STAGE_ADVANCE' as const,
        isDefault: true,
      },
      {
        name: 'Feedback Negativo',
        subject: 'Retorno sobre sua candidatura - {{jobTitle}}',
        body: '<p>Ola <strong>{{candidateName}}</strong>,</p><p>Agradecemos seu interesse na vaga de <strong>{{jobTitle}}</strong> e o tempo dedicado ao nosso processo seletivo.</p><p>Apos avaliacoes cuidadosas, decidimos seguir com outros candidatos para esta posicao. Manteremos seu curriculo em nosso banco de talentos para futuras oportunidades.</p><p>Desejamos sucesso na sua jornada profissional!</p><p>Atenciosamente,<br/>{{companyName}}</p>',
        category: 'REJECTION' as const,
        isDefault: true,
      },
      {
        name: 'Proposta de Trabalho',
        subject: 'Proposta de trabalho - {{jobTitle}}',
        body: '<p>Ola <strong>{{candidateName}}</strong>,</p><p>Temos o prazer de estender uma proposta de trabalho para a posicao de <strong>{{jobTitle}}</strong> no departamento de <strong>{{jobDepartment}}</strong>.</p><p><strong>Remuneracao:</strong> {{offerSalary}}</p><p>Para mais detalhes sobre a proposta completa, por favor entre em contato com {{recruiterName}} ({{recruiterEmail}}).</p><p>Esperamos contar com voce em nosso time!</p><p>Atenciosamente,<br/>{{companyName}}</p>',
        category: 'OFFER' as const,
        isDefault: true,
      },
    ];

    await this.prisma.emailTemplate.createMany({
      data: defaults.map((d) => ({ ...d, organizationId })),
    });

    return { message: 'Templates padrao criados', count: defaults.length };
  }
}
