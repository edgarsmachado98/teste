import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsArray,
  IsNumber,
  IsUrl,
  IsEnum,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CandidateSource } from '@prisma/client';

export class CreateCandidateDto {
  @ApiProperty({ example: 'Maria Oliveira' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'maria@email.com' })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({ example: '(11) 99999-0000' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: 'https://linkedin.com/in/maria-oliveira' })
  @IsOptional()
  @IsUrl()
  linkedinUrl?: string;

  @ApiPropertyOptional({ example: 'Sao Paulo' })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional({ example: 'SP' })
  @IsOptional()
  @IsString()
  state?: string;

  @ApiPropertyOptional({ example: ['TypeScript', 'React', 'Node.js'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skills?: string[];

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsNumber()
  experienceYears?: number;

  @ApiPropertyOptional({
    example: [{ degree: 'Bacharelado em Ciencia da Computacao', institution: 'USP', year: 2020 }],
  })
  @IsOptional()
  education?: any;

  @ApiPropertyOptional({
    example: [{ title: 'Dev Senior', company: 'XPTO', startDate: '2020-01', endDate: '2023-06' }],
  })
  @IsOptional()
  experience?: any;

  @ApiPropertyOptional({ enum: CandidateSource, default: CandidateSource.MANUAL })
  @IsOptional()
  @IsEnum(CandidateSource)
  source?: CandidateSource;
}
