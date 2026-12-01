import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class MoveCandidateDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  @IsUUID()
  @IsNotEmpty()
  toStageId: string;

  @ApiProperty({ example: 'Candidato aprovado na triagem', required: false })
  @IsString()
  @IsOptional()
  notes?: string;
}
