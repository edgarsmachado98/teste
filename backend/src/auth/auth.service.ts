import {
  Injectable,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { UserRole } from '@prisma/client';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private auditLogs: AuditLogsService,
  ) {}

  async register(dto: RegisterDto) {
    const slug = dto.organizationName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    const existingOrg = await this.prisma.organization.findUnique({
      where: { slug },
    });

    if (existingOrg) {
      throw new ConflictException('Ja existe uma organizacao com esse nome');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 12);

    const result = await this.prisma.$transaction(async (tx) => {
      const organization = await tx.organization.create({
        data: {
          name: dto.organizationName,
          slug,
          document: dto.document,
        },
      });

      const defaultStages = [
        { name: 'Novo', order: 1, color: '#6B7280' },
        { name: 'Triagem', order: 2, color: '#3B82F6' },
        { name: 'Entrevista RH', order: 3, color: '#8B5CF6' },
        { name: 'Teste Tecnico', order: 4, color: '#F59E0B' },
        { name: 'Entrevista Gestor', order: 5, color: '#10B981' },
        { name: 'Proposta', order: 6, color: '#EC4899' },
        { name: 'Contratado', order: 7, color: '#059669' },
        { name: 'Reprovado', order: 8, color: '#EF4444' },
      ];

      await tx.pipelineStage.createMany({
        data: defaultStages.map((stage) => ({
          ...stage,
          isDefault: true,
          organizationId: organization.id,
        })),
      });

      const user = await tx.user.create({
        data: {
          email: dto.email,
          password: hashedPassword,
          name: dto.name,
          role: UserRole.ADMIN,
          organizationId: organization.id,
        },
      });

      return { user, organization };
    });

    const token = this.generateToken(
      result.user.id,
      result.user.email,
      result.organization.id,
      result.user.role,
    );

    return {
      access_token: token,
      user: {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
        role: result.user.role,
      },
      organization: {
        id: result.organization.id,
        name: result.organization.name,
        slug: result.organization.slug,
      },
    };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findFirst({
      where: { email: dto.email, isActive: true },
      include: { organization: true },
    });

    if (!user) {
      throw new UnauthorizedException('Credenciais invalidas');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.password);

    if (!passwordValid) {
      throw new UnauthorizedException('Credenciais invalidas');
    }

    const token = this.generateToken(
      user.id,
      user.email,
      user.organizationId,
      user.role,
    );

    this.auditLogs.log({
      action: 'LOGIN',
      entity: 'User',
      entityId: user.id,
      description: `${user.name} realizou login`,
      organizationId: user.organizationId,
      userId: user.id,
    }).catch(() => {});

    return {
      access_token: token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      organization: {
        id: user.organization.id,
        name: user.organization.name,
        slug: user.organization.slug,
      },
    };
  }

  private generateToken(
    userId: string,
    email: string,
    organizationId: string,
    role: string,
  ): string {
    return this.jwtService.sign({
      sub: userId,
      email,
      organizationId,
      role,
    });
  }
}
