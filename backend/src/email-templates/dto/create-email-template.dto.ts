import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsBoolean, IsEnum } from 'class-validator';

export enum EmailTemplateCategoryDto {
  APPLICATION_RECEIVED = 'APPLICATION_RECEIVED',
  INTERVIEW_INVITE = 'INTERVIEW_INVITE',
  INTERVIEW_REMINDER = 'INTERVIEW_REMINDER',
  STAGE_ADVANCE = 'STAGE_ADVANCE',
  REJECTION = 'REJECTION',
  OFFER = 'OFFER',
  WELCOME = 'WELCOME',
  CUSTOM = 'CUSTOM',
}

export class CreateEmailTemplateDto {
  @ApiProperty({ example: 'Convite para Entrevista' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'Convite para entrevista - {{jobTitle}}' })
  @IsString()
  @IsNotEmpty()
  subject: string;

  @ApiProperty({ example: 'Ola {{candidateName}}, voce foi selecionado...' })
  @IsString()
  @IsNotEmpty()
  body: string;

  @ApiPropertyOptional({ enum: EmailTemplateCategoryDto, default: 'CUSTOM' })
  @IsOptional()
  @IsEnum(EmailTemplateCategoryDto)
  category?: EmailTemplateCategoryDto;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}
