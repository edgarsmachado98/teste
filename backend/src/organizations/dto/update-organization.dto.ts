import { IsInt, IsOptional, IsString, IsUrl, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateOrganizationDto {
  @ApiProperty({ example: 'Empresa XPTO Ltda', required: false })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({ example: 'https://logo.com/img.png', required: false })
  @IsUrl()
  @IsOptional()
  logo?: string;

  @ApiProperty({ example: 'vagas@empresa.com', required: false })
  @IsString()
  @IsOptional()
  emailInbox?: string;

  @ApiProperty({ example: 'imap.gmail.com', required: false })
  @IsString()
  @IsOptional()
  imapHost?: string;

  @ApiProperty({ example: 993, required: false })
  @IsInt()
  @IsOptional()
  @Min(1)
  imapPort?: number;

  @ApiProperty({ example: 'vagas@empresa.com', required: false })
  @IsString()
  @IsOptional()
  imapUser?: string;

  @ApiProperty({ example: 'app-password', required: false })
  @IsString()
  @IsOptional()
  imapPass?: string;
}
