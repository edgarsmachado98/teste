import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class CareersService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  async getOrganization(slug: string) {
    const org = await this.prisma.organization.findUnique({
      where: { slug },
      select: { id: true, name: true, slug: true, logo: true },
    });
    if (!org) throw new NotFoundException('Empresa nao encontrada');
    return org;
  }

  async listOpenJobs(slug: string, query?: string, department?: string) {
    const org = await this.getOrganization(slug);

    const where: Prisma.JobWhereInput = {
      organizationId: org.id,
      status: 'OPEN',
      ...(query && {
        OR: [
          { title: { contains: query, mode: 'insensitive' } },
          { department: { contains: query, mode: 'insensitive' } },
          { location: { contains: query, mode: 'insensitive' } },
        ],
      }),
      ...(department && { department: { equals: department, mode: 'insensitive' } }),
    };

    const [jobs, departments] = await Promise.all([
      this.prisma.job.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          description: true,
          location: true,
          workMode: true,
          contractType: true,
          department: true,
          salaryMin: true,
          salaryMax: true,
          numberOfPositions: true,
          createdAt: true,
        },
      }),
      this.prisma.job.groupBy({
        by: ['department'],
        where: { organizationId: org.id, status: 'OPEN', department: { not: null } },
        _count: { id: true },
      }),
    ]);

    return {
      organization: org,
      jobs,
      departments: departments
        .filter(d => d.department)
        .map(d => ({ name: d.department!, count: d._count.id })),
    };
  }

  async getJobDetail(slug: string, jobId: string) {
    const org = await this.getOrganization(slug);

    const job = await this.prisma.job.findFirst({
      where: { id: jobId, organizationId: org.id, status: 'OPEN' },
      select: {
        id: true,
        title: true,
        description: true,
        requirements: true,
        responsibilities: true,
        location: true,
        workMode: true,
        workSchedule: true,
        workShift: true,
        salaryMin: true,
        salaryMax: true,
        contractType: true,
        department: true,
        numberOfPositions: true,
        createdAt: true,
      },
    });

    if (!job) throw new NotFoundException('Vaga nao encontrada');

    return { organization: org, job };
  }

  async applyPublic(slug: string, jobId: string, data: {
    name: string;
    email: string;
    phone?: string;
    linkedinUrl?: string;
    city?: string;
    state?: string;
    skills?: string[];
    experienceYears?: number;
    salaryExpectation?: number;
    coverLetter?: string;
  }) {
    const org = await this.getOrganization(slug);

    const job = await this.prisma.job.findFirst({
      where: { id: jobId, organizationId: org.id, status: 'OPEN' },
    });
    if (!job) throw new NotFoundException('Vaga nao encontrada ou encerrada');

    let candidate = await this.prisma.candidate.findFirst({
      where: { email: data.email, organizationId: org.id },
    });

    if (!candidate) {
      candidate = await this.prisma.candidate.create({
        data: {
          name: data.name,
          email: data.email,
          phone: data.phone,
          linkedinUrl: data.linkedinUrl,
          city: data.city,
          state: data.state,
          skills: data.skills || [],
          experienceYears: data.experienceYears,
          salaryExpectation: data.salaryExpectation,
          coverLetter: data.coverLetter,
          source: 'WEBSITE',
          organizationId: org.id,
        },
      });
    }

    const firstStage = await this.prisma.pipelineStage.findFirst({
      where: {
        organizationId: org.id,
        OR: [{ jobId: job.id }, { jobId: null, isDefault: true }],
      },
      orderBy: [{ jobId: 'desc' }, { order: 'asc' }],
    });

    if (!firstStage) {
      throw new NotFoundException('Pipeline nao configurado para esta vaga');
    }

    try {
      const candidateJob = await this.prisma.candidateJob.create({
        data: {
          candidateId: candidate.id,
          jobId: job.id,
          stageId: firstStage.id,
        },
      });

      await this.prisma.stageHistory.create({
        data: {
          candidateJobId: candidateJob.id,
          toStageId: firstStage.id,
          notes: 'Candidatura via pagina de carreiras',
        },
      });

      this.notifications.create({
        type: 'NEW_APPLICATION',
        title: 'Nova candidatura',
        message: `${data.name} se candidatou para ${job.title} via pagina de carreiras`,
        link: `/dashboard/candidatos`,
        organizationId: org.id,
      }).catch(() => {});

      return { success: true, message: 'Candidatura enviada com sucesso!' };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Voce ja se candidatou para esta vaga');
      }
      throw error;
    }
  }
}
