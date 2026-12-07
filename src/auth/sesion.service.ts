import { Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Redis } from 'ioredis';
import { UsuarioAutenticado } from '../common/interfaces/usuario-autenticado.interface';
import { Configuracion } from '../config/configuracion';
import { CacheService } from '../database/redis/cache.service';
import { ClavesRedis } from '../database/redis/claves-redis';
import { REDIS_CLIENTE } from '../database/redis/redis.provider';
import { Usuario } from '../usuarios/entidades/usuario.entity';
import { UsuariosService } from '../usuarios/usuarios.service';
import { ClaimsToken } from './verificador/verificador-token.interface';

const segundosRestantes = (expiracion: number): number =>
  Math.floor(expiracion - Date.now() / 1000);

/**
 * Sesiones en Redis.
 * - Sesión: el usuario de SQL Server asociado al token se guarda en Redis
 *   para no consultar la base de datos en cada petición.
 * - Cierre de sesión: el identificador del token (jti) se guarda como
 *   revocado hasta que el token expire; mientras tanto se rechaza.
 */
@Injectable()
export class SesionService {
  private readonly logger = new Logger(SesionService.name);
  private readonly ttlSesion: number;

  constructor(
    @Inject(REDIS_CLIENTE) private readonly redis: Redis,
    private readonly cache: CacheService,
    private readonly usuariosService: UsuariosService,
    config: ConfigService,
  ) {
    this.ttlSesion = config.getOrThrow<Configuracion['cache']>('cache').ttlSesion;
  }

  async obtenerUsuario(claims: ClaimsToken): Promise<Usuario> {
    const clave = ClavesRedis.sesion(claims.sub);
    const enSesion = await this.cache.obtener<Usuario>(clave);
    if (enSesion) return enSesion;

    const usuario = await this.usuariosService.sincronizarDesdeToken(claims);
    const ttl = Math.min(this.ttlSesion, segundosRestantes(claims.exp));
    await this.cache.guardar(clave, usuario, ttl);
    return usuario;
  }

  /**
   * A diferencia de la caché, si Redis no responde aquí se rechaza la
   * petición: no se puede garantizar que el token no haya sido revocado.
   */
  async estaRevocado(jti: string): Promise<boolean> {
    try {
      return (await this.redis.exists(ClavesRedis.tokenRevocado(jti))) === 1;
    } catch (error) {
      this.logger.error(`No se pudo verificar la sesión en Redis: ${(error as Error).message}`);
      throw new ServiceUnavailableException('El servicio de sesiones no está disponible.');
    }
  }

  async cerrarSesion(usuario: UsuarioAutenticado): Promise<void> {
    const ttl = segundosRestantes(usuario.expiracion);
    if (ttl > 0) {
      await this.redis.set(ClavesRedis.tokenRevocado(usuario.jti), '1', 'EX', ttl);
    }
    await this.cache.eliminar(ClavesRedis.sesion(usuario.keycloakId));
  }
}
