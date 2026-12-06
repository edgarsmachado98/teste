import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Request,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { JobBoardsService } from './job-boards.service';
import { PublishJobDto } from './dto/publish-job.dto';
import { ConfigureBoardDto } from './dto/configure-board.dto';

@Controller('job-boards')
@UseGuards(JwtAuthGuard)
export class JobBoardsController {
  constructor(private readonly jobBoardsService: JobBoardsService) {}

  @Get('platforms')
  getPlatforms(@Request() req: any) {
    return this.jobBoardsService.getAvailablePlatforms(req.user.organizationId);
  }

  @Get('summary')
  getSummary(@Request() req: any) {
    return this.jobBoardsService.getPublishingSummary(req.user.organizationId);
  }

  @Get('jobs/:jobId/postings')
  getJobPostings(@Param('jobId') jobId: string, @Request() req: any) {
    return this.jobBoardsService.getJobPostings(jobId, req.user.organizationId);
  }

  @Post('jobs/:jobId/publish')
  publishJob(
    @Param('jobId') jobId: string,
    @Body() dto: PublishJobDto,
    @Request() req: any,
  ) {
    return this.jobBoardsService.publishJob(
      jobId,
      req.user.organizationId,
      req.user.sub,
      dto,
    );
  }

  @Delete('postings/:id')
  removePosting(@Param('id') id: string, @Request() req: any) {
    return this.jobBoardsService.removePosting(
      id,
      req.user.organizationId,
      req.user.sub,
    );
  }

  @Get('config')
  getConfigs(@Request() req: any) {
    return this.jobBoardsService.getConfigs(req.user.organizationId);
  }

  @Post('config')
  saveConfig(@Body() dto: ConfigureBoardDto, @Request() req: any) {
    return this.jobBoardsService.saveConfig(req.user.organizationId, dto);
  }

  @Delete('config/:id')
  deleteConfig(@Param('id') id: string, @Request() req: any) {
    return this.jobBoardsService.deleteConfig(id, req.user.organizationId);
  }
}
