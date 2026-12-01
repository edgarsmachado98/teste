import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, JobStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateJobDto } from './dto/create-job.dto';
import { UpdateJobDto } from './dto/update-job.dto';
import { QueryJobsDto } from './dto/query-jobs.dto';

@Injectable()
export class JobsService {
  constructor(private prisma: PrismaService) {}

  async create(organizationId: string, userId: string, dto: CreateJobDto) {
    return this.prisma.$transaction(async (tx) => {
      const job = await tx.job.create({
        data: {
          ...dto,
          organizationId,
          createdById: userId,
        },
      });

      const defaultStages = await tx.pipelineStage.findMany({
        where: { organizationId, isDefault: true },
        orderBy: { order: 'asc' },
      });

      if (defaultStages.length > 0) {
        await tx.pipelineStage.createMany({
          data: defaultStages.map((stage) => ({
            name: stage.name,
            description: stage.description,
            order: stage.order,
            color: stage.color,
            isDefault: false,
            jobId: job.id,
            organizationId,
          })),
        });
      }

      return tx.job.findUnique({
        where: { id: job.id },
        include: {
          pipelineStages: { orderBy: { order: 'asc' } },
          _count: { select: { candidates: true } },
        },
      });
    });
  }

  async findAll(organizationId: string, query: QueryJobsDto) {
    const { status, department, search, page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.JobWhereInput = {
      organizationId,
      ...(status && { status }),
      ...(department && { department }),
      ...(search && {
        OR: [
          { title: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.job.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: { select: { candidates: true } },
          pipelineStages: { orderBy: { order: 'asc' } },
        },
      }),
      this.prisma.job.count({ where }),
    ]);

    return {
      data,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string, organizationId: string) {
    const job = await this.prisma.job.findFirst({
      where: { id, organizationId },
      include: {
        pipelineStages: { orderBy: { order: 'asc' } },
        candidates: {
          include: {
            candidate: true,
            stage: true,
          },
          orderBy: { appliedAt: 'desc' },
        },
        _count: { select: { candidates: true } },
      },
    });

    if (!job) {
      throw new NotFoundException('Vaga nao encontrada');
    }

    return job;
  }

  async update(id: string, organizationId: string, dto: UpdateJobDto) {
    await this.findOne(id, organizationId);

    const data: Prisma.JobUpdateInput = { ...dto };

    if (dto.status === JobStatus.CLOSED) {
      data.closedAt = new Date();
    }

    return this.prisma.job.update({
      where: { id },
      data,
      include: {
        pipelineStages: { orderBy: { order: 'asc' } },
        _count: { select: { candidates: true } },
      },
    });
  }

  async remove(id: string, organizationId: string) {
    await this.findOne(id, organizationId);
    return this.prisma.job.delete({ where: { id } });
  }

  async getStats(organizationId: string) {
    const [open, closed, draft, total] = await Promise.all([
      this.prisma.job.count({ where: { organizationId, status: JobStatus.OPEN } }),
      this.prisma.job.count({ where: { organizationId, status: JobStatus.CLOSED } }),
      this.prisma.job.count({ where: { organizationId, status: JobStatus.DRAFT } }),
      this.prisma.job.count({ where: { organizationId } }),
    ]);

    return { open, closed, draft, total };
  }
}
