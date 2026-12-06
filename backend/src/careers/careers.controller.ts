import { Controller, Get, Post, Param, Query, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { CareersService } from './careers.service';
import { PublicApplyDto } from './dto/public-apply.dto';

@ApiTags('Carreiras (Publico)')
@Controller('careers')
export class CareersController {
  constructor(private readonly careersService: CareersService) {}

  @Get(':slug')
  @ApiOperation({ summary: 'Listar vagas abertas de uma empresa' })
  @ApiResponse({ status: 200, description: 'Lista de vagas' })
  listJobs(
    @Param('slug') slug: string,
    @Query('q') query?: string,
    @Query('department') department?: string,
  ) {
    return this.careersService.listOpenJobs(slug, query, department);
  }

  @Get(':slug/jobs/:jobId')
  @ApiOperation({ summary: 'Detalhes de uma vaga' })
  @ApiResponse({ status: 200, description: 'Detalhes da vaga' })
  @ApiResponse({ status: 404, description: 'Vaga nao encontrada' })
  getJob(@Param('slug') slug: string, @Param('jobId') jobId: string) {
    return this.careersService.getJobDetail(slug, jobId);
  }

  @Post(':slug/jobs/:jobId/apply')
  @ApiOperation({ summary: 'Candidatar-se a uma vaga (via pagina de carreiras)' })
  @ApiResponse({ status: 201, description: 'Candidatura registrada' })
  @ApiResponse({ status: 409, description: 'Ja se candidatou' })
  apply(
    @Param('slug') slug: string,
    @Param('jobId') jobId: string,
    @Body() dto: PublicApplyDto,
  ) {
    return this.careersService.applyPublic(slug, jobId, dto);
  }

  @Get('jobs/:jobId')
  @ApiOperation({ summary: 'Detalhes de uma vaga por ID (External Apply)' })
  @ApiResponse({ status: 200, description: 'Detalhes da vaga com organizacao' })
  @ApiResponse({ status: 404, description: 'Vaga nao encontrada' })
  getJobById(@Param('jobId') jobId: string) {
    return this.careersService.getJobById(jobId);
  }

  @Post('jobs/:jobId/apply')
  @ApiOperation({ summary: 'Candidatura externa direta (External Apply)' })
  @ApiResponse({ status: 201, description: 'Candidatura registrada' })
  @ApiResponse({ status: 409, description: 'Ja se candidatou' })
  applyDirect(
    @Param('jobId') jobId: string,
    @Body() dto: PublicApplyDto,
  ) {
    return this.careersService.applyDirect(jobId, dto);
  }
}
