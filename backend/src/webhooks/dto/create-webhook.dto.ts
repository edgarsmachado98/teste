import { IsString, IsUrl, IsArray, IsBoolean, IsOptional, IsEnum, ArrayMinSize } from 'class-validator';
import { WebhookEvent } from '@prisma/client';

export class CreateWebhookDto {
  @IsString()
  name: string;

  @IsUrl({ require_tld: false })
  url: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(WebhookEvent, { each: true })
  events: WebhookEvent[];

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
