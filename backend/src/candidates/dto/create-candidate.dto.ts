import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsArray,
  IsNumber,
  IsUrl,
  IsEnum,
  IsBoolean,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CandidateSource } from '@prisma/client';

export class CreateCandidateDto {
  @ApiProperty({ example: 'Maria Oliveira' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'maria@email.com' })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({ example: '(11) 99999-0000' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: '(11) 99999-0000' })
  @IsOptional()
  @IsString()
  whatsapp?: string;

  @ApiPropertyOptional({ example: 'https://linkedin.com/in/maria-oliveira' })
  @IsOptional()
  @IsUrl()
  linkedinUrl?: string;

  @ApiPropertyOptional({ example: 'https://portfolio.com' })
  @IsOptional()
  @IsString()
  portfolioUrl?: string;

  @ApiPropertyOptional({ example: 'Sao Paulo' })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional({ example: 'SP' })
  @IsOptional()
  @IsString()
  state?: string;

  @ApiPropertyOptional({ example: ['TypeScript', 'React', 'Node.js'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skills?: string[];

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsNumber()
  experienceYears?: number;

  @ApiPropertyOptional({
    example: [{ degree: 'Bacharelado em Ciencia da Computacao', institution: 'USP', year: 2020 }],
  })
  @IsOptional()
  education?: any;

  @ApiPropertyOptional({
    example: [{ title: 'Dev Senior', company: 'XPTO', startDate: '2020-01', endDate: '2023-06' }],
  })
  @IsOptional()
  experience?: any;

  @ApiPropertyOptional({ enum: CandidateSource, default: CandidateSource.MANUAL })
  @IsOptional()
  @IsEnum(CandidateSource)
  source?: CandidateSource;

  @ApiPropertyOptional({ example: 12000 })
  @IsOptional()
  @IsNumber()
  salaryExpectation?: number;

  @ApiPropertyOptional({ example: 'imediata' })
  @IsOptional()
  @IsString()
  availabilityDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  languages?: any;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  isPCD?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  pcdDescription?: string;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  hasOwnVehicle?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  driverLicense?: string;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  availableForTravel?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  referralName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  referralContact?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  birthDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  cpf?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  gender?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  zipCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  coverLetter?: string;

  @ApiPropertyOptional({ example: ['Destaque', 'Senior'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  talentPool?: boolean;
}
