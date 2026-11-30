import { IsEmail, IsOptional, IsString, MinLength, MaxLength } from 'class-validator';

export class RegisterDto {
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  nombre!: string;

  @IsEmail({}, { message: 'Correo electrónico inválido' })
  @MaxLength(100)
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(48)
  codigoActivacion?: string;

  @IsString()
  @MinLength(6, { message: 'La contraseña debe tener al menos 6 caracteres' })
  password!: string;
}
