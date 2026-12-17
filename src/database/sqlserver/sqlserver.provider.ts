import { FactoryProvider, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ConnectionPool } from 'mssql';
import { Configuracion } from '../../config/configuracion';

/** Token de inyección del pool de conexiones a SQL Server. */
export const SQL_POOL = Symbol('SQL_POOL');

/**
 * Factory Pattern: el pool se construye en una función fábrica que lee la
 * configuración, abre la conexión y recién entonces lo entrega al contenedor
 * de Inyección de Dependencias. Los repositorios lo reciben con @Inject(SQL_POOL).
 */
export const sqlServerProvider: FactoryProvider<Promise<ConnectionPool>> = {
  provide: SQL_POOL,
  inject: [ConfigService],
  useFactory: async (config: ConfigService): Promise<ConnectionPool> => {
    const logger = new Logger('SqlServer');
    const c = config.getOrThrow<Configuracion['sqlServer']>('sqlServer');

    const pool = new ConnectionPool({
      server: c.servidor,
      port: c.puerto,
      database: c.baseDatos,
      user: c.usuario,
      password: c.clave,
      options: {
        encrypt: c.cifrar,
        trustServerCertificate: c.confiarCertificado,
        // Las fechas se envían y se reciben en UTC.
        useUTC: true,
      },
      pool: { max: 10, min: 0, idleTimeoutMillis: 30_000 },
    });
    pool.on('error', (error: Error) => logger.error(`Error en el pool: ${error.message}`));

    try {
      await pool.connect();
    } catch (error) {
      throw new Error(
        `No se pudo conectar a SQL Server en ${c.servidor}:${c.puerto}/${c.baseDatos} ` +
          `(${(error as Error).message}). Revisa las variables SQL_* del archivo .env.`,
      );
    }
    logger.log(`Conectado a ${c.servidor}:${c.puerto}/${c.baseDatos}`);
    return pool;
  },
};
