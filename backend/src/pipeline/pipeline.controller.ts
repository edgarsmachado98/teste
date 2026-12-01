import {
  Controller,
  Get,
  Post,
  Patch,
  Put,
  Delete,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { PipelineService } from './pipeline.service';
import { MoveCandidateDto } from './dto/move-candidate.dto';
import { CreateStageDto } from './dto/create-stage.dto';
import { UpdateStageDto } from './dto/update-stage.dto';
import {
  CurrentUser,
  JwtPayload,
} from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { UserRole } from '@prisma/client';

@ApiTags('Pipeline')
@ApiBearerAuth()
@Controller('pipeline')
export class PipelineController {
  constructor(private readonly pipelineService: PipelineService) {}

  @Get('defaults')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Listar etapas padrao da organizacao' })
  @ApiResponse({ status: 200, description: 'Etapas padrao retornadas' })
  getDefaultStages(@CurrentUser() user: JwtPayload) {
    return this.pipelineService.getDefaultStages(user.organizationId);
  }

  @Get('jobs/:jobId')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Obter pipeline (kanban) de uma vaga' })
  @ApiResponse({ status: 200, description: 'Pipeline retornado' })
  getJobPipeline(
    @Param('jobId') jobId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.pipelineService.getJobPipeline(jobId, user.organizationId);
  }

  @Post('jobs/:jobId/stages')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Criar nova etapa para uma vaga' })
  @ApiResponse({ status: 201, description: 'Etapa criada' })
  createStage(
    @Param('jobId') jobId: string,
    @Body() dto: CreateStageDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.pipelineService.createStage(
      jobId,
      user.organizationId,
      dto,
    );
  }

  @Put('jobs/:jobId/stages/reorder')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Reordenar etapas de uma vaga' })
  @ApiResponse({ status: 200, description: 'Etapas reordenadas' })
  reorderStages(
    @Param('jobId') jobId: string,
    @Body() body: { stageIds: string[] },
    @CurrentUser() user: JwtPayload,
  ) {
    return this.pipelineService.reorderStages(
      jobId,
      user.organizationId,
      body.stageIds,
    );
  }

  @Patch('stages/:stageId')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Atualizar uma etapa do pipeline' })
  @ApiResponse({ status: 200, description: 'Etapa atualizada' })
  updateStage(
    @Param('stageId') stageId: string,
    @Body() dto: UpdateStageDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.pipelineService.updateStage(
      stageId,
      user.organizationId,
      dto,
    );
  }

  @Delete('stages/:stageId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.RECRUITER)
  @ApiOperation({ summary: 'Excluir uma etapa do pipeline' })
  @ApiResponse({ status: 200, description: 'Etapa excluida' })
  @ApiResponse({ status: 400, description: 'Etapa possui candidatos' })
  deleteStage(
    @Param('stageId') stageId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.pipelineService.deleteStage(stageId, user.organizationId);
  }

  @Patch('applications/:candidateJobId/move')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Mover candidato para outra etapa' })
  @ApiResponse({ status: 200, description: 'Candidato movido' })
  moveCandidate(
    @Param('candidateJobId') candidateJobId: string,
    @Body() dto: MoveCandidateDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.pipelineService.moveCandidate(
      candidateJobId,
      user.sub,
      user.organizationId,
      dto,
    );
  }

  @Get('applications/:candidateJobId/history')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Historico de movimentacoes do candidato' })
  @ApiResponse({ status: 200, description: 'Historico retornado' })
  getCandidateHistory(
    @Param('candidateJobId') candidateJobId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.pipelineService.getCandidateHistory(
      candidateJobId,
      user.organizationId,
    );
  }
}
