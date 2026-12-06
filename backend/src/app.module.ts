import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { OrganizationsModule } from './organizations/organizations.module';
import { UsersModule } from './users/users.module';
import { JobsModule } from './jobs/jobs.module';
import { CandidatesModule } from './candidates/candidates.module';
import { PipelineModule } from './pipeline/pipeline.module';
import { MailModule } from './mail/mail.module';
import { EmailIntakeModule } from './email-intake/email-intake.module';
import { PreRegistrationModule } from './pre-registration/pre-registration.module';
import { ScreeningModule } from './screening/screening.module';
import { InterviewsModule } from './interviews/interviews.module';
import { EvaluationsModule } from './evaluations/evaluations.module';
import { OffersModule } from './offers/offers.module';
import { ReportsModule } from './reports/reports.module';
import { CareersModule } from './careers/careers.module';
import { NotificationsModule } from './notifications/notifications.module';
import { EmailTemplatesModule } from './email-templates/email-templates.module';
import { WebhooksModule } from './webhooks/webhooks.module';
import { AuditLogsModule } from './audit-logs/audit-logs.module';
import { JobBoardsModule } from './job-boards/job-boards.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    OrganizationsModule,
    UsersModule,
    JobsModule,
    CandidatesModule,
    PipelineModule,
    MailModule,
    EmailIntakeModule,
    PreRegistrationModule,
    ScreeningModule,
    InterviewsModule,
    EvaluationsModule,
    OffersModule,
    ReportsModule,
    CareersModule,
    NotificationsModule,
    EmailTemplatesModule,
    WebhooksModule,
    AuditLogsModule,
    JobBoardsModule,
  ],
})
export class AppModule {}
