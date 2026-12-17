import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { ConnectionPool } from 'mssql';
import { hoyEnLima } from '../common/utilidades/fechas';
import { ClavesRedis } from '../database/redis/claves-redis';
import { REDIS_CLIENTE } from '../database/redis/redis.provider';
import { SQL_POOL } from '../database/sqlserver/sqlserver.provider';

export type EstadoServicio = 'ok' | 'error';

export interface EstadoSalud {
  estado: EstadoServicio;
  servicios: { sqlServer: EstadoServicio; redis: EstadoServicio };
  fecha: string;
}

/** Comprueba que SQL Server y Redis respondan, y lee las métricas del día. */
@Injectable()
export class SaludService {
  constructor(
    @Inject(SQL_POOL) private readonly pool: ConnectionPool,
    @Inject(REDIS_CLIENTE) private readonly redis: Redis,
  ) {}

  async verificar(): Promise<EstadoSalud> {
    const [sqlServer, redis] = await Promise.all([
      this.comprobar(() => this.pool.request().query('SELECT 1 AS ok')),
      this.comprobar(() => this.redis.ping()),
    ]);
    return {
      estado: sqlServer === 'ok' && redis === 'ok' ? 'ok' : 'error',
      servicios: { sqlServer, redis },
      fecha: new Date().toISOString(),
    };
  }

  /** Peticiones del día agrupadas por código HTTP (guardadas por LoggingMiddleware). */
  async metricas(fecha: string = hoyEnLima()) {
    const contadores = await this.redis.hgetall(ClavesRedis.metricas(fecha));
    const porEstado: Record<string, number> = {};
    for (const [campo, valor] of Object.entries(contadores)) {
      if (campo.startsWith('estado:')) porEstado[campo.slice('estado:'.length)] = Number(valor);
    }
    return { fecha, totalPeticiones: Number(contadores.total ?? 0), porEstado };
  }

  private async comprobar(operacion: () => Promise<unknown>): Promise<EstadoServicio> {
    try {
      await operacion();
      return 'ok';
    } catch {
      return 'error';
    }
  }
}
