import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { WebhooksService } from './webhooks.service';
import { CreateWebhookDto } from './dto/create-webhook.dto';
import { UpdateWebhookDto } from './dto/update-webhook.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser, JwtPayload } from '../common/decorators/current-user.decorator';
import { Roles, RolesGuard } from '../common/guards/roles.guard';

@Controller('webhooks')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Post()
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateWebhookDto) {
    return this.webhooksService.create(user.organizationId, dto);
  }

  @Get()
  findAll(@CurrentUser() user: JwtPayload) {
    return this.webhooksService.findAll(user.organizationId);
  }

  @Get('events')
  getAvailableEvents() {
    return this.webhooksService.getAvailableEvents();
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.webhooksService.findOne(id, user.organizationId);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateWebhookDto,
  ) {
    return this.webhooksService.update(id, user.organizationId, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.webhooksService.remove(id, user.organizationId);
  }

  @Patch(':id/toggle')
  toggleActive(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.webhooksService.toggleActive(id, user.organizationId);
  }

  @Post(':id/test')
  testWebhook(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.webhooksService.testWebhook(id, user.organizationId);
  }

  @Get(':id/deliveries')
  getDeliveries(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Query('limit') limit?: string,
  ) {
    return this.webhooksService.getDeliveries(id, user.organizationId, limit ? parseInt(limit) : 20);
  }

  @Post(':id/regenerate-secret')
  regenerateSecret(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.webhooksService.regenerateSecret(id, user.organizationId);
  }
}
