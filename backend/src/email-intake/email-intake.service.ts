import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'crypto';

@Injectable()
export class EmailIntakeService {
  private readonly logger = new Logger(EmailIntakeService.name);

  constructor(
    private prisma: PrismaService,
    private mailService: MailService,
    private config: ConfigService,
  ) {}

  async processIncomingEmail(params: {
    organizationId: string;
    senderEmail: string;
    senderName?: string;
    resumeFileName?: string;
  }) {
    const org = await this.prisma.organization.findUnique({
      where: { id: params.organizationId },
    });

    if (!org) {
      this.logger.warn(`Organization ${params.organizationId} not found`);
      return null;
    }

    const existing = await this.prisma.preRegistration.findFirst({
      where: {
        senderEmail: params.senderEmail,
        organizationId: params.organizationId,
        status: { in: ['PENDING', 'SENT', 'OPENED'] },
        expiresAt: { gt: new Date() },
      },
    });

    if (existing) {
      this.logger.log(
        `Active pre-registration already exists for ${params.senderEmail}`,
      );
      return existing;
    }

    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    const preRegistration = await this.prisma.preRegistration.create({
      data: {
        token,
        senderEmail: params.senderEmail,
        senderName: params.senderName,
        resumeFileName: params.resumeFileName,
        organizationId: params.organizationId,
        expiresAt,
      },
    });

    const appUrl = this.config.get('APP_URL', 'http://localhost:3000');
    const formUrl = `${appUrl}/candidatar/${token}`;

    const smtpConfig =
      org.imapHost && org.imapUser && org.imapPass
        ? {
            host: org.imapHost,
            port: org.imapPort || 587,
            user: org.imapUser,
            pass: org.imapPass,
          }
        : undefined;

    const sent = await this.mailService.sendPreRegistrationEmail({
      to: params.senderEmail,
      candidateName: params.senderName,
      organizationName: org.name,
      formUrl,
      fromEmail: org.emailInbox || org.imapUser || 'noreply@recruta.com',
      smtpConfig,
    });

    if (sent) {
      await this.prisma.preRegistration.update({
        where: { id: preRegistration.id },
        data: { status: 'SENT' },
      });
    }

    return preRegistration;
  }

  async checkInbox(organizationId: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
    });

    if (!org?.imapHost || !org?.imapUser || !org?.imapPass) {
      return {
        success: false,
        message: 'Configuracao IMAP nao encontrada para esta organizacao',
        processed: 0,
      };
    }

    try {
      const { ImapFlow } = await import('imapflow');
      const client = new ImapFlow({
        host: org.imapHost,
        port: org.imapPort || 993,
        secure: true,
        auth: { user: org.imapUser, pass: org.imapPass },
        logger: false,
      });

      await client.connect();
      const lock = await client.getMailboxLock('INBOX');
      let processed = 0;

      try {
        const since = new Date();
        since.setDate(since.getDate() - 7);

        for await (const message of client.fetch(
          { seen: false, since },
          { envelope: true },
        )) {
          const from = message.envelope?.from?.[0];
          if (!from?.address) continue;

          await this.processIncomingEmail({
            organizationId,
            senderEmail: from.address,
            senderName: from.name || undefined,
          });

          await client.messageFlagsAdd(message.seq, ['\\Seen'], {
            uid: false,
          });
          processed++;
        }
      } finally {
        lock.release();
      }

      await client.logout();

      return { success: true, processed, message: `${processed} emails processados` };
    } catch (error) {
      this.logger.error('IMAP check failed', error);
      return {
        success: false,
        message: `Erro ao conectar: ${error.message}`,
        processed: 0,
      };
    }
  }

  async getPreRegistrations(organizationId: string) {
    return this.prisma.preRegistration.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        candidate: { select: { id: true, name: true, email: true } },
      },
    });
  }
}
