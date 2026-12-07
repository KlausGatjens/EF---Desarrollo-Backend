import { FiltroReservas, Reserva, SolicitudReserva } from '../entidades/reserva.entity';

export const RESERVA_REPOSITORIO = Symbol('RESERVA_REPOSITORIO');

/** Repository Pattern: contrato de acceso a datos de reservas. */
export interface ReservaRepositorio {
  /** Registra la reserva con dbo.sp_RegistrarReserva. */
  registrar(solicitud: SolicitudReserva): Promise<Reserva>;
  listar(filtro: FiltroReservas): Promise<Reserva[]>;
  buscarPorCodigo(codigo: string): Promise<Reserva | null>;
  /** Cancela solo si está CONFIRMADA; devuelve null si no se pudo. */
  cancelar(codigo: string): Promise<Reserva | null>;
}
