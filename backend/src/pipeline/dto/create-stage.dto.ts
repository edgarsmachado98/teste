import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateStageDto {
  @ApiProperty({ example: 'Entrevista Tecnica' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'Entrevista com o lider tecnico', required: false })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ example: 3 })
  @IsInt()
  @Min(1)
  order: number;

  @ApiProperty({ example: '#6B7280', required: false })
  @IsString()
  @IsOptional()
  color?: string = '#6B7280';
}
