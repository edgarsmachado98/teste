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
  Request,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { EvaluationsService } from './evaluations.service';
import { CreateEvaluationDto } from './dto/create-evaluation.dto';
import { UpdateEvaluationDto } from './dto/update-evaluation.dto';

@ApiTags('evaluations')
@ApiBearerAuth()
@Controller('evaluations')
@UseGuards(JwtAuthGuard)
export class EvaluationsController {
  constructor(private readonly evaluationsService: EvaluationsService) {}

  @Post()
  create(@Body() dto: CreateEvaluationDto, @Request() req: any) {
    return this.evaluationsService.create(dto, req.user.sub, req.user.organizationId);
  }

  @Get()
  findAll(
    @Request() req: any,
    @Query('candidateJobId') candidateJobId?: string,
    @Query('stageId') stageId?: string,
    @Query('result') result?: string,
    @Query('evaluatorId') evaluatorId?: string,
  ) {
    return this.evaluationsService.findAll(req.user.organizationId, {
      candidateJobId, stageId, result, evaluatorId,
    });
  }

  @Get('candidate-job/:candidateJobId')
  getByCandidateJob(@Param('candidateJobId') candidateJobId: string, @Request() req: any) {
    return this.evaluationsService.getByCandidateJob(candidateJobId, req.user.organizationId);
  }

  @Get('candidate-job/:candidateJobId/summary')
  getSummary(@Param('candidateJobId') candidateJobId: string, @Request() req: any) {
    return this.evaluationsService.getSummary(candidateJobId, req.user.organizationId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Request() req: any) {
    return this.evaluationsService.findOne(id, req.user.organizationId);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateEvaluationDto, @Request() req: any) {
    return this.evaluationsService.update(id, dto, req.user.sub, req.user.organizationId);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Request() req: any) {
    return this.evaluationsService.remove(id, req.user.sub, req.user.organizationId);
  }
}
