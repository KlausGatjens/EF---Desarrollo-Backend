import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { REDIS_CLIENTE } from './redis.provider';

/**
 * Caché en memoria sobre Redis (patrón cache-aside).
 * Si Redis falla, la caché se omite y la API consulta SQL Server: un problema
 * de caché nunca debe impedir responder.
 */
@Injectable()
export class CacheService {
  private readonly logger = new Logger(CacheService.name);

  constructor(@Inject(REDIS_CLIENTE) private readonly redis: Redis) {}

  async obtener<T>(clave: string): Promise<T | null> {
    try {
      const valor = await this.redis.get(clave);
      return valor === null ? null : (JSON.parse(valor) as T);
    } catch (error) {
      this.advertir('leer', clave, error);
      return null;
    }
  }

  async guardar(clave: string, valor: unknown, ttlSegundos: number): Promise<void> {
    if (ttlSegundos <= 0) return;
    try {
      await this.redis.set(clave, JSON.stringify(valor), 'EX', ttlSegundos);
    } catch (error) {
      this.advertir('guardar', clave, error);
    }
  }

  /** Devuelve el valor en caché o lo calcula, lo guarda y lo devuelve. */
  async obtenerOCalcular<T>(clave: string, ttlSegundos: number, calcular: () => Promise<T>): Promise<T> {
    const enCache = await this.obtener<T>(clave);
    if (enCache !== null) return enCache;
    const valor = await calcular();
    await this.guardar(clave, valor, ttlSegundos);
    return valor;
  }

  async eliminar(...claves: string[]): Promise<void> {
    if (claves.length === 0) return;
    try {
      await this.redis.del(...claves);
    } catch (error) {
      this.advertir('eliminar', claves.join(', '), error);
    }
  }

  /** Elimina todas las claves que coinciden con un patrón (usa SCAN, no KEYS). */
  async eliminarPorPatron(...patrones: string[]): Promise<void> {
    for (const patron of patrones) {
      try {
        let cursor = '0';
        do {
          const [siguiente, claves] = await this.redis.scan(cursor, 'MATCH', patron, 'COUNT', 100);
          if (claves.length > 0) await this.redis.del(...claves);
          cursor = siguiente;
        } while (cursor !== '0');
      } catch (error) {
        this.advertir('invalidar', patron, error);
      }
    }
  }

  private advertir(operacion: string, clave: string, error: unknown): void {
    const mensaje = error instanceof Error ? error.message : String(error);
    this.logger.warn(`No se pudo ${operacion} "${clave}" en Redis: ${mensaje}`);
  }
}
