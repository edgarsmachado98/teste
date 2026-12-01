import { Controller, Get, Patch, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { OrganizationsService } from './organizations.service';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  CurrentUser,
  JwtPayload,
} from '../common/decorators/current-user.decorator';

@ApiTags('Organizacao')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  @Get('me')
  @ApiOperation({ summary: 'Dados da organizacao do usuario logado' })
  findOne(@CurrentUser() user: JwtPayload) {
    return this.organizationsService.findOne(user.organizationId);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Atualizar dados da organizacao' })
  update(
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateOrganizationDto,
  ) {
    return this.organizationsService.update(user.organizationId, dto);
  }

  @Get('dashboard')
  @ApiOperation({ summary: 'Dashboard com metricas da organizacao' })
  getDashboard(@CurrentUser() user: JwtPayload) {
    return this.organizationsService.getDashboard(user.organizationId);
  }
}
