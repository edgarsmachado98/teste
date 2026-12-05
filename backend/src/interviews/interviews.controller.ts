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
import { InterviewsService } from './interviews.service';
import { CreateInterviewDto } from './dto/create-interview.dto';
import { UpdateInterviewDto } from './dto/update-interview.dto';

@ApiTags('interviews')
@ApiBearerAuth()
@Controller('interviews')
@UseGuards(JwtAuthGuard)
export class InterviewsController {
  constructor(private readonly interviewsService: InterviewsService) {}

  @Post()
  create(@Body() dto: CreateInterviewDto, @Request() req: any) {
    return this.interviewsService.create(dto, req.user.organizationId);
  }

  @Get()
  findAll(
    @Request() req: any,
    @Query('status') status?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('jobId') jobId?: string,
  ) {
    return this.interviewsService.findAll(req.user.organizationId, { status, from, to, jobId });
  }

  @Get('upcoming')
  getUpcoming(@Request() req: any, @Query('days') days?: string) {
    return this.interviewsService.getUpcoming(req.user.organizationId, days ? parseInt(days) : 7);
  }

  @Get('candidate/:candidateId')
  getByCandidate(@Param('candidateId') candidateId: string, @Request() req: any) {
    return this.interviewsService.getByCandidate(candidateId, req.user.organizationId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Request() req: any) {
    return this.interviewsService.findOne(id, req.user.organizationId);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateInterviewDto, @Request() req: any) {
    return this.interviewsService.update(id, dto, req.user.organizationId);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Request() req: any) {
    return this.interviewsService.remove(id, req.user.organizationId);
  }
}
