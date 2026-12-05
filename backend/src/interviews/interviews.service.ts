import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateInterviewDto } from './dto/create-interview.dto';
import { UpdateInterviewDto } from './dto/update-interview.dto';

@Injectable()
export class InterviewsService {
  constructor(private prisma: PrismaService) {}

  private readonly includeRelations = {
    candidateJob: {
      include: {
        candidate: { select: { id: true, name: true, email: true, phone: true, whatsapp: true } },
        job: { select: { id: true, title: true, department: true, location: true } },
        stage: { select: { id: true, name: true, color: true } },
      },
    },
    interviewer: { select: { id: true, name: true, email: true } },
  };

  async create(dto: CreateInterviewDto, organizationId: string) {
    const candidateJob = await this.prisma.candidateJob.findFirst({
      where: { id: dto.candidateJobId },
      include: { job: { select: { organizationId: true } } },
    });

    if (!candidateJob || candidateJob.job.organizationId !== organizationId) {
      throw new NotFoundException('Candidatura nao encontrada');
    }

    return this.prisma.interview.create({
      data: {
        candidateJobId: dto.candidateJobId,
        type: dto.type,
        scheduledAt: new Date(dto.scheduledAt),
        duration: dto.duration || 60,
        location: dto.location,
        meetingLink: dto.meetingLink,
        interviewerName: dto.interviewerName,
        interviewerId: dto.interviewerId,
        notes: dto.notes,
        organizationId,
      },
      include: this.includeRelations,
    });
  }

  async findAll(organizationId: string, filters?: { status?: string; from?: string; to?: string; jobId?: string }) {
    const where: any = { organizationId };

    if (filters?.status) {
      where.status = filters.status;
    }

    if (filters?.from || filters?.to) {
      where.scheduledAt = {};
      if (filters.from) where.scheduledAt.gte = new Date(filters.from);
      if (filters.to) where.scheduledAt.lte = new Date(filters.to);
    }

    if (filters?.jobId) {
      where.candidateJob = { jobId: filters.jobId };
    }

    return this.prisma.interview.findMany({
      where,
      include: this.includeRelations,
      orderBy: { scheduledAt: 'asc' },
    });
  }

  async findOne(id: string, organizationId: string) {
    const interview = await this.prisma.interview.findFirst({
      where: { id, organizationId },
      include: this.includeRelations,
    });

    if (!interview) throw new NotFoundException('Entrevista nao encontrada');
    return interview;
  }

  async update(id: string, dto: UpdateInterviewDto, organizationId: string) {
    const interview = await this.prisma.interview.findFirst({
      where: { id, organizationId },
    });

    if (!interview) throw new NotFoundException('Entrevista nao encontrada');

    const data: any = { ...dto };
    if (dto.scheduledAt) data.scheduledAt = new Date(dto.scheduledAt);

    return this.prisma.interview.update({
      where: { id },
      data,
      include: this.includeRelations,
    });
  }

  async remove(id: string, organizationId: string) {
    const interview = await this.prisma.interview.findFirst({
      where: { id, organizationId },
    });

    if (!interview) throw new NotFoundException('Entrevista nao encontrada');

    return this.prisma.interview.delete({ where: { id } });
  }

  async getUpcoming(organizationId: string, days: number = 7) {
    const now = new Date();
    const until = new Date();
    until.setDate(until.getDate() + days);

    return this.prisma.interview.findMany({
      where: {
        organizationId,
        scheduledAt: { gte: now, lte: until },
        status: { in: ['SCHEDULED', 'CONFIRMED'] },
      },
      include: this.includeRelations,
      orderBy: { scheduledAt: 'asc' },
    });
  }

  async getByCandidate(candidateId: string, organizationId: string) {
    return this.prisma.interview.findMany({
      where: {
        organizationId,
        candidateJob: { candidateId },
      },
      include: this.includeRelations,
      orderBy: { scheduledAt: 'desc' },
    });
  }
}
