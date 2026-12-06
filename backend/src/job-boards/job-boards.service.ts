import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { PublishJobDto } from './dto/publish-job.dto';
import { ConfigureBoardDto } from './dto/configure-board.dto';
import { JobPlatform } from '@prisma/client';

interface PlatformInfo {
  id: JobPlatform;
  name: string;
  description: string;
  icon: string;
  requiresConfig: boolean;
  features: string[];
}

@Injectable()
export class JobBoardsService {
  constructor(
    private prisma: PrismaService,
    private auditLogs: AuditLogsService,
  ) {}

  private readonly platforms: PlatformInfo[] = [
    {
      id: 'LINKEDIN',
      name: 'LinkedIn',
      description: 'Publique vagas no LinkedIn. Sem API configurada, gera link de compartilhamento.',
      icon: 'linkedin',
      requiresConfig: false,
      features: ['Compartilhamento direto', 'Link pre-preenchido', 'API Jobs (com parceria)'],
    },
    {
      id: 'INFOJOBS',
      name: 'Infojobs',
      description: 'Publique vagas no Infojobs via API de parceiros.',
      icon: 'infojobs',
      requiresConfig: true,
      features: ['Publicacao automatica', 'Sincronizacao de candidatos', 'Gestao de anuncios'],
    },
    {
      id: 'INDEED',
      name: 'Indeed',
      description: 'Publique vagas no Indeed via API de parceiros.',
      icon: 'indeed',
      requiresConfig: true,
      features: ['Publicacao automatica', 'Patrocinio de vagas', 'Analytics'],
    },
    {
      id: 'GLASSDOOR',
      name: 'Glassdoor',
      description: 'Publique vagas no Glassdoor via API.',
      icon: 'glassdoor',
      requiresConfig: true,
      features: ['Publicacao automatica', 'Employer branding', 'Reviews'],
    },
    {
      id: 'CATHO',
      name: 'Catho',
      description: 'Publique vagas na Catho via API de parceiros.',
      icon: 'catho',
      requiresConfig: true,
      features: ['Publicacao automatica', 'Busca de candidatos', 'Analytics'],
    },
    {
      id: 'CAREERS_PAGE',
      name: 'Pagina de Carreiras',
      description: 'Publique na pagina de carreiras da sua empresa no Recruta.',
      icon: 'globe',
      requiresConfig: false,
      features: ['Publicacao instantanea', 'Link direto', 'Formulario integrado'],
    },
  ];

  async getAvailablePlatforms(organizationId: string) {
    const configs = await this.prisma.jobBoardConfig.findMany({
      where: { organizationId },
    });

    return this.platforms.map((platform) => {
      const config = configs.find((c) => c.platform === platform.id);
      return {
        ...platform,
        configured: !!config?.isActive,
        hasCredentials: !!config?.apiKey || !!config?.accessToken,
      };
    });
  }

