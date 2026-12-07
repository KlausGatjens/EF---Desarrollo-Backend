import { IsBoolean } from 'class-validator';

/** DTO de entrada para PATCH /usuarios/:codigo/estado. */
export class CambiarEstadoUsuarioDto {
  @IsBoolean({ message: 'activo debe ser true o false' })
  activo: boolean;
}
