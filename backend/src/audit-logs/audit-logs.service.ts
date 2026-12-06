import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditAction } from '@prisma/client';

export interface CreateAuditLogData {
  action: AuditAction;
  entity: string;
  entityId?: string;
  description: string;
  metadata?: Record<string, any>;
  userId?: string;
  organizationId: string;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuditLogsService {
  constructor(private prisma: PrismaService) {}

  async log(data: CreateAuditLogData) {
    return this.prisma.auditLog.create({
      data: {
        action: data.action,
        entity: data.entity,
        entityId: data.entityId,
        description: data.description,
        metadata: data.metadata as any,
        userId: data.userId,
        organizationId: data.organizationId,
        ipAddress: data.ipAddress,
        userAgent: data.userAgent,
      },
    });
  }

  async findAll(
    organizationId: string,
    query: {
      page?: number;
      limit?: number;
      action?: AuditAction;
      entity?: string;
      userId?: string;
      startDate?: string;
      endDate?: string;
      search?: string;
    },
  ) {
    const page = query.page || 1;
    const limit = query.limit || 25;
    const skip = (page - 1) * limit;

    const where: any = { organizationId };

    if (query.action) where.action = query.action;
    if (query.entity) where.entity = query.entity;
    if (query.userId) where.userId = query.userId;
    if (query.search) {
      where.description = { contains: query.search, mode: 'insensitive' };
    }
    if (query.startDate || query.endDate) {
      where.createdAt = {};
      if (query.startDate) where.createdAt.gte = new Date(query.startDate);
      if (query.endDate) where.createdAt.lte = new Date(query.endDate);
    }

    const [data, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return {
      data,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getStats(organizationId: string) {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(todayStart);
    weekStart.setDate(weekStart.getDate() - 7);

    const [totalLogs, todayLogs, weekLogs, actionCounts, entityCounts, recentUsers] = await Promise.all([
      this.prisma.auditLog.count({ where: { organizationId } }),
      this.prisma.auditLog.count({ where: { organizationId, createdAt: { gte: todayStart } } }),
      this.prisma.auditLog.count({ where: { organizationId, createdAt: { gte: weekStart } } }),
      this.prisma.auditLog.groupBy({
        by: ['action'],
        where: { organizationId, createdAt: { gte: weekStart } },
        _count: true,
        orderBy: { _count: { action: 'desc' } },
      }),
      this.prisma.auditLog.groupBy({
        by: ['entity'],
        where: { organizationId, createdAt: { gte: weekStart } },
        _count: true,
        orderBy: { _count: { entity: 'desc' } },
        take: 8,
      }),
      this.prisma.auditLog.findMany({
        where: { organizationId, userId: { not: null } },
        select: { userId: true, user: { select: { name: true } } },
        distinct: ['userId'],
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
    ]);

    return {
      totalLogs,
      todayLogs,
      weekLogs,
      actionCounts: actionCounts.map((a) => ({ action: a.action, count: a._count })),
      entityCounts: entityCounts.map((e) => ({ entity: e.entity, count: e._count })),
      recentUsers: recentUsers.map((u) => ({ id: u.userId, name: u.user?.name })),
    };
  }

  async getEntities(organizationId: string) {
    const result = await this.prisma.auditLog.findMany({
      where: { organizationId },
      select: { entity: true },
      distinct: ['entity'],
      orderBy: { entity: 'asc' },
    });
    return result.map((r) => r.entity);
  }
}
