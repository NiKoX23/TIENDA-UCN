import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class LineaCompraDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsPositive()
  idVariante!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  @IsPositive()
  cantidad!: number;
}

export class CrearCompraDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  metodoPago = 'pendiente';

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => LineaCompraDto)
  lineas!: LineaCompraDto[];
}
