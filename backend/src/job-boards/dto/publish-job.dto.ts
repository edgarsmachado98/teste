import { IsEnum, IsOptional, IsString } from 'class-validator';

export enum JobPlatformDto {
  LINKEDIN = 'LINKEDIN',
  INFOJOBS = 'INFOJOBS',
  INDEED = 'INDEED',
  GLASSDOOR = 'GLASSDOOR',
  CATHO = 'CATHO',
  CAREERS_PAGE = 'CAREERS_PAGE',
}

export class PublishJobDto {
  @IsEnum(JobPlatformDto)
  platform: JobPlatformDto;

  @IsOptional()
  @IsString()
  customMessage?: string;
}
