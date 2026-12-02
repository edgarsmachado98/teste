import { Module } from '@nestjs/common';
import { EmailIntakeController } from './email-intake.controller';
import { EmailIntakeService } from './email-intake.service';
import { PrismaModule } from '../prisma/prisma.module';
import { MailModule } from '../mail/mail.module';

@Module({
  imports: [PrismaModule, MailModule],
  controllers: [EmailIntakeController],
  providers: [EmailIntakeService],
  exports: [EmailIntakeService],
})
export class EmailIntakeModule {}
