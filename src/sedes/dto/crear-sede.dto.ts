import { IsNotEmpty, IsString, Length } from 'class-validator';
import { Recortar } from '../../common/utilidades/transformaciones';

/** DTO de entrada para POST /sedes. */
export class CrearSedeDto {
  @Recortar()
  @IsString({ message: 'nombre debe ser texto' })
  @IsNotEmpty({ message: 'nombre es obligatorio' })
  @Length(2, 100, { message: 'nombre debe tener entre 2 y 100 caracteres' })
  nombre: string;

  @Recortar()
  @IsString({ message: 'direccion debe ser texto' })
  @Length(3, 200, { message: 'direccion debe tener entre 3 y 200 caracteres' })
  direccion: string;

  @Recortar()
  @IsString({ message: 'distrito debe ser texto' })
  @Length(2, 100, { message: 'distrito debe tener entre 2 y 100 caracteres' })
  distrito: string;
}
