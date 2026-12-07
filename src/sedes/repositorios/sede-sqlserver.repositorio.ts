import { Inject, Injectable } from '@nestjs/common';
import { Bit, ConnectionPool, NVarChar, UniqueIdentifier } from 'mssql';
import { FilaSql } from '../../common/interfaces/fila-sql';
import { construirSet } from '../../database/sqlserver/actualizacion-parcial';
import { SQL_POOL } from '../../database/sqlserver/sqlserver.provider';
import { CambiosSede, NuevaSede, Sede } from '../entidades/sede.entity';
import { SedeFactory } from '../sede.factory';
import { SedeRepositorio } from './sede.repositorio';

const COLUMNAS = 'codigo, nombre, direccion, distrito, activo, fechaCreacion';

/** Implementación del repositorio de sedes sobre SQL Server (consultas parametrizadas). */
@Injectable()
export class SedeSqlServerRepositorio implements SedeRepositorio {
  constructor(
    @Inject(SQL_POOL) private readonly pool: ConnectionPool,
    private readonly fabrica: SedeFactory,
  ) {}

  async listar(): Promise<Sede[]> {
    const resultado = await this.pool
      .request()
      .query<FilaSql>(`SELECT ${COLUMNAS} FROM dbo.Sedes ORDER BY nombre`);
    return resultado.recordset.map((fila) => this.fabrica.desdeFila(fila));
  }

  async buscarPorCodigo(codigo: string): Promise<Sede | null> {
    const resultado = await this.pool
      .request()
      .input('codigo', UniqueIdentifier, codigo)
      .query<FilaSql>(`SELECT ${COLUMNAS} FROM dbo.Sedes WHERE codigo = @codigo`);
    const fila = resultado.recordset[0];
    return fila ? this.fabrica.desdeFila(fila) : null;
  }

  async crear(datos: NuevaSede): Promise<Sede> {
    const resultado = await this.pool
      .request()
      .input('nombre', NVarChar(100), datos.nombre)
      .input('direccion', NVarChar(200), datos.direccion)
      .input('distrito', NVarChar(100), datos.distrito)
      .query<FilaSql>(
        `INSERT INTO dbo.Sedes (nombre, direccion, distrito)
         OUTPUT INSERTED.codigo, INSERTED.nombre, INSERTED.direccion, INSERTED.distrito,
                INSERTED.activo, INSERTED.fechaCreacion
         VALUES (@nombre, @direccion, @distrito)`,
      );
    return this.fabrica.desdeFila(resultado.recordset[0]);
  }

  async actualizar(codigo: string, cambios: CambiosSede): Promise<Sede | null> {
    const peticion = this.pool.request().input('codigo', UniqueIdentifier, codigo);
    const set = construirSet(peticion, [
      { columna: 'nombre', tipo: NVarChar(100), valor: cambios.nombre },
      { columna: 'direccion', tipo: NVarChar(200), valor: cambios.direccion },
      { columna: 'distrito', tipo: NVarChar(100), valor: cambios.distrito },
      { columna: 'activo', tipo: Bit, valor: cambios.activo },
    ]);
    if (set === null) return this.buscarPorCodigo(codigo);

    const resultado = await peticion.query(`UPDATE dbo.Sedes SET ${set} WHERE codigo = @codigo`);
    return resultado.rowsAffected[0] === 0 ? null : this.buscarPorCodigo(codigo);
  }
}
