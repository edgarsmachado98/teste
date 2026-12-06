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
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { EmailTemplatesService } from './email-templates.service';
import { CreateEmailTemplateDto } from './dto/create-email-template.dto';
import { UpdateEmailTemplateDto } from './dto/update-email-template.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser, JwtPayload } from '../common/decorators/current-user.decorator';

@ApiTags('Templates de Email')
@ApiBearerAuth()
@Controller('email-templates')
@UseGuards(JwtAuthGuard)
export class EmailTemplatesController {
  constructor(private readonly service: EmailTemplatesService) {}

  @Post()
  @ApiOperation({ summary: 'Criar template de email' })
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateEmailTemplateDto) {
    return this.service.create(user.organizationId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Listar templates' })
  findAll(
    @CurrentUser() user: JwtPayload,
    @Query('category') category?: string,
  ) {
    return this.service.findAll(user.organizationId, category);
  }

  @Get('variables')
  @ApiOperation({ summary: 'Variaveis disponiveis' })
  getVariables() {
    return this.service.getAvailableVariables();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Buscar template por ID' })
  findOne(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.service.findOne(id, user.organizationId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Atualizar template' })
  update(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateEmailTemplateDto,
  ) {
    return this.service.update(id, user.organizationId, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Excluir template' })
  remove(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.service.remove(id, user.organizationId);
  }

  @Post(':id/duplicate')
  @ApiOperation({ summary: 'Duplicar template' })
  duplicate(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.service.duplicate(id, user.organizationId);
  }

  @Post('preview')
  @ApiOperation({ summary: 'Pre-visualizar template com variaveis' })
  preview(@Body() data: { body: string; variables: Record<string, string> }) {
    return this.service.preview(data.body, data.variables);
  }

  @Post('seed-defaults')
  @ApiOperation({ summary: 'Criar templates padrao' })
  seedDefaults(@CurrentUser() user: JwtPayload) {
    return this.service.seedDefaults(user.organizationId);
  }
}
