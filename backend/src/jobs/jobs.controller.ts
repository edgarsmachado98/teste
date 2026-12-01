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
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { JobsService } from './jobs.service';
import { CreateJobDto } from './dto/create-job.dto';
import { UpdateJobDto } from './dto/update-job.dto';
import { QueryJobsDto } from './dto/query-jobs.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser, JwtPayload } from '../common/decorators/current-user.decorator';
import { Roles, RolesGuard } from '../common/guards/roles.guard';

@ApiTags('Vagas')
@ApiBearerAuth()
@Controller('jobs')
@UseGuards(JwtAuthGuard)
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Post()
  @ApiOperation({ summary: 'Criar nova vaga' })
  @ApiResponse({ status: 201, description: 'Vaga criada com sucesso' })
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateJobDto) {
    return this.jobsService.create(user.organizationId, user.sub, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Listar vagas com filtros e paginacao' })
  @ApiResponse({ status: 200, description: 'Lista de vagas' })
  findAll(@CurrentUser() user: JwtPayload, @Query() query: QueryJobsDto) {
    return this.jobsService.findAll(user.organizationId, query);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Estatisticas das vagas' })
  @ApiResponse({ status: 200, description: 'Contadores por status' })
  getStats(@CurrentUser() user: JwtPayload) {
    return this.jobsService.getStats(user.organizationId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Buscar vaga por ID' })
  @ApiResponse({ status: 200, description: 'Detalhes da vaga' })
  @ApiResponse({ status: 404, description: 'Vaga nao encontrada' })
  findOne(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.jobsService.findOne(id, user.organizationId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Atualizar vaga' })
  @ApiResponse({ status: 200, description: 'Vaga atualizada' })
  @ApiResponse({ status: 404, description: 'Vaga nao encontrada' })
  update(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateJobDto,
  ) {
    return this.jobsService.update(id, user.organizationId, dto);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.RECRUITER)
  @ApiOperation({ summary: 'Remover vaga' })
  @ApiResponse({ status: 200, description: 'Vaga removida' })
  @ApiResponse({ status: 404, description: 'Vaga nao encontrada' })
  remove(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.jobsService.remove(id, user.organizationId);
  }
}
