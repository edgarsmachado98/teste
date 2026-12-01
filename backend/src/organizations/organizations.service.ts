import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateOrganizationDto } from './dto/update-organization.dto';

@Injectable()
export class OrganizationsService {
  constructor(private prisma: PrismaService) {}

  async findOne(organizationId: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      include: {
        _count: {
          select: {
            users: true,
            jobs: true,
            candidates: true,
          },
        },
      },
    });

    if (!org) {
      throw new NotFoundException('Organizacao nao encontrada');
    }

    return org;
  }

  async update(organizationId: string, dto: UpdateOrganizationDto) {
    return this.prisma.organization.update({
      where: { id: organizationId },
      data: dto,
    });
  }

  async getDashboard(organizationId: string) {
    const [
      totalJobs,
      openJobs,
      totalCandidates,
      newCandidatesThisMonth,
      candidatesByStage,
    ] = await Promise.all([
      this.prisma.job.count({ where: { organizationId } }),
      this.prisma.job.count({
        where: { organizationId, status: 'OPEN' },
      }),
      this.prisma.candidate.count({ where: { organizationId } }),
      this.prisma.candidate.count({
        where: {
          organizationId,
          createdAt: {
            gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
          },
        },
      }),
      this.prisma.candidateJob.groupBy({
        by: ['stageId'],
        where: {
          job: { organizationId },
        },
        _count: { id: true },
      }),
    ]);

    const stages = await this.prisma.pipelineStage.findMany({
      where: { organizationId, isDefault: true, jobId: null },
      orderBy: { order: 'asc' },
    });

    const stageStats = stages.map((stage) => {
      const count =
        candidatesByStage.find((c) => c.stageId === stage.id)?._count.id || 0;
      return { stage: stage.name, color: stage.color, count };
    });

    return {
      totalJobs,
      openJobs,
      totalCandidates,
      newCandidatesThisMonth,
      candidatesByStage: stageStats,
    };
  }
}
