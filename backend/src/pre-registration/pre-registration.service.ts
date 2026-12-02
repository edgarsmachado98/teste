import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SubmitPreRegistrationDto } from './dto/submit-pre-registration.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class PreRegistrationService {
  constructor(private prisma: PrismaService) {}

  async getFormData(token: string) {
    const preReg = await this.prisma.preRegistration.findUnique({
      where: { token },
      include: {
        organization: {
          select: { id: true, name: true, logo: true },
        },
      },
    });

    if (!preReg) {
      throw new NotFoundException('Link de pre-cadastro nao encontrado');
    }

    if (preReg.status === 'COMPLETED') {
      throw new BadRequestException('Este pre-cadastro ja foi preenchido');
    }

    if (preReg.expiresAt < new Date()) {
      throw new BadRequestException(
        'Este link expirou. Por favor, envie seu curriculo novamente.',
      );
    }

    if (preReg.status !== 'OPENED') {
      await this.prisma.preRegistration.update({
        where: { id: preReg.id },
        data: { status: 'OPENED' },
      });
    }

    const openJobs = await this.prisma.job.findMany({
      where: {
        organizationId: preReg.organizationId,
        status: 'OPEN',
      },
      select: {
        id: true,
        title: true,
        department: true,
        location: true,
        workMode: true,
        workSchedule: true,
        workShift: true,
        contractType: true,
      },
      orderBy: { title: 'asc' },
    });

    return {
      preRegistration: {
        senderEmail: preReg.senderEmail,
        senderName: preReg.senderName,
        organizationName: preReg.organization.name,
        organizationLogo: preReg.organization.logo,
      },
      openJobs,
    };
  }

  async submit(token: string, dto: SubmitPreRegistrationDto) {
    const preReg = await this.prisma.preRegistration.findUnique({
      where: { token },
      include: { organization: true },
    });

    if (!preReg) {
      throw new NotFoundException('Link de pre-cadastro nao encontrado');
    }

    if (preReg.status === 'COMPLETED') {
      throw new BadRequestException('Este pre-cadastro ja foi preenchido');
    }

    if (preReg.expiresAt < new Date()) {
      throw new BadRequestException('Este link expirou');
    }

    const candidateData: Prisma.CandidateCreateInput = {
      name: dto.name,
      email: dto.email,
      phone: dto.phone,
      whatsapp: dto.whatsapp,
      birthDate: dto.birthDate ? new Date(dto.birthDate) : undefined,
      cpf: dto.cpf,
      gender: dto.gender,
      city: dto.city,
      state: dto.state,
      zipCode: dto.zipCode,
      address: dto.address,
      linkedinUrl: dto.linkedinUrl,
      portfolioUrl: dto.portfolioUrl,
      coverLetter: dto.coverLetter,
      skills: dto.skills || [],
      languages: dto.languages as any,
      experienceYears: dto.experienceYears,
      education: dto.education as any,
      experience: dto.experience as any,
      salaryExpectation: dto.salaryExpectation,
      availabilityDate: dto.availabilityDate,
      isPCD: dto.isPCD || false,
      pcdDescription: dto.pcdDescription,
      hasOwnVehicle: dto.hasOwnVehicle || false,
      driverLicense: dto.driverLicense,
      availableForTravel: dto.availableForTravel || false,
      referralName: dto.referralName,
      referralContact: dto.referralContact,
      source: dto.referralName ? 'REFERRAL' : 'EMAIL',
      organization: { connect: { id: preReg.organizationId } },
    };

    let candidate = await this.prisma.candidate.findFirst({
      where: {
        email: dto.email,
        organizationId: preReg.organizationId,
      },
    });

    if (candidate) {
      candidate = await this.prisma.candidate.update({
        where: { id: candidate.id },
        data: {
          ...candidateData,
          organization: undefined,
        },
      });
    } else {
      candidate = await this.prisma.candidate.create({
        data: candidateData,
      });
    }

    if (dto.jobId) {
      const firstStage = await this.prisma.pipelineStage.findFirst({
        where: {
          organizationId: preReg.organizationId,
          OR: [{ jobId: dto.jobId }, { jobId: null, isDefault: true }],
        },
        orderBy: [{ jobId: 'desc' }, { order: 'asc' }],
      });

      if (firstStage) {
        const existingApplication = await this.prisma.candidateJob.findFirst({
          where: { candidateId: candidate.id, jobId: dto.jobId },
        });

        if (!existingApplication) {
          const candidateJob = await this.prisma.candidateJob.create({
            data: {
              candidateId: candidate.id,
              jobId: dto.jobId,
              stageId: firstStage.id,
            },
          });

          await this.prisma.stageHistory.create({
            data: {
              candidateJobId: candidateJob.id,
              toStageId: firstStage.id,
              notes: 'Candidatura via pre-cadastro por email',
            },
          });
        }
      }
    }

    await this.prisma.preRegistration.update({
      where: { id: preReg.id },
      data: {
        status: 'COMPLETED',
        candidateId: candidate.id,
        completedAt: new Date(),
      },
    });

    return {
      success: true,
      message: 'Pre-cadastro realizado com sucesso!',
      candidateId: candidate.id,
    };
  }
}
