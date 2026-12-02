import {
  IsString,
  IsEmail,
  IsOptional,
  IsNotEmpty,
  IsBoolean,
  IsNumber,
  IsArray,
  Min,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SubmitPreRegistrationDto {
  @ApiProperty({ example: 'Maria Silva' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'maria@email.com' })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({ example: '(11) 98765-4321', required: false })
  @IsString()
  @IsOptional()
  phone?: string;

  @ApiProperty({ example: '(11) 98765-4321', required: false })
  @IsString()
  @IsOptional()
  whatsapp?: string;

  @ApiProperty({ example: '1990-05-15', required: false })
  @IsString()
  @IsOptional()
  birthDate?: string;

  @ApiProperty({ example: '123.456.789-00', required: false })
  @IsString()
  @IsOptional()
  cpf?: string;

  @ApiProperty({ example: 'feminino', required: false })
  @IsString()
  @IsOptional()
  gender?: string;

  @ApiProperty({ example: 'Sao Paulo', required: false })
  @IsString()
  @IsOptional()
  city?: string;

  @ApiProperty({ example: 'SP', required: false })
  @IsString()
  @IsOptional()
  state?: string;

  @ApiProperty({ example: '01001-000', required: false })
  @IsString()
  @IsOptional()
  zipCode?: string;

  @ApiProperty({ example: 'Rua Augusta, 123', required: false })
  @IsString()
  @IsOptional()
  address?: string;

  @ApiProperty({ example: 'https://linkedin.com/in/maria', required: false })
  @IsString()
  @IsOptional()
  linkedinUrl?: string;

  @ApiProperty({ example: 'https://portfolio.dev', required: false })
  @IsString()
  @IsOptional()
  portfolioUrl?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  coverLetter?: string;

  @ApiProperty({ example: ['JavaScript', 'React'], required: false })
  @IsArray()
  @IsOptional()
  skills?: string[];

  @ApiProperty({ required: false })
  @IsOptional()
  languages?: { language: string; level: string }[];

  @ApiProperty({ example: 5, required: false })
  @IsNumber()
  @IsOptional()
  @Min(0)
  experienceYears?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  education?: { degree: string; institution: string; year?: string; status?: string }[];

  @ApiProperty({ required: false })
  @IsOptional()
  experience?: { title: string; company: string; startDate?: string; endDate?: string; description?: string }[];

  @ApiProperty({ example: 8000, required: false })
  @IsNumber()
  @IsOptional()
  @Min(0)
  salaryExpectation?: number;

  @ApiProperty({ example: 'imediata', required: false })
  @IsString()
  @IsOptional()
  availabilityDate?: string;

  @ApiProperty({ example: false, required: false })
  @IsBoolean()
  @IsOptional()
  isPCD?: boolean;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  pcdDescription?: string;

  @ApiProperty({ example: false, required: false })
  @IsBoolean()
  @IsOptional()
  hasOwnVehicle?: boolean;

  @ApiProperty({ example: 'B', required: false })
  @IsString()
  @IsOptional()
  driverLicense?: string;

  @ApiProperty({ example: false, required: false })
  @IsBoolean()
  @IsOptional()
  availableForTravel?: boolean;

  @ApiProperty({ example: 'Joao Santos', required: false })
  @IsString()
  @IsOptional()
  referralName?: string;

  @ApiProperty({ example: '(11) 91234-5678', required: false })
  @IsString()
  @IsOptional()
  referralContact?: string;

  @ApiProperty({ description: 'ID da vaga pretendida', required: false })
  @IsString()
  @IsOptional()
  jobId?: string;
}
