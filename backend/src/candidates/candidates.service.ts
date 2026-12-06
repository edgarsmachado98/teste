import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCandidateDto } from './dto/create-candidate.dto';
import { UpdateCandidateDto } from './dto/update-candidate.dto';
import { QueryCandidatesDto } from './dto/query-candidates.dto';
import { ApplyCandidateDto } from './dto/apply-candidate.dto';
import { Prisma } from '@prisma/client';
import { AuditLogsService } from '../audit-logs/audit-logs.service';

@Injectable()
export class CandidatesService {
  constructor(
    private prisma: PrismaService,
    private auditLogs: AuditLogsService,
  ) {}

  async create(organizationId: string, dto: CreateCandidateDto) {
    try {
      const candidate = await this.prisma.candidate.create({
        data: {
          ...dto,
          organizationId,
        },
      });
      this.auditLogs.log({
        action: 'CREATE',
        entity: 'Candidate',
        entityId: candidate.id,
        description: `Candidato ${dto.name} cadastrado`,
        organizationId,
      }).catch(() => {});
      return candidate;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Ja existe um candidato com este email nesta organizacao',
        );
      }
      throw error;
    }
  }

  async findAll(organizationId: string, query: QueryCandidatesDto) {
    const { search, source, skills, tags, talentPool, city, state, minExperience, available, page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.CandidateWhereInput = {
      organizationId,
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { skills: { hasSome: [search] } },
        ],
      }),
      ...(source && { source }),
      ...(skills && {
        skills: {
          hasSome: skills.split(',').map((s) => s.trim()),
        },
      }),
      ...(tags && {
        tags: {
          hasSome: tags.split(',').map((t) => t.trim()),
        },
      }),
      ...(talentPool !== undefined && { talentPool }),
      ...(city && { city: { contains: city, mode: 'insensitive' } }),
      ...(state && { state: { equals: state, mode: 'insensitive' } }),
      ...(minExperience && { experienceYears: { gte: minExperience } }),
      ...(available && { jobs: { none: {} } }),
    };

    const [data, total] = await Promise.all([
      this.prisma.candidate.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: { select: { jobs: true } },
        },
      }),
      this.prisma.candidate.count({ where }),
    ]);

    return {
      data,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string, organizationId: string) {
    const candidate = await this.prisma.candidate.findFirst({
      where: { id, organizationId },
      include: {
        jobs: {
          include: {
            job: { select: { id: true, title: true, status: true } },
            stage: { select: { id: true, name: true, color: true } },
          },
        },
      },
    });

    if (!candidate) {
      throw new NotFoundException('Candidato nao encontrado');
    }

    return candidate;
  }

  async update(id: string, organizationId: string, dto: UpdateCandidateDto) {
    await this.findOne(id, organizationId);

    return this.prisma.candidate.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: string, organizationId: string) {
    await this.findOne(id, organizationId);

    return this.prisma.candidate.delete({ where: { id } });
  }

  async applyToJob(
    candidateId: string,
    organizationId: string,
    dto: ApplyCandidateDto,
  ) {
    await this.findOne(candidateId, organizationId);

    let firstStage = await this.prisma.pipelineStage.findFirst({
      where: { organizationId, jobId: dto.jobId },
      orderBy: { order: 'asc' },
    });
    if (!firstStage) {
      firstStage = await this.prisma.pipelineStage.findFirst({
        where: { organizationId, jobId: null, isDefault: true },
        orderBy: { order: 'asc' },
      });
    }

    if (!firstStage) {
      throw new NotFoundException(
        'Nenhuma etapa de pipeline encontrada para esta vaga',
      );
    }

    try {
      const candidateJob = await this.prisma.candidateJob.create({
        data: {
          candidateId,
          jobId: dto.jobId,
          stageId: firstStage.id,
          notes: dto.notes,
        },
        include: {
          job: { select: { id: true, title: true } },
          stage: { select: { id: true, name: true, color: true } },
        },
      });

      await this.prisma.stageHistory.create({
        data: {
          candidateJobId: candidateJob.id,
          toStageId: firstStage.id,
          notes: 'Candidatura recebida',
        },
      });

      return candidateJob;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Candidato ja aplicou para esta vaga',
        );
      }
      throw error;
    }
  }

  async toggleTalentPool(id: string, organizationId: string) {
    const candidate = await this.findOne(id, organizationId);
    return this.prisma.candidate.update({
      where: { id },
      data: { talentPool: !candidate.talentPool },
      select: { id: true, talentPool: true },
    });
  }

  async updateTags(id: string, organizationId: string, tags: string[]) {
    await this.findOne(id, organizationId);
    return this.prisma.candidate.update({
      where: { id },
      data: { tags },
      select: { id: true, tags: true },
    });
  }

  async getStats(organizationId: string) {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [total, bySource, newThisMonth] = await Promise.all([
      this.prisma.candidate.count({ where: { organizationId } }),
      this.prisma.candidate.groupBy({
        by: ['source'],
        where: { organizationId },
        _count: { id: true },
      }),
      this.prisma.candidate.count({
        where: {
          organizationId,
          createdAt: { gte: startOfMonth },
        },
      }),
    ]);

    return {
      total,
      newThisMonth,
      bySource: bySource.map((item) => ({
        source: item.source,
        count: item._count.id,
      })),
    };
  }
}
