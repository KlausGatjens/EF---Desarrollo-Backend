import { FactoryProvider, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';
import { Configuracion } from '../../config/configuracion';

/** Token de inyección del cliente de Redis. */
export const REDIS_CLIENTE = Symbol('REDIS_CLIENTE');

/**
 * Factory Pattern: construye y conecta el cliente de Redis a partir de la
 * configuración antes de entregarlo al contenedor de dependencias.
 */
export const redisProvider: FactoryProvider<Promise<Redis>> = {
  provide: REDIS_CLIENTE,
  inject: [ConfigService],
  useFactory: async (config: ConfigService): Promise<Redis> => {
    const logger = new Logger('Redis');
    const c = config.getOrThrow<Configuracion['redis']>('redis');

    const cliente = new Redis({
      host: c.host,
      port: c.puerto,
      username: c.usuario,
      password: c.clave,
      db: c.baseDatos,
      tls: c.tls ? {} : undefined,
      lazyConnect: true,
      // Falla rápido si Redis no responde en lugar de encolar comandos.
      maxRetriesPerRequest: 2,
      connectTimeout: 5_000,
    });
    cliente.on('error', (error: Error) => logger.error(error.message));

    try {
      await cliente.connect();
    } catch (error) {
      cliente.disconnect();
      throw new Error(
        `No se pudo conectar a Redis en ${c.host}:${c.puerto} ` +
          `(${(error as Error).message}). Revisa las variables REDIS_* del archivo .env.`,
      );
    }
    logger.log(`Conectado a ${c.host}:${c.puerto} (db ${c.baseDatos})`);
    return cliente;
  },
};
