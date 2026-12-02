import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PreRegistrationService } from './pre-registration.service';
import { SubmitPreRegistrationDto } from './dto/submit-pre-registration.dto';

@ApiTags('Pre-Registration (Public)')
@Controller('pre-registration')
export class PreRegistrationController {
  constructor(private preRegistrationService: PreRegistrationService) {}

  @Get(':token')
  @ApiOperation({ summary: 'Obter dados do formulario de pre-cadastro (publico)' })
  async getFormData(@Param('token') token: string) {
    return this.preRegistrationService.getFormData(token);
  }

  @Post(':token')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  @ApiOperation({ summary: 'Enviar pre-cadastro do candidato (publico)' })
  async submit(
    @Param('token') token: string,
    @Body() dto: SubmitPreRegistrationDto,
  ) {
    return this.preRegistrationService.submit(token, dto);
  }
}
