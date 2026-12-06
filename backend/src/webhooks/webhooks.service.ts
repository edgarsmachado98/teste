import {
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateWebhookDto } from './dto/create-webhook.dto';
import { UpdateWebhookDto } from './dto/update-webhook.dto';
import { WebhookEvent } from '@prisma/client';
import * as crypto from 'crypto';

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(private prisma: PrismaService) {}

  async create(organizationId: string, dto: CreateWebhookDto) {
    const secret = crypto.randomBytes(32).toString('hex');
    return this.prisma.webhook.create({
      data: {
        name: dto.name,
        url: dto.url,
        secret,
        events: dto.events,
        isActive: dto.isActive ?? true,
        organizationId,
      },
    });
  }

  async findAll(organizationId: string) {
    return this.prisma.webhook.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { deliveries: true } },
      },
    });
  }

  async findOne(id: string, organizationId: string) {
    const webhook = await this.prisma.webhook.findFirst({
      where: { id, organizationId },
    });
    if (!webhook) throw new NotFoundException('Webhook nao encontrado');
    return webhook;
  }

  async update(id: string, organizationId: string, dto: UpdateWebhookDto) {
    await this.findOne(id, organizationId);
    return this.prisma.webhook.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: string, organizationId: string) {
    await this.findOne(id, organizationId);
    return this.prisma.webhook.delete({ where: { id } });
  }

  async toggleActive(id: string, organizationId: string) {
    const webhook = await this.findOne(id, organizationId);
    return this.prisma.webhook.update({
      where: { id },
      data: { isActive: !webhook.isActive },
    });
  }

  async getDeliveries(id: string, organizationId: string, limit = 20) {
    await this.findOne(id, organizationId);
    return this.prisma.webhookDelivery.findMany({
      where: { webhookId: id },
      orderBy: { deliveredAt: 'desc' },
      take: limit,
    });
  }

  async testWebhook(id: string, organizationId: string) {
    const webhook = await this.findOne(id, organizationId);
    const payload = {
      event: 'TEST',
      timestamp: new Date().toISOString(),
      data: {
        message: 'Teste de webhook do Recruta',
        organizationId,
      },
    };
    return this.deliverWebhook(webhook.id, webhook.url, webhook.secret, 'CANDIDATE_CREATED' as WebhookEvent, payload);
  }

  async dispatchEvent(organizationId: string, event: WebhookEvent, data: Record<string, any>) {
    const webhooks = await this.prisma.webhook.findMany({
      where: {
        organizationId,
        isActive: true,
        events: { has: event },
      },
    });

    const payload = {
      event,
      timestamp: new Date().toISOString(),
      data,
    };

    const results = await Promise.allSettled(
      webhooks.map((wh) => this.deliverWebhook(wh.id, wh.url, wh.secret, event, payload)),
    );

    this.logger.log(`Dispatched ${event} to ${webhooks.length} webhooks for org ${organizationId}`);
    return results;
  }

  private async deliverWebhook(
    webhookId: string,
    url: string,
    secret: string,
    event: WebhookEvent,
    payload: Record<string, any>,
  ) {
    const body = JSON.stringify(payload);
    const signature = crypto
      .createHmac('sha256', secret)
      .update(body)
      .digest('hex');

    const start = Date.now();
    let statusCode: number | undefined;
    let response: string | undefined;
    let success = false;
    let error: string | undefined;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': `sha256=${signature}`,
          'X-Webhook-Event': event,
          'X-Webhook-Delivery': crypto.randomUUID(),
          'User-Agent': 'Recruta-Webhooks/1.0',
        },
        body,
        signal: controller.signal,
      });

      clearTimeout(timeout);
      statusCode = res.status;
      response = await res.text().catch(() => '');
      if (response && response.length > 1000) response = response.substring(0, 1000);
      success = res.ok;
    } catch (err) {
      error = err instanceof Error ? err.message : 'Erro desconhecido';
    }

    const duration = Date.now() - start;

    return this.prisma.webhookDelivery.create({
      data: {
        webhookId,
        event,
        payload: payload as any,
        statusCode,
        response,
        success,
        duration,
        error,
      },
    });
  }

  getAvailableEvents() {
    return [
      { value: 'CANDIDATE_CREATED', label: 'Candidato criado', description: 'Quando um novo candidato e cadastrado' },
      { value: 'CANDIDATE_UPDATED', label: 'Candidato atualizado', description: 'Quando dados do candidato sao alterados' },
      { value: 'APPLICATION_RECEIVED', label: 'Candidatura recebida', description: 'Quando um candidato se aplica a uma vaga' },
      { value: 'STAGE_CHANGED', label: 'Etapa alterada', description: 'Quando um candidato muda de etapa no pipeline' },
      { value: 'JOB_CREATED', label: 'Vaga criada', description: 'Quando uma nova vaga e criada' },
      { value: 'JOB_OPENED', label: 'Vaga aberta', description: 'Quando uma vaga e publicada' },
      { value: 'JOB_CLOSED', label: 'Vaga encerrada', description: 'Quando uma vaga e fechada' },
      { value: 'INTERVIEW_SCHEDULED', label: 'Entrevista agendada', description: 'Quando uma entrevista e agendada' },
      { value: 'EVALUATION_SUBMITTED', label: 'Avaliacao enviada', description: 'Quando um parecer e registrado' },
      { value: 'OFFER_CREATED', label: 'Proposta criada', description: 'Quando uma proposta e enviada' },
      { value: 'OFFER_ACCEPTED', label: 'Proposta aceita', description: 'Quando o candidato aceita a proposta' },
      { value: 'OFFER_REJECTED', label: 'Proposta recusada', description: 'Quando o candidato recusa a proposta' },
    ];
  }

  async regenerateSecret(id: string, organizationId: string) {
    await this.findOne(id, organizationId);
    const secret = crypto.randomBytes(32).toString('hex');
    return this.prisma.webhook.update({
      where: { id },
      data: { secret },
    });
  }
}
