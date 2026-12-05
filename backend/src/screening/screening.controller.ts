import { Controller, Get, Post, Param, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ScreeningService } from './screening.service';

@ApiTags('screening')
@ApiBearerAuth()
@Controller('screening')
@UseGuards(JwtAuthGuard)
export class ScreeningController {
  constructor(private readonly screeningService: ScreeningService) {}

  @Get('jobs/:jobId')
  async rankCandidates(
    @Param('jobId') jobId: string,
    @Request() req: any,
  ) {
    return this.screeningService.rankCandidatesForJob(
      jobId,
      req.user.organizationId,
    );
  }

  @Post('jobs/:jobId/shortlist/:candidateId')
  async shortlistCandidate(
    @Param('jobId') jobId: string,
    @Param('candidateId') candidateId: string,
    @Request() req: any,
  ) {
    return this.screeningService.shortlistCandidate(
      jobId,
      candidateId,
      req.user.organizationId,
    );
  }
}
