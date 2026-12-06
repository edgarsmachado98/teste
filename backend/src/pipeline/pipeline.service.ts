import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { MoveCandidateDto } from './dto/move-candidate.dto';
import { CreateStageDto } from './dto/create-stage.dto';
import { UpdateStageDto } from './dto/update-stage.dto';

@Injectable()
export class PipelineService {
  constructor(
    private prisma: PrismaService,
    private auditLogs: AuditLogsService,
  ) {}

  async getJobPipeline(jobId: string, organizationId: string) {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, organizationId },
    });

    if (!job) {
      throw new NotFoundException('Vaga nao encontrada');
    }

    const candidateInclude = {
      include: {
        candidate: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            linkedinUrl: true,
            skills: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' as const },
    };

    const jobStages = await this.prisma.pipelineStage.findMany({
      where: { jobId, organizationId },
      orderBy: { order: 'asc' },
      include: { candidates: candidateInclude },
    });

    if (jobStages.length > 0) return jobStages;

    return this.prisma.pipelineStage.findMany({
      where: { organizationId, isDefault: true, jobId: null },
      orderBy: { order: 'asc' },
      include: {
        candidates: {
          ...candidateInclude,
          where: { jobId },
        },
      },
    });
  }

  async moveCandidate(
    candidateJobId: string,
    userId: string,
    organizationId: string,
    dto: MoveCandidateDto,
  ) {
    const candidateJob = await this.prisma.candidateJob.findFirst({
      where: {
        id: candidateJobId,
        job: { organizationId },
      },
    });

    if (!candidateJob) {
      throw new NotFoundException('Aplicacao do candidato nao encontrada');
    }

    const toStage = await this.prisma.pipelineStage.findFirst({
      where: { id: dto.toStageId, organizationId },
    });

    if (!toStage) {
      throw new NotFoundException('Etapa de destino nao encontrada');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.candidateJob.update({
        where: { id: candidateJobId },
        data: { stageId: dto.toStageId },
        include: {
          stage: true,
          candidate: {
            select: { id: true, name: true, email: true },
          },
        },
      });

      await tx.stageHistory.create({
        data: {
          candidateJobId,
          toStageId: dto.toStageId,
          movedById: userId,
          notes: dto.notes,
        },
      });

      this.auditLogs.log({
        action: 'MOVE',
        entity: 'CandidateJob',
        entityId: candidateJobId,
        description: `${updated.candidate.name} movido para ${updated.stage.name}`,
        userId,
        organizationId,
        metadata: { toStageId: dto.toStageId, stageName: updated.stage.name },
      }).catch(() => {});

      return updated;
    });
  }

  async getDefaultStages(organizationId: string) {
    return this.prisma.pipelineStage.findMany({
      where: {
        organizationId,
        isDefault: true,
        jobId: null,
      },
      orderBy: { order: 'asc' },
    });
  }

  async createStage(
    jobId: string,
    organizationId: string,
    dto: CreateStageDto,
  ) {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, organizationId },
    });

    if (!job) {
      throw new NotFoundException('Vaga nao encontrada');
    }

    return this.prisma.pipelineStage.create({
      data: {
        name: dto.name,
        description: dto.description,
        order: dto.order,
        color: dto.color ?? '#6B7280',
        jobId,
        organizationId,
      },
    });
  }

  async updateStage(
    stageId: string,
    organizationId: string,
    dto: UpdateStageDto,
  ) {
    const stage = await this.prisma.pipelineStage.findFirst({
      where: { id: stageId, organizationId },
    });

    if (!stage) {
      throw new NotFoundException('Etapa nao encontrada');
    }

    return this.prisma.pipelineStage.update({
      where: { id: stageId },
      data: dto,
    });
  }

  async deleteStage(stageId: string, organizationId: string) {
    const stage = await this.prisma.pipelineStage.findFirst({
      where: { id: stageId, organizationId },
      include: { _count: { select: { candidates: true } } },
    });

    if (!stage) {
      throw new NotFoundException('Etapa nao encontrada');
    }

    if (stage._count.candidates > 0) {
      throw new BadRequestException(
        'Nao e possivel excluir etapa com candidatos. Mova os candidatos antes.',
      );
    }

    return this.prisma.pipelineStage.delete({ where: { id: stageId } });
  }

  async getCandidateHistory(
    candidateJobId: string,
    organizationId: string,
  ) {
    const candidateJob = await this.prisma.candidateJob.findFirst({
      where: {
        id: candidateJobId,
        job: { organizationId },
      },
    });

    if (!candidateJob) {
      throw new NotFoundException('Aplicacao do candidato nao encontrada');
    }

    return this.prisma.stageHistory.findMany({
      where: { candidateJobId },
      orderBy: { movedAt: 'asc' },
      include: {
        toStage: { select: { id: true, name: true, color: true } },
        movedBy: { select: { id: true, name: true } },
      },
    });
  }

  async reorderStages(
    jobId: string,
    organizationId: string,
    stageIds: string[],
  ) {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, organizationId },
    });

    if (!job) {
      throw new NotFoundException('Vaga nao encontrada');
    }

    await this.prisma.$transaction(
      stageIds.map((id, index) =>
        this.prisma.pipelineStage.update({
          where: { id },
          data: { order: index + 1 },
        }),
      ),
    );

    return this.prisma.pipelineStage.findMany({
      where: { jobId, organizationId },
      orderBy: { order: 'asc' },
    });
  }
}
