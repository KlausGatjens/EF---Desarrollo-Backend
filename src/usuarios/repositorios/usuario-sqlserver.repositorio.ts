import { Inject, Injectable } from '@nestjs/common';
import { Bit, ConnectionPool, ISqlType, NVarChar, UniqueIdentifier } from 'mssql';
import { FilaSql } from '../../common/interfaces/fila-sql';
import { SQL_POOL } from '../../database/sqlserver/sqlserver.provider';
import { NuevoUsuario, Usuario } from '../entidades/usuario.entity';
import { UsuarioFactory } from '../usuario.factory';
import { UsuarioRepositorio } from './usuario.repositorio';

const COLUMNAS = 'codigo, keycloakId, nombres, correo, activo, fechaRegistro';

/** Implementación del repositorio de usuarios sobre SQL Server. */
@Injectable()
export class UsuarioSqlServerRepositorio implements UsuarioRepositorio {
  constructor(
    @Inject(SQL_POOL) private readonly pool: ConnectionPool,
    private readonly fabrica: UsuarioFactory,
  ) {}

  async listar(): Promise<Usuario[]> {
    const resultado = await this.pool
      .request()
      .query<FilaSql>(`SELECT ${COLUMNAS} FROM dbo.Usuarios ORDER BY nombres`);
    return resultado.recordset.map((fila) => this.fabrica.desdeFila(fila));
  }

  buscarPorCodigo(codigo: string): Promise<Usuario | null> {
    return this.buscarUno('codigo', UniqueIdentifier, codigo);
  }

  buscarPorKeycloakId(keycloakId: string): Promise<Usuario | null> {
    return this.buscarUno('keycloakId', NVarChar(64), keycloakId);
  }

  buscarPorCorreo(correo: string): Promise<Usuario | null> {
    return this.buscarUno('correo', NVarChar(150), correo);
  }

  async crear(datos: NuevoUsuario): Promise<Usuario> {
    const resultado = await this.pool
      .request()
      .input('keycloakId', NVarChar(64), datos.keycloakId)
      .input('nombres', NVarChar(100), datos.nombres)
      .input('correo', NVarChar(150), datos.correo)
      .query<FilaSql>(
        `INSERT INTO dbo.Usuarios (keycloakId, nombres, correo)
         OUTPUT INSERTED.codigo, INSERTED.keycloakId, INSERTED.nombres, INSERTED.correo,
                INSERTED.activo, INSERTED.fechaRegistro
         VALUES (@keycloakId, @nombres, @correo)`,
      );
    return this.fabrica.desdeFila(resultado.recordset[0]);
  }

  async vincularKeycloak(codigo: string, keycloakId: string): Promise<Usuario | null> {
    const resultado = await this.pool
      .request()
      .input('codigo', UniqueIdentifier, codigo)
      .input('keycloakId', NVarChar(64), keycloakId)
      .query(
        // Solo vincula si aún no tenía cuenta asociada.
        `UPDATE dbo.Usuarios SET keycloakId = @keycloakId
         WHERE codigo = @codigo AND keycloakId IS NULL`,
      );
    return resultado.rowsAffected[0] === 0 ? null : this.buscarPorCodigo(codigo);
  }

  async cambiarEstado(codigo: string, activo: boolean): Promise<Usuario | null> {
    const resultado = await this.pool
      .request()
      .input('codigo', UniqueIdentifier, codigo)
      .input('activo', Bit, activo)
      .query('UPDATE dbo.Usuarios SET activo = @activo WHERE codigo = @codigo');
    return resultado.rowsAffected[0] === 0 ? null : this.buscarPorCodigo(codigo);
  }

  /** columna es siempre un literal de esta clase, nunca un dato del cliente. */
  private async buscarUno(
    columna: 'codigo' | 'keycloakId' | 'correo',
    tipo: (() => ISqlType) | ISqlType,
    valor: string,
  ): Promise<Usuario | null> {
    const resultado = await this.pool
      .request()
      .input('valor', tipo, valor)
      .query<FilaSql>(`SELECT ${COLUMNAS} FROM dbo.Usuarios WHERE ${columna} = @valor`);
    const fila = resultado.recordset[0];
    return fila ? this.fabrica.desdeFila(fila) : null;
  }
}
