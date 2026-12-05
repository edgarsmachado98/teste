import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEvaluationDto } from './dto/create-evaluation.dto';
import { UpdateEvaluationDto } from './dto/update-evaluation.dto';

@Injectable()
export class EvaluationsService {
  constructor(private prisma: PrismaService) {}

  private readonly includeRelations = {
    candidateJob: {
      include: {
        candidate: { select: { id: true, name: true, email: true, phone: true } },
        job: { select: { id: true, title: true, department: true } },
      },
    },
    stage: { select: { id: true, name: true, color: true, order: true } },
    evaluator: { select: { id: true, name: true, email: true, role: true } },
    interview: { select: { id: true, type: true, scheduledAt: true, status: true } },
  };

  async create(dto: CreateEvaluationDto, evaluatorId: string, organizationId: string) {
    const candidateJob = await this.prisma.candidateJob.findFirst({
      where: { id: dto.candidateJobId },
      include: { job: { select: { organizationId: true } } },
    });

    if (!candidateJob || candidateJob.job.organizationId !== organizationId) {
      throw new NotFoundException('Candidatura nao encontrada');
    }

    const stage = await this.prisma.pipelineStage.findFirst({
      where: { id: dto.stageId, organizationId },
    });
    if (!stage) throw new NotFoundException('Etapa nao encontrada');

    if (dto.interviewId) {
      const interview = await this.prisma.interview.findFirst({
        where: { id: dto.interviewId, organizationId },
      });
      if (!interview) throw new NotFoundException('Entrevista nao encontrada');
    }

    const data: any = {
      candidateJob: { connect: { id: dto.candidateJobId } },
      stage: { connect: { id: dto.stageId } },
      evaluator: { connect: { id: evaluatorId } },
      organization: { connect: { id: organizationId } },
      result: (dto.result as any) || 'PENDING',
    };
    if (dto.interviewId) data.interview = { connect: { id: dto.interviewId } };
    if (dto.rating != null) data.rating = dto.rating;
    if (dto.feedback != null) data.feedback = dto.feedback;
    if (dto.criteria != null) data.criteria = dto.criteria;

    return this.prisma.evaluation.create({
      data,
      include: this.includeRelations,
    });
  }

  async findAll(organizationId: string, filters?: {
    candidateJobId?: string;
    stageId?: string;
    result?: string;
    evaluatorId?: string;
  }) {
    const where: any = { organizationId };
    if (filters?.candidateJobId) where.candidateJobId = filters.candidateJobId;
    if (filters?.stageId) where.stageId = filters.stageId;
    if (filters?.result) where.result = filters.result;
    if (filters?.evaluatorId) where.evaluatorId = filters.evaluatorId;

    return this.prisma.evaluation.findMany({
      where,
      include: this.includeRelations,
      orderBy: [{ stage: { order: 'asc' } }, { createdAt: 'desc' }],
    });
  }

  async findOne(id: string, organizationId: string) {
    const evaluation = await this.prisma.evaluation.findFirst({
      where: { id, organizationId },
      include: this.includeRelations,
    });
    if (!evaluation) throw new NotFoundException('Parecer nao encontrado');
    return evaluation;
  }

  async getByCandidateJob(candidateJobId: string, organizationId: string) {
    return this.prisma.evaluation.findMany({
      where: { candidateJobId, organizationId },
      include: this.includeRelations,
      orderBy: [{ stage: { order: 'asc' } }, { createdAt: 'desc' }],
    });
  }

  async getSummary(candidateJobId: string, organizationId: string) {
    const evaluations = await this.prisma.evaluation.findMany({
      where: { candidateJobId, organizationId },
      include: {
        stage: { select: { id: true, name: true, color: true, order: true } },
        evaluator: { select: { id: true, name: true, role: true } },
        interview: { select: { id: true, type: true, scheduledAt: true } },
      },
      orderBy: [{ stage: { order: 'asc' } }, { createdAt: 'asc' }],
    });

    const byStage: Record<string, {
      stage: { id: string; name: string; color: string; order: number };
      evaluations: typeof evaluations;
      avgRating: number | null;
      consensus: string | null;
    }> = {};

    for (const ev of evaluations) {
      const key = ev.stageId;
      if (!byStage[key]) {
        byStage[key] = { stage: ev.stage, evaluations: [], avgRating: null, consensus: null };
      }
      byStage[key].evaluations.push(ev);
    }

    for (const group of Object.values(byStage)) {
      const ratings = group.evaluations.filter(e => e.rating != null).map(e => e.rating!);
      group.avgRating = ratings.length > 0 ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 : null;

      const results = group.evaluations.filter(e => e.result !== 'PENDING').map(e => e.result);
      if (results.length > 0) {
        const counts: Record<string, number> = {};
        for (const r of results) counts[r] = (counts[r] || 0) + 1;
        const max = Math.max(...Object.values(counts));
        const winners = Object.entries(counts).filter(([, v]) => v === max);
        group.consensus = winners.length === 1 ? winners[0][0] : 'DIVERGENT';
      }
    }

    return Object.values(byStage).sort((a, b) => a.stage.order - b.stage.order);
  }

  async update(id: string, dto: UpdateEvaluationDto, userId: string, organizationId: string) {
    const evaluation = await this.prisma.evaluation.findFirst({
      where: { id, organizationId },
    });
    if (!evaluation) throw new NotFoundException('Parecer nao encontrado');

    if (evaluation.evaluatorId !== userId) {
      throw new ForbiddenException('Apenas o avaliador pode editar seu parecer');
    }

    const data: any = {};
    if (dto.result != null) data.result = dto.result;
    if (dto.rating != null) data.rating = dto.rating;
    if (dto.feedback != null) data.feedback = dto.feedback;
    if (dto.criteria != null) data.criteria = dto.criteria;

    return this.prisma.evaluation.update({
      where: { id },
      data,
      include: this.includeRelations,
    });
  }

  async remove(id: string, userId: string, organizationId: string) {
    const evaluation = await this.prisma.evaluation.findFirst({
      where: { id, organizationId },
    });
    if (!evaluation) throw new NotFoundException('Parecer nao encontrado');

    if (evaluation.evaluatorId !== userId) {
      throw new ForbiddenException('Apenas o avaliador pode remover seu parecer');
    }

    return this.prisma.evaluation.delete({ where: { id } });
  }
}