  async publishJob(
    jobId: string,
    organizationId: string,
    userId: string,
    dto: PublishJobDto,
  ) {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, organizationId },
      include: { organization: true },
    });

    if (!job) throw new NotFoundException('Vaga nao encontrada');

    if (job.status !== 'OPEN') {
      throw new BadRequestException(
        'Apenas vagas com status OPEN podem ser publicadas',
      );
    }

    const existing = await this.prisma.jobPosting.findUnique({
      where: { jobId_platform: { jobId, platform: dto.platform as JobPlatform } },
    });

    if (existing && existing.status === 'PUBLISHED') {
      throw new ConflictException('Vaga ja publicada nesta plataforma');
    }

    const result = await this.handlePublish(job, dto, organizationId);

    const posting = await this.prisma.jobPosting.upsert({
      where: { jobId_platform: { jobId, platform: dto.platform as JobPlatform } },
      create: {
        jobId,
        platform: dto.platform as JobPlatform,
        status: result.status,
        externalUrl: result.externalUrl,
        externalId: result.externalId,
        publishedAt: result.status === 'PUBLISHED' ? new Date() : null,
        errorMessage: result.errorMessage,
        ...(result.metadata && { metadata: result.metadata }),
        organizationId,
      },
      update: {
        status: result.status,
        externalUrl: result.externalUrl,
        externalId: result.externalId,
        publishedAt: result.status === 'PUBLISHED' ? new Date() : null,
        errorMessage: result.errorMessage,
        ...(result.metadata && { metadata: result.metadata }),
      },
    });

    this.auditLogs
      .log({
        action: 'CREATE',
        entity: 'JobPosting',
        entityId: posting.id,
        description: `Vaga "${job.title}" publicada no ${dto.platform}`,
        userId,
        organizationId,
        metadata: { platform: dto.platform, jobTitle: job.title },
      })
      .catch(() => {});

    return posting;
  }

  private async handlePublish(
    job: any,
    dto: PublishJobDto,
    organizationId: string,
  ) {
    switch (dto.platform) {
      case 'LINKEDIN':
        return this.publishToLinkedIn(job, dto.customMessage);

      case 'CAREERS_PAGE':
        return this.publishToCareersPage(job);

      case 'INFOJOBS':
      case 'INDEED':
      case 'GLASSDOOR':
      case 'CATHO':
        return this.publishToExternalBoard(job, dto.platform, organizationId);

      default:
        throw new BadRequestException('Plataforma nao suportada');
    }
  }

  private getApplyUrl(jobId: string, source: string) {
    const baseUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    return `${baseUrl}/aplicar/${jobId}?source=${source}`;
  }

  private async publishToLinkedIn(job: any, customMessage?: string) {
    const config = await this.prisma.jobBoardConfig.findUnique({
      where: {
        organizationId_platform: {
          organizationId: job.organizationId,
          platform: 'LINKEDIN',
        },
      },
    });

    if (config?.isActive && config?.accessToken) {
      return {
        status: 'ERROR' as const,
        externalUrl: null,
        externalId: null,
        errorMessage: 'Integracao via API do LinkedIn em desenvolvimento. Use o link de compartilhamento.',
        metadata: null,
      };
    }

    const applyUrl = this.getApplyUrl(job.id, 'linkedin');
    const summary = encodeURIComponent(
      customMessage ||
        `Estamos contratando! ${job.title} - ${job.location || 'Remoto'}. Candidate-se agora!`,
    );
    const shareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(applyUrl)}&title=${encodeURIComponent(job.title)}&summary=${summary}`;

    return {
      status: 'PUBLISHED' as const,
      externalUrl: shareUrl,
      externalId: null,
      errorMessage: null,
      metadata: { type: 'share_link', applyUrl, message: customMessage },
    };
  }

  private async publishToCareersPage(job: any) {
    const slug = job.organization.slug;
    const careersUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/carreiras/${slug}`;
    const applyUrl = this.getApplyUrl(job.id, 'website');

    return {
      status: 'PUBLISHED' as const,
      externalUrl: careersUrl,
      externalId: job.id,
      errorMessage: null,
      metadata: { type: 'careers_page', applyUrl },
    };
  }

  private async publishToExternalBoard(
    job: any,
    platform: string,
    organizationId: string,
  ) {
    const config = await this.prisma.jobBoardConfig.findUnique({
      where: {
        organizationId_platform: {
          organizationId,
          platform: platform as JobPlatform,
        },
      },
    });

    if (!config?.isActive || !config?.apiKey) {
      return {
        status: 'ERROR' as const,
        externalUrl: null,
        externalId: null,
        errorMessage: `API do ${platform} nao configurada. Configure as credenciais em Configuracoes > Job Boards.`,
        metadata: null,
      };
    }

    // Platform-specific API calls would go here
    // For now, return a structured response indicating the integration point
    return {
      status: 'ERROR' as const,
      externalUrl: null,
      externalId: null,
      errorMessage: `Integracao com ${platform} em desenvolvimento. Credenciais salvas com sucesso.`,
      metadata: { apiKeyConfigured: true },
    };
  }

  async getJobPostings(jobId: string, organizationId: string) {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, organizationId },
    });

    if (!job) throw new NotFoundException('Vaga nao encontrada');

    return this.prisma.jobPosting.findMany({
      where: { jobId, organizationId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async removePosting(
    postingId: string,
    organizationId: string,
    userId: string,
  ) {
    const posting = await this.prisma.jobPosting.findFirst({
      where: { id: postingId, organizationId },
      include: { job: { select: { title: true } } },
    });

    if (!posting) throw new NotFoundException('Publicacao nao encontrada');

    const updated = await this.prisma.jobPosting.update({
      where: { id: postingId },
      data: { status: 'REMOVED' },
    });

    this.auditLogs
      .log({
        action: 'DELETE',
        entity: 'JobPosting',
        entityId: postingId,
        description: `Publicacao de "${posting.job.title}" removida do ${posting.platform}`,
        userId,
        organizationId,
      })
      .catch(() => {});

    return updated;
  }

  async getConfigs(organizationId: string) {
    return this.prisma.jobBoardConfig.findMany({
      where: { organizationId },
      orderBy: { platform: 'asc' },
    });
  }

  async saveConfig(organizationId: string, dto: ConfigureBoardDto) {
    return this.prisma.jobBoardConfig.upsert({
      where: {
        organizationId_platform: {
          organizationId,
          platform: dto.platform as JobPlatform,
        },
      },
      create: {
        platform: dto.platform as JobPlatform,
        apiKey: dto.apiKey,
        apiSecret: dto.apiSecret,
        accessToken: dto.accessToken,
        partnerId: dto.partnerId,
        isActive: dto.isActive ?? false,
        organizationId,
      },
      update: {
        ...(dto.apiKey !== undefined && { apiKey: dto.apiKey }),
        ...(dto.apiSecret !== undefined && { apiSecret: dto.apiSecret }),
        ...(dto.accessToken !== undefined && { accessToken: dto.accessToken }),
        ...(dto.partnerId !== undefined && { partnerId: dto.partnerId }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
    });
  }

  async deleteConfig(configId: string, organizationId: string) {
    const config = await this.prisma.jobBoardConfig.findFirst({
      where: { id: configId, organizationId },
    });

    if (!config) throw new NotFoundException('Configuracao nao encontrada');

    return this.prisma.jobBoardConfig.delete({ where: { id: configId } });
  }

  async getPublishingSummary(organizationId: string) {
    const [totalPublished, byPlatform, recentPostings] = await Promise.all([
      this.prisma.jobPosting.count({
        where: { organizationId, status: 'PUBLISHED' },
      }),
      this.prisma.jobPosting.groupBy({
        by: ['platform'],
        where: { organizationId, status: 'PUBLISHED' },
        _count: { id: true },
      }),
      this.prisma.jobPosting.findMany({
        where: { organizationId },
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: { job: { select: { id: true, title: true, status: true } } },
      }),
    ]);

    return {
      totalPublished,
      byPlatform: byPlatform.map((p) => ({
        platform: p.platform,
        count: p._count.id,
      })),
      recentPostings,
    };
  }
}
