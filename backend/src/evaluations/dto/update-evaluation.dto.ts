import { IsEnum, IsOptional, IsString, IsInt, Min, Max, IsObject } from 'class-validator';
import { EvaluationResultDto } from './create-evaluation.dto';

export class UpdateEvaluationDto {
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
