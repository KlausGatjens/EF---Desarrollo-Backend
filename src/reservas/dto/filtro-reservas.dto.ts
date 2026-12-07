import { IsIn, IsOptional, IsUUID, Matches } from 'class-validator';
import { PATRON_FECHA } from '../../common/utilidades/transformaciones';
import { ESTADOS_RESERVA, type EstadoReserva } from '../entidades/reserva.entity';

/** Query string de GET /reservas (admin) y GET /reservas/mias. */
export class FiltroReservasDto {
  @IsOptional()
  @IsUUID('all', { message: 'codigoSala debe ser un UUID válido' })
  codigoSala?: string;

  /** Solo se usa en GET /reservas (admin). */
  @IsOptional()
  @IsUUID('all', { message: 'codigoUsuario debe ser un UUID válido' })
  codigoUsuario?: string;

  @IsOptional()
  @IsIn(ESTADOS_RESERVA, { message: 'estado debe ser CONFIRMADA o CANCELADA' })
  estado?: EstadoReserva;

  /** Día (hora de Lima) con formato YYYY-MM-DD. */
  @IsOptional()
  @Matches(PATRON_FECHA, { message: 'fecha debe tener el formato YYYY-MM-DD' })
  fecha?: string;
}
