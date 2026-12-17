import { Inject, Injectable } from '@nestjs/common';
import { ConnectionPool, DateTime2, Int, NVarChar, UniqueIdentifier, VarChar } from 'mssql';
import { FilaSql } from '../../common/interfaces/fila-sql';
import { SQL_POOL } from '../../database/sqlserver/sqlserver.provider';
import { FiltroReservas, Reserva, SolicitudReserva } from '../entidades/reserva.entity';
import { ReservaFactory } from '../reserva.factory';
import { ReservaRepositorio } from './reserva.repositorio';

const CONSULTA_BASE = `
  SELECT r.codigo, r.codigoSala, s.nombre AS nombreSala,
         r.codigoUsuario, u.nombres AS nombresUsuario,
         r.fechaInicio, r.fechaFin, r.cantidadAsistentes, r.motivo,
         r.montoTotal, r.estado, r.fechaRegistro, r.fechaCancelacion
  FROM dbo.Reservas AS r
  INNER JOIN dbo.Salas AS s ON s.codigo = r.codigoSala
  INNER JOIN dbo.Usuarios AS u ON u.codigo = r.codigoUsuario`;

/** Implementación del repositorio de reservas sobre SQL Server. */
@Injectable()
export class ReservaSqlServerRepositorio implements ReservaRepositorio {
  constructor(
    @Inject(SQL_POOL) private readonly pool: ConnectionPool,
    private readonly fabrica: ReservaFactory,
  ) {}

  async registrar(solicitud: SolicitudReserva): Promise<Reserva> {
    // Las validaciones de negocio y el control de concurrencia están en el
    // procedimiento almacenado; sus errores (THROW 500xx) los traduce el
    // filtro global de excepciones a 400/404/409.
    const resultado = await this.pool
      .request()
      .input('codigoSala', UniqueIdentifier, solicitud.codigoSala)
      .input('codigoUsuario', UniqueIdentifier, solicitud.codigoUsuario)
      .input('fechaInicio', DateTime2(0), solicitud.fechaInicio)
      .input('fechaFin', DateTime2(0), solicitud.fechaFin)
      .input('cantidadAsistentes', Int, solicitud.cantidadAsistentes)
      .input('motivo', NVarChar(200), solicitud.motivo)
      .execute<FilaSql>('dbo.sp_RegistrarReserva');

    const codigo = String(resultado.recordset[0].codigo);
    const reserva = await this.buscarPorCodigo(codigo);
    if (!reserva) throw new Error(`La reserva ${codigo} no se encontró después de registrarla.`);
    return reserva;
  }

  async listar(filtro: FiltroReservas): Promise<Reserva[]> {
    const peticion = this.pool.request();
    const condiciones: string[] = [];

    if (filtro.codigoSala) {
      peticion.input('codigoSala', UniqueIdentifier, filtro.codigoSala);
      condiciones.push('r.codigoSala = @codigoSala');
    }
    if (filtro.codigoUsuario) {
      peticion.input('codigoUsuario', UniqueIdentifier, filtro.codigoUsuario);
      condiciones.push('r.codigoUsuario = @codigoUsuario');
    }
    if (filtro.estado) {
      peticion.input('estado', VarChar(20), filtro.estado);
      condiciones.push('r.estado = @estado');
    }
    // Reservas que se cruzan con el rango [desde, hasta).
    if (filtro.desde) {
      peticion.input('desde', DateTime2(0), filtro.desde);
      condiciones.push('r.fechaFin > @desde');
    }
    if (filtro.hasta) {
      peticion.input('hasta', DateTime2(0), filtro.hasta);
      condiciones.push('r.fechaInicio < @hasta');
    }

    const donde = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';
    const resultado = await peticion.query<FilaSql>(
      `${CONSULTA_BASE} ${donde} ORDER BY r.fechaInicio DESC`,
    );
    return resultado.recordset.map((fila) => this.fabrica.desdeFila(fila));
  }

  async buscarPorCodigo(codigo: string): Promise<Reserva | null> {
    const resultado = await this.pool
      .request()
      .input('codigo', UniqueIdentifier, codigo)
      .query<FilaSql>(`${CONSULTA_BASE} WHERE r.codigo = @codigo`);
    const fila = resultado.recordset[0];
    return fila ? this.fabrica.desdeFila(fila) : null;
  }

  async cancelar(codigo: string): Promise<Reserva | null> {
    const resultado = await this.pool
      .request()
      .input('codigo', UniqueIdentifier, codigo)
      .query(
        `UPDATE dbo.Reservas
         SET estado = 'CANCELADA', fechaCancelacion = SYSUTCDATETIME()
         WHERE codigo = @codigo AND estado = 'CONFIRMADA'`,
      );
    return resultado.rowsAffected[0] === 0 ? null : this.buscarPorCodigo(codigo);
  }
}
