import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private config: ConfigService) {}

  private createTransport(smtpConfig?: {
    host: string;
    port: number;
    user: string;
    pass: string;
  }) {
    if (smtpConfig) {
      return nodemailer.createTransport({
        host: smtpConfig.host,
        port: smtpConfig.port,
        secure: smtpConfig.port === 465,
        auth: { user: smtpConfig.user, pass: smtpConfig.pass },
      });
    }

    const host = this.config.get('SMTP_HOST', 'localhost');
    const port = this.config.get('SMTP_PORT', 1025);
    return nodemailer.createTransport({
      host,
      port: Number(port),
      secure: false,
      ignoreTLS: true,
    });
  }

  async sendPreRegistrationEmail(params: {
    to: string;
    candidateName?: string;
    organizationName: string;
    formUrl: string;
    fromEmail: string;
    smtpConfig?: { host: string; port: number; user: string; pass: string };
  }) {
    const transport = this.createTransport(params.smtpConfig);
    const greeting = params.candidateName
      ? `Ola ${params.candidateName}`
      : 'Ola';

    const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
  <div style="background: linear-gradient(135deg, #E8613C, #D4542F); padding: 30px; border-radius: 12px 12px 0 0; text-align: center;">
    <h1 style="color: white; margin: 0; font-size: 24px;">${params.organizationName}</h1>
    <p style="color: rgba(255,255,255,0.9); margin: 8px 0 0; font-size: 14px;">Processo Seletivo</p>
  </div>
  <div style="background: #FDFBF7; padding: 30px; border: 1px solid #E8E0D4; border-top: none; border-radius: 0 0 12px 12px;">
    <p style="font-size: 16px;">${greeting},</p>
    <p>Recebemos seu curriculo e ficamos felizes com seu interesse em fazer parte da nossa equipe!</p>
    <p>Para dar continuidade ao processo seletivo, precisamos que voce preencha um breve formulario de pre-cadastro com suas informacoes:</p>
    <div style="text-align: center; margin: 30px 0;">
      <a href="${params.formUrl}" style="background: #E8613C; color: white; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 16px; display: inline-block;">
        Preencher Pre-Cadastro
      </a>
    </div>
    <p style="color: #666; font-size: 13px;">Este link e valido por 7 dias. Caso expire, envie seu curriculo novamente.</p>
    <hr style="border: none; border-top: 1px solid #E8E0D4; margin: 24px 0;">
    <p style="color: #999; font-size: 12px; text-align: center;">
      Este e um email automatico enviado pela plataforma Recruta.<br>
      Em caso de duvidas, responda este email.
    </p>
  </div>
</body>
</html>`;

    try {
      await transport.sendMail({
        from: `"${params.organizationName}" <${params.fromEmail}>`,
        to: params.to,
        subject: `${params.organizationName} - Complete seu Pre-Cadastro`,
        html,
      });
      this.logger.log(`Pre-registration email sent to ${params.to}`);
      return true;
    } catch (error) {
      this.logger.error(`Failed to send email to ${params.to}`, error);
      return false;
    }
  }
}
