import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags, ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { EmailIntakeService } from './email-intake.service';

class ManualIntakeDto {
  @ApiProperty({ example: 'candidato@email.com' })
  @IsEmail()
  senderEmail: string;

  @ApiProperty({ example: 'Maria Silva', required: false })
  @IsString()
  @IsOptional()
  senderName?: string;

  @ApiProperty({ example: 'curriculo.pdf', required: false })
  @IsString()
  @IsOptional()
  resumeFileName?: string;
}

@ApiTags('Email Intake')
@Controller('email-intake')
export class EmailIntakeController {
  constructor(private emailIntakeService: EmailIntakeService) {}

  @Post('process')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Processar email manualmente (simular recebimento)' })
  async processManual(@Request() req: any, @Body() dto: ManualIntakeDto) {
    return this.emailIntakeService.processIncomingEmail({
      organizationId: req.user.organizationId,
      senderEmail: dto.senderEmail,
      senderName: dto.senderName,
      resumeFileName: dto.resumeFileName,
    });
  }

  @Post('check-inbox')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verificar caixa de entrada IMAP' })
  async checkInbox(@Request() req: any) {
    return this.emailIntakeService.checkInbox(req.user.organizationId);
  }

  @Get('pre-registrations')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Listar pre-cadastros da organizacao' })
  async listPreRegistrations(@Request() req: any) {
    return this.emailIntakeService.getPreRegistrations(
      req.user.organizationId,
    );
  }
}
