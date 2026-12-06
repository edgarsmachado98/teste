import { IsEnum, IsOptional, IsString, IsBoolean } from 'class-validator';
import { JobPlatformDto } from './publish-job.dto';

export class ConfigureBoardDto {
  @IsEnum(JobPlatformDto)
  platform: JobPlatformDto;

  @IsOptional()
  @IsString()
  apiKey?: string;

  @IsOptional()
  @IsString()
  apiSecret?: string;

  @IsOptional()
  @IsString()
  accessToken?: string;

  @IsOptional()
  @IsString()
  partnerId?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
