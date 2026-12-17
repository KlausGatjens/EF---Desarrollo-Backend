export type EstadoReserva = 'CONFIRMADA' | 'CANCELADA';
export const ESTADOS_RESERVA: EstadoReserva[] = ['CONFIRMADA', 'CANCELADA'];

/** Reserva de una sala. Tabla dbo.Reservas (con el nombre de sala y usuario). */
export interface Reserva {
  codigo: string;
  codigoSala: string;
  nombreSala: string;
  codigoUsuario: string;
  nombresUsuario: string;
  fechaInicio: Date;
  fechaFin: Date;
  cantidadAsistentes: number;
  motivo: string | null;
  montoTotal: number;
  estado: EstadoReserva;
  fechaRegistro: Date;
  fechaCancelacion: Date | null;
}

/** Parámetros de dbo.sp_RegistrarReserva. */
export interface SolicitudReserva {
  codigoSala: string;
  codigoUsuario: string;
  fechaInicio: Date;
  fechaFin: Date;
  cantidadAsistentes: number;
  motivo: string | null;
}

/** Filtros para listar reservas. Las fechas delimitan un rango [desde, hasta). */
export interface FiltroReservas {
  codigoSala?: string;
  codigoUsuario?: string;
  estado?: EstadoReserva;
  desde?: Date;
  hasta?: Date;
}
