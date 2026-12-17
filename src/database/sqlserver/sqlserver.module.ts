import { Global, Inject, Logger, Module, OnApplicationShutdown } from '@nestjs/common';
import { ConnectionPool } from 'mssql';
import { SQL_POOL, sqlServerProvider } from './sqlserver.provider';

/** Módulo global: cualquier repositorio puede inyectar SQL_POOL. */
@Global()
@Module({
  providers: [sqlServerProvider],
  exports: [SQL_POOL],
})
export class SqlServerModule implements OnApplicationShutdown {
  private readonly logger = new Logger('SqlServer');

  constructor(@Inject(SQL_POOL) private readonly pool: ConnectionPool) {}

  async onApplicationShutdown(): Promise<void> {
    await this.pool.close();
    this.logger.log('Conexión cerrada');
  }
}
