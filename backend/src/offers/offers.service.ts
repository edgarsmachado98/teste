import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOfferDto } from './dto/create-offer.dto';
import { UpdateOfferDto } from './dto/update-offer.dto';

@Injectable()
export class OffersService {
  constructor(private prisma: PrismaService) {}

  private readonly includeRelations = {
    candidateJob: {
      include: {
        candidate: {
          select: { id: true, name: true, email: true, phone: true, whatsapp: true },
        },
        job: {
          select: { id: true, title: true, department: true, location: true },
        },
        stage: { select: { id: true, name: true, color: true } },
      },
    },
    createdBy: { select: { id: true, name: true, email: true } },
    approvedBy: { select: { id: true, name: true, email: true } },
  };

  async create(dto: CreateOfferDto, userId: string, organizationId: string) {
    const candidateJob = await this.prisma.candidateJob.findFirst({
      where: { id: dto.candidateJobId },
      include: { job: { select: { organizationId: true } } },
    });

    if (!candidateJob || candidateJob.job.organizationId !== organizationId) {
      throw new NotFoundException('Candidatura nao encontrada');
    }

    const existing = await this.prisma.offer.findFirst({
      where: {
        candidateJobId: dto.candidateJobId,
        status: { in: ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'SENT'] },
        organizationId,
      },
    });
    if (existing) {
      throw new BadRequestException('Ja existe uma oferta ativa para esta candidatura');
    }

    const data: any = {
      candidateJob: { connect: { id: dto.candidateJobId } },
      createdBy: { connect: { id: userId } },
      organization: { connect: { id: organizationId } },
      salary: dto.salary,
      status: 'DRAFT',
    };
    if (dto.currency) data.currency = dto.currency;
    if (dto.contractType) data.contractType = dto.contractType;
    if (dto.benefits) data.benefits = dto.benefits;
    if (dto.startDate) data.startDate = new Date(dto.startDate);
    if (dto.expiresAt) data.expiresAt = new Date(dto.expiresAt);
    if (dto.workSchedule) data.workSchedule = dto.workSchedule;
    if (dto.workShift) data.workShift = dto.workShift;
    if (dto.workMode) data.workMode = dto.workMode;
    if (dto.department) data.department = dto.department;
    if (dto.position) data.position = dto.position;
    if (dto.notes) data.notes = dto.notes;

    return this.prisma.offer.create({
      data,
      include: this.includeRelations,
    });
  }

  async findAll(organizationId: string, filters?: {
    status?: string;
    candidateJobId?: string;
  }) {
    const where: any = { organizationId };
    if (filters?.status) where.status = filters.status;
    if (filters?.candidateJobId) where.candidateJobId = filters.candidateJobId;

    return this.prisma.offer.findMany({
      where,
      include: this.includeRelations,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, organizationId: string) {
    const offer = await this.prisma.offer.findFirst({
      where: { id, organizationId },
      include: this.includeRelations,
    });
    if (!offer) throw new NotFoundException('Oferta nao encontrada');
    return offer;
  }

  async getStats(organizationId: string) {
    const [total, draft, sent, accepted, rejected] = await Promise.all([
      this.prisma.offer.count({ where: { organizationId } }),
      this.prisma.offer.count({ where: { organizationId, status: 'DRAFT' } }),
      this.prisma.offer.count({ where: { organizationId, status: 'SENT' } }),
      this.prisma.offer.count({ where: { organizationId, status: 'ACCEPTED' } }),
      this.prisma.offer.count({ where: { organizationId, status: 'REJECTED' } }),
    ]);
    const acceptanceRate = (accepted + rejected) > 0
      ? Math.round((accepted / (accepted + rejected)) * 100)
      : null;
    return { total, draft, sent, accepted, rejected, acceptanceRate };
  }

  async update(id: string, dto: UpdateOfferDto, userId: string, organizationId: string) {
    const offer = await this.prisma.offer.findFirst({
      where: { id, organizationId },
    });
    if (!offer) throw new NotFoundException('Oferta nao encontrada');

    const data: any = {};
    if (dto.salary != null) data.salary = dto.salary;
    if (dto.currency) data.currency = dto.currency;
    if (dto.contractType) data.contractType = dto.contractType;
    if (dto.benefits != null) data.benefits = dto.benefits;
    if (dto.startDate) data.startDate = new Date(dto.startDate);
    if (dto.expiresAt) data.expiresAt = new Date(dto.expiresAt);
    if (dto.workSchedule) data.workSchedule = dto.workSchedule;
    if (dto.workShift) data.workShift = dto.workShift;
    if (dto.workMode) data.workMode = dto.workMode;
    if (dto.department) data.department = dto.department;
    if (dto.position) data.position = dto.position;
    if (dto.notes != null) data.notes = dto.notes;
    if (dto.rejectionReason) data.rejectionReason = dto.rejectionReason;

    if (dto.status) {
      this.validateTransition(offer.status, dto.status, userId);
      data.status = dto.status;

      if (dto.status === 'APPROVED') {
        data.approvedBy = { connect: { id: userId } };
        data.approvedAt = new Date();
      } else if (dto.status === 'SENT') {
        data.sentAt = new Date();
      } else if (dto.status === 'ACCEPTED' || dto.status === 'REJECTED') {
        data.respondedAt = new Date();
      }
    }

    return this.prisma.offer.update({
      where: { id },
      data,
      include: this.includeRelations,
    });
  }

  async remove(id: string, organizationId: string) {
    const offer = await this.prisma.offer.findFirst({
      where: { id, organizationId },
    });
    if (!offer) throw new NotFoundException('Oferta nao encontrada');

    if (!['DRAFT', 'WITHDRAWN'].includes(offer.status)) {
      throw new BadRequestException('Apenas ofertas em rascunho ou retiradas podem ser removidas');
    }

    return this.prisma.offer.delete({ where: { id } });
  }

  private validateTransition(current: string, next: string, userId: string) {
    const allowed: Record<string, string[]> = {
      DRAFT: ['PENDING_APPROVAL', 'SENT', 'WITHDRAWN'],
      PENDING_APPROVAL: ['APPROVED', 'DRAFT', 'WITHDRAWN'],
      APPROVED: ['SENT', 'WITHDRAWN'],
      SENT: ['ACCEPTED', 'REJECTED', 'WITHDRAWN', 'EXPIRED'],
      ACCEPTED: [],
      REJECTED: ['DRAFT'],
      EXPIRED: ['DRAFT'],
      WITHDRAWN: ['DRAFT'],
    };

    if (!allowed[current]?.includes(next)) {
      throw new BadRequestException(
        `Transicao de status invalida: ${current} -> ${next}`,
      );
    }
  }
}
