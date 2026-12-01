import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ApplyCandidateDto {
  @ApiProperty({ description: 'ID da vaga', example: '550e8400-e29b-41d4-a716-446655440000' })
  @IsUUID()
  @IsNotEmpty()
  jobId: string;

  @ApiPropertyOptional({ description: 'Observacoes sobre a candidatura' })
  @IsOptional()
  @IsString()
  notes?: string;
}
