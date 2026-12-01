import { IsBoolean, IsEmail, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';

export class PrecargarUsuarioDto {
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsEmail()
  @MaxLength(100)
  email!: string;

  @IsBoolean()
  esAdmin!: boolean;
}
