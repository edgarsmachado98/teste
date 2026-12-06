import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationType } from '@prisma/client';

@Injectable()
export class NotificationsService {
  constructor(private prisma: PrismaService) {}

  async create(data: {
    type: NotificationType;
    title: string;
    message: string;
    link?: string;
    organizationId: string;
    userId?: string;
  }) {
    return this.prisma.notification.create({ data });
  }

  async findAll(
    organizationId: string,
    userId: string,
    query: { read?: boolean; page?: number; limit?: number },
  ) {
    const { read, page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    const where = {
      organizationId,
      OR: [{ userId }, { userId: null }],
      ...(read !== undefined && { read }),
    };

    const [data, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({
        where: {
          organizationId,
          OR: [{ userId }, { userId: null }],
          read: false,
        },
      }),
    ]);

    return { data, total, unreadCount, page, totalPages: Math.ceil(total / limit) };
  }

  async getUnreadCount(organizationId: string, userId: string) {
    const count = await this.prisma.notification.count({
      where: {
        organizationId,
        OR: [{ userId }, { userId: null }],
        read: false,
      },
    });
    return { unread: count };
  }

  async markAsRead(id: string, organizationId: string) {
    return this.prisma.notification.updateMany({
      where: { id, organizationId },
      data: { read: true },
    });
  }

  async markAllAsRead(organizationId: string, userId: string) {
    return this.prisma.notification.updateMany({
      where: {
        organizationId,
        OR: [{ userId }, { userId: null }],
        read: false,
      },
      data: { read: true },
    });
  }

  async getRecent(organizationId: string, limit = 10) {
    return this.prisma.notification.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }
}
