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
import { CandidatesService } from './candidates.service';
import { CreateCandidateDto } from './dto/create-candidate.dto';
import { UpdateCandidateDto } from './dto/update-candidate.dto';
import { QueryCandidatesDto } from './dto/query-candidates.dto';
import { ApplyCandidateDto } from './dto/apply-candidate.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser, JwtPayload } from '../common/decorators/current-user.decorator';
import { Roles, RolesGuard } from '../common/guards/roles.guard';

@ApiTags('Candidatos')
@ApiBearerAuth()
@Controller('candidates')
export class CandidatesController {
  constructor(private readonly candidatesService: CandidatesService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Cadastrar novo candidato' })
  @ApiResponse({ status: 201, description: 'Candidato criado' })
  @ApiResponse({ status: 409, description: 'Email ja cadastrado' })
  create(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateCandidateDto,
  ) {
    return this.candidatesService.create(user.organizationId, dto);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Listar candidatos com filtros e paginacao' })
  findAll(
    @CurrentUser() user: JwtPayload,
    @Query() query: QueryCandidatesDto,
  ) {
    return this.candidatesService.findAll(user.organizationId, query);
  }

  @Get('stats')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Estatisticas de candidatos' })
  getStats(@CurrentUser() user: JwtPayload) {
    return this.candidatesService.getStats(user.organizationId);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Detalhes de um candidato' })
  @ApiResponse({ status: 404, description: 'Candidato nao encontrado' })
  findOne(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.candidatesService.findOne(id, user.organizationId);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Atualizar dados do candidato' })
  update(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateCandidateDto,
  ) {
    return this.candidatesService.update(id, user.organizationId, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.RECRUITER)
  @ApiOperation({ summary: 'Remover candidato' })
  remove(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.candidatesService.remove(id, user.organizationId);
  }

  @Patch(':id/talent-pool')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Adicionar/remover do banco de talentos' })
  toggleTalentPool(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.candidatesService.toggleTalentPool(id, user.organizationId);
  }

  @Patch(':id/tags')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Atualizar tags do candidato' })
  updateTags(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: { tags: string[] },
  ) {
    return this.candidatesService.updateTags(id, user.organizationId, body.tags);
  }

  @Post(':id/apply')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Vincular candidato a uma vaga' })
  @ApiResponse({ status: 201, description: 'Candidatura registrada' })
  @ApiResponse({ status: 409, description: 'Ja aplicou para esta vaga' })
  applyToJob(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: ApplyCandidateDto,
  ) {
    return this.candidatesService.applyToJob(id, user.organizationId, dto);
  }
}
