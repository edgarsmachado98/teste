import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { JobStatus } from '@prisma/client';

export class QueryJobsDto {
  @ApiProperty({ enum: JobStatus, required: false })
  @IsEnum(JobStatus)
  @IsOptional()
  status?: JobStatus;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  department?: string;

  @ApiProperty({ required: false, description: 'Busca por titulo ou descricao' })
  @IsString()
  @IsOptional()
  search?: string;

  @ApiProperty({ default: 1, required: false })
  @Transform(({ value }) => parseInt(value, 10) || 1)
  @IsOptional()
  page?: number = 1;

  @ApiProperty({ default: 20, required: false })
  @Transform(({ value }) => parseInt(value, 10) || 20)
  @IsOptional()
  limit?: number = 20;
}
