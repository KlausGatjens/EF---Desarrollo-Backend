import { IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min } from 'class-validator';
import { PATRON_FECHA_HORA_ISO, Recortar } from '../../common/utilidades/transformaciones';

/**
 * DTO de entrada para POST /reservas.
 * Aquí se valida el formato; las reglas de negocio (horario libre, capacidad,
 * duración, fechas futuras) las valida dbo.sp_RegistrarReserva.
 */
export class CrearReservaDto {
  @IsUUID('all', { message: 'codigoSala debe ser un UUID válido' })
  codigoSala: string;

  @Matches(PATRON_FECHA_HORA_ISO, {
    message: 'fechaInicio debe ser ISO 8601 con zona horaria, por ejemplo 2027-01-15T09:00:00-05:00',
  })
  fechaInicio: string;

  @Matches(PATRON_FECHA_HORA_ISO, {
    message: 'fechaFin debe ser ISO 8601 con zona horaria, por ejemplo 2027-01-15T11:00:00-05:00',
  })
  fechaFin: string;

  @IsInt({ message: 'cantidadAsistentes debe ser un número entero' })
  @Min(1, { message: 'cantidadAsistentes debe ser al menos 1' })
  @Max(500, { message: 'cantidadAsistentes no puede superar 500' })
  cantidadAsistentes: number;

  @IsOptional()
  @Recortar()
  @IsString({ message: 'motivo debe ser texto' })
  @MaxLength(200, { message: 'motivo admite hasta 200 caracteres' })
  motivo?: string;

  /** Solo para administradores: registrar la reserva a nombre de otro usuario. */
  @IsOptional()
  @IsUUID('all', { message: 'codigoUsuario debe ser un UUID válido' })
  codigoUsuario?: string;
}
