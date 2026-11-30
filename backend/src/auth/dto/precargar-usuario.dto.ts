import { IsEmail, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { AdminRolDto } from './admin-rol.dto';

export class PrecargarUsuarioDto extends AdminRolDto {
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsEmail()
  @MaxLength(100)
  email!: string;
}
