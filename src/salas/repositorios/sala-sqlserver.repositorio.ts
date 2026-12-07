import { Inject, Injectable } from '@nestjs/common';
import { Bit, ConnectionPool, Decimal, Int, NVarChar, UniqueIdentifier } from 'mssql';
import { FilaSql } from '../../common/interfaces/fila-sql';
import { construirSet } from '../../database/sqlserver/actualizacion-parcial';
import { SQL_POOL } from '../../database/sqlserver/sqlserver.provider';
import { CambiosSala, FiltroSalas, NuevaSala, Sala } from '../entidades/sala.entity';
import { SalaFactory } from '../sala.factory';
import { SalaRepositorio } from './sala.repositorio';

const CONSULTA_BASE = `
  SELECT s.codigo, s.codigoSede, se.nombre AS nombreSede, s.nombre, s.capacidad,
         s.precioHora, s.activo,
         CAST(CASE WHEN s.activo = 1 AND se.activo = 1 THEN 1 ELSE 0 END AS BIT) AS disponible,
         s.fechaCreacion
  FROM dbo.Salas AS s
  INNER JOIN dbo.Sedes AS se ON se.codigo = s.codigoSede`;

/** Implementación del repositorio de salas sobre SQL Server. */
@Injectable()
export class SalaSqlServerRepositorio implements SalaRepositorio {
  constructor(
    @Inject(SQL_POOL) private readonly pool: ConnectionPool,
    private readonly fabrica: SalaFactory,
  ) {}

  async listar(filtro: FiltroSalas): Promise<Sala[]> {
    const peticion = this.pool.request();
    const condiciones: string[] = [];

    if (filtro.codigoSede) {
      peticion.input('codigoSede', UniqueIdentifier, filtro.codigoSede);
      condiciones.push('s.codigoSede = @codigoSede');
    }
    if (filtro.capacidadMinima) {
      peticion.input('capacidadMinima', Int, filtro.capacidadMinima);
      condiciones.push('s.capacidad >= @capacidadMinima');
    }
    if (!filtro.incluirInactivas) {
      condiciones.push('s.activo = 1 AND se.activo = 1');
    }

    const donde = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';
    const resultado = await peticion.query<FilaSql>(
      `${CONSULTA_BASE} ${donde} ORDER BY se.nombre, s.nombre`,
    );
    return resultado.recordset.map((fila) => this.fabrica.desdeFila(fila));
  }

  async buscarPorCodigo(codigo: string): Promise<Sala | null> {
    const resultado = await this.pool
      .request()
      .input('codigo', UniqueIdentifier, codigo)
      .query<FilaSql>(`${CONSULTA_BASE} WHERE s.codigo = @codigo`);
    const fila = resultado.recordset[0];
    return fila ? this.fabrica.desdeFila(fila) : null;
  }

  async crear(datos: NuevaSala): Promise<Sala> {
    const resultado = await this.pool
      .request()
      .input('codigoSede', UniqueIdentifier, datos.codigoSede)
      .input('nombre', NVarChar(100), datos.nombre)
      .input('capacidad', Int, datos.capacidad)
      .input('precioHora', Decimal(10, 2), datos.precioHora)
      .query<FilaSql>(
        `INSERT INTO dbo.Salas (codigoSede, nombre, capacidad, precioHora)
         OUTPUT INSERTED.codigo
         VALUES (@codigoSede, @nombre, @capacidad, @precioHora)`,
      );
    const sala = await this.buscarPorCodigo(String(resultado.recordset[0].codigo));
    if (!sala) throw new Error('La sala no se encontró después de registrarla.');
    return sala;
  }

  async actualizar(codigo: string, cambios: CambiosSala): Promise<Sala | null> {
    const peticion = this.pool.request().input('codigo', UniqueIdentifier, codigo);
    const set = construirSet(peticion, [
      { columna: 'nombre', tipo: NVarChar(100), valor: cambios.nombre },
      { columna: 'capacidad', tipo: Int, valor: cambios.capacidad },
      { columna: 'precioHora', tipo: Decimal(10, 2), valor: cambios.precioHora },
      { columna: 'activo', tipo: Bit, valor: cambios.activo },
    ]);
    if (set === null) return this.buscarPorCodigo(codigo);

    const resultado = await peticion.query(`UPDATE dbo.Salas SET ${set} WHERE codigo = @codigo`);
    return resultado.rowsAffected[0] === 0 ? null : this.buscarPorCodigo(codigo);
  }
}
