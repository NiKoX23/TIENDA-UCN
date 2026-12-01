import { BadRequestException } from '@nestjs/common';
import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDefined,
  IsInt,
  IsOptional,
  IsObject,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class CrearCategoriaDto {
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  nombre!: string;
}

export class VarianteDto {
  @IsString()
  @MaxLength(10)
  talla!: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  color?: string;

  @IsString()
  @MaxLength(30)
  sku!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  stock: number = 0;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  stockMinimo: number = 0;
}

export class CrearProductoDto {
  @IsString()
  @MaxLength(15)
  codigoProducto!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  idCategoria!: number;

  @IsString()
  @MaxLength(50)
  nombre!: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  descripcion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  marca?: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  costoAdquisicion!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  precioVenta!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  precioTac?: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  imagenUrl?: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    try {
      return plainToInstance(VarianteDto, JSON.parse(value) as object);
    } catch {
      throw new BadRequestException(
        'La variante del producto no tiene un formato válido.',
      );
    }
  })
  @Type(() => VarianteDto)
  variante!: VarianteDto;
}

export class ActualizarProductoDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idCategoria?: number;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  nombre?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  descripcion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  marca?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  costoAdquisicion?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  precioVenta?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  precioTac?: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  imagenUrl?: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}

export class AjustarStockDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  stock!: number;
}

export class ActualizarVarianteDto {
  @IsOptional()
  @IsString()
  @MaxLength(10)
  talla?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  color?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  imagenUrl?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  stock?: number;
}
