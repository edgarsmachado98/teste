import { IsUUID, IsEnum, IsOptional, IsString, IsInt, Min, Max, IsObject } from 'class-validator';

export enum EvaluationResultDto {
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  ON_HOLD = 'ON_HOLD',
  PENDING = 'PENDING',
}

export class CreateEvaluationDto {
  @IsUUID()
  candidateJobId: string;

  @IsUUID()
  stageId: string;

  @IsOptional()
  @IsUUID()
  interviewId?: string;

  @IsOptional()
  @IsEnum(EvaluationResultDto)
  result?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;

  @IsOptional()
  @IsString()
  feedback?: string;

  @IsOptional()
  @IsObject()
  criteria?: Record<string, number>;
}
