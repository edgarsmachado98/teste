import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { ContractType } from '@prisma/client';

export class CreateJobDto {
  @ApiProperty({ example: 'Desenvolvedor Full Stack' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({ example: 'Buscamos um desenvolvedor experiente...' })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiProperty({ example: 'Experiencia com Node.js, React, PostgreSQL' })
  @IsString()
  @IsNotEmpty()
  requirements: string;

  @ApiProperty({ example: 'Desenvolver e manter aplicacoes web', required: false })
  @IsString()
  @IsOptional()
  responsibilities?: string;

  @ApiProperty({ example: 'Sao Paulo, SP', required: false })
  @IsString()
  @IsOptional()
  location?: string;

  @ApiProperty({ example: 'remoto', required: false })
  @IsString()
  @IsOptional()
  workMode?: string;

  @ApiProperty({ example: '5x2', required: false })
  @IsString()
  @IsOptional()
  workSchedule?: string;

  @ApiProperty({ example: 'integral', required: false })
  @IsString()
  @IsOptional()
  workShift?: string;

  @ApiProperty({ example: 8000, required: false })
  @IsNumber()
  @IsOptional()
  @Min(0)
  salaryMin?: number;

  @ApiProperty({ example: 15000, required: false })
  @IsNumber()
  @IsOptional()
  @Min(0)
  salaryMax?: number;

  @ApiProperty({ enum: ContractType, default: ContractType.CLT, required: false })
  @IsEnum(ContractType)
  @IsOptional()
  contractType?: ContractType;

  @ApiProperty({ example: 'Tecnologia', required: false })
  @IsString()
  @IsOptional()
  department?: string;

  @ApiProperty({ example: 1, default: 1, required: false })
  @IsNumber()
  @IsOptional()
  @Min(1)
  numberOfPositions?: number;
}
