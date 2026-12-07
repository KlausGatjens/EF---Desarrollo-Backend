import { Global, Inject, Logger, Module, OnApplicationShutdown } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { CacheService } from './cache.service';
import { REDIS_CLIENTE, redisProvider } from './redis.provider';

/** Módulo global: expone el cliente de Redis y el servicio de caché. */
@Global()
@Module({
  providers: [redisProvider, CacheService],
  exports: [REDIS_CLIENTE, CacheService],
})
export class RedisModule implements OnApplicationShutdown {
  private readonly logger = new Logger('Redis');

  constructor(@Inject(REDIS_CLIENTE) private readonly redis: Redis) {}

  async onApplicationShutdown(): Promise<void> {
    await this.redis.quit();
    this.logger.log('Conexión cerrada');
  }
}
