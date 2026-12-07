import { IsInt, IsNumber, IsString, IsUUID, Length, Max, Min } from 'class-validator';
import { Recortar } from '../../common/utilidades/transformaciones';

/** DTO de entrada para POST /salas. */
export class CrearSalaDto {
  @IsUUID('all', { message: 'codigoSede debe ser un UUID válido' })
  codigoSede: string;

  @Recortar()
  @IsString({ message: 'nombre debe ser texto' })
  @Length(2, 100, { message: 'nombre debe tener entre 2 y 100 caracteres' })
  nombre: string;

  @IsInt({ message: 'capacidad debe ser un número entero' })
  @Min(1, { message: 'capacidad debe ser al menos 1' })
  @Max(500, { message: 'capacidad no puede superar 500' })
  capacidad: number;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'precioHora debe ser un número con hasta 2 decimales' })
  @Min(0, { message: 'precioHora no puede ser negativo' })
  @Max(99999999.99, { message: 'precioHora es demasiado alto' })
  precioHora: number;
}
