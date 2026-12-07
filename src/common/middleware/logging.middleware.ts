import { Inject, Injectable, Logger, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import type { Redis } from 'ioredis';
import { randomUUID } from 'node:crypto';
import { ClavesRedis, TTL_METRICAS } from '../../database/redis/claves-redis';
import { REDIS_CLIENTE } from '../../database/redis/redis.provider';
import { hoyEnLima } from '../utilidades/fechas';

/**
 * Middleware de logging de peticiones.
 * - Asigna un identificador a cada petición (cabecera X-Request-Id).
 * - Al terminar la respuesta registra método, ruta, estado, duración y usuario.
 * - Acumula métricas del día en Redis (total y conteo por código HTTP).
 */
@Injectable()
export class LoggingMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  constructor(@Inject(REDIS_CLIENTE) private readonly redis: Redis) {}

  use(peticion: Request, respuesta: Response, siguiente: NextFunction): void {
    const inicio = process.hrtime.bigint();
    const idRecibido = peticion.header('x-request-id');
    const idPeticion = idRecibido && idRecibido.length <= 100 ? idRecibido : randomUUID();
    peticion.idPeticion = idPeticion;
    respuesta.setHeader('X-Request-Id', idPeticion);

    respuesta.on('finish', () => {
      const duracionMs = Number(process.hrtime.bigint() - inicio) / 1_000_000;
      const usuario = peticion.usuario?.correo ?? 'anónimo';
      const linea =
        `[${idPeticion}] ${peticion.method} ${peticion.originalUrl} ` +
        `${respuesta.statusCode} ${duracionMs.toFixed(1)} ms - ${usuario}`;

      if (respuesta.statusCode >= 500) this.logger.error(linea);
      else if (respuesta.statusCode >= 400) this.logger.warn(linea);
      else this.logger.log(linea);

      void this.registrarMetrica(respuesta.statusCode);
    });

    siguiente();
  }

  private async registrarMetrica(estado: number): Promise<void> {
    const clave = ClavesRedis.metricas(hoyEnLima());
    try {
      await this.redis
        .multi()
        .hincrby(clave, 'total', 1)
        .hincrby(clave, `estado:${estado}`, 1)
        .expire(clave, TTL_METRICAS)
        .exec();
    } catch {
      // Las métricas son informativas: un fallo de Redis no afecta la respuesta.
    }
  }
}
