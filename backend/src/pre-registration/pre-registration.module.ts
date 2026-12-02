import { Module } from '@nestjs/common';
import { PreRegistrationController } from './pre-registration.controller';
import { PreRegistrationService } from './pre-registration.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [PreRegistrationController],
  providers: [PreRegistrationService],
  exports: [PreRegistrationService],
})
export class PreRegistrationModule {}
