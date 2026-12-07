import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ClaimsToken } from '../auth/verificador/verificador-token.interface';
import { UsuarioAutenticado } from '../common/interfaces/usuario-autenticado.interface';
import { CacheService } from '../database/redis/cache.service';
import { ClavesRedis } from '../database/redis/claves-redis';
import { esViolacionUnica } from '../database/sqlserver/errores-sql';
import { Usuario } from './entidades/usuario.entity';
import { USUARIO_REPOSITORIO, type UsuarioRepositorio } from './repositorios/usuario.repositorio';
import { UsuarioFactory } from './usuario.factory';

/** Service Layer de usuarios: administración y sincronización con Keycloak. */
@Injectable()
export class UsuariosService {
  constructor(
    @Inject(USUARIO_REPOSITORIO) private readonly repositorio: UsuarioRepositorio,
    private readonly fabrica: UsuarioFactory,
    private readonly cache: CacheService,
  ) {}

  listar(): Promise<Usuario[]> {
    return this.repositorio.listar();
  }

  async obtener(codigo: string): Promise<Usuario> {
    const usuario = await this.repositorio.buscarPorCodigo(codigo);
    if (!usuario) throw new NotFoundException('El usuario no existe.');
    return usuario;
  }

  async cambiarEstado(codigo: string, activo: boolean, actual: UsuarioAutenticado): Promise<Usuario> {
    if (!activo && codigo.toLowerCase() === actual.codigo) {
      throw new ConflictException('No puedes desactivar tu propio usuario.');
    }
    const usuario = await this.repositorio.cambiarEstado(codigo, activo);
    if (!usuario) throw new NotFoundException('El usuario no existe.');
    // Se descarta su sesión en Redis para que el cambio aplique en la siguiente petición.
    if (usuario.keycloakId) await this.cache.eliminar(ClavesRedis.sesion(usuario.keycloakId));
    return usuario;
  }

  /**
   * Obtiene el usuario de SQL Server que corresponde al token de Keycloak:
   * 1. Busca por keycloakId (sub del token).
   * 2. Si no existe, busca por correo y lo vincula (usuarios de la carga inicial).
   * 3. Si tampoco existe, lo registra (primer inicio de sesión).
   */
  async sincronizarDesdeToken(claims: ClaimsToken): Promise<Usuario> {
    const vinculado = await this.repositorio.buscarPorKeycloakId(claims.sub);
    if (vinculado) return vinculado;

    const datos = this.fabrica.desdeClaims(claims);
    const porCorreo = await this.repositorio.buscarPorCorreo(datos.correo);
    if (porCorreo) {
      if (porCorreo.keycloakId && porCorreo.keycloakId !== claims.sub) {
        throw new ConflictException('El correo ya está vinculado a otra cuenta de Keycloak.');
      }
      const actualizado = await this.repositorio.vincularKeycloak(porCorreo.codigo, claims.sub);
      return actualizado ?? this.releerVinculado(claims.sub);
    }

    try {
      return await this.repositorio.crear(datos);
    } catch (error) {
      // Dos peticiones simultáneas del mismo usuario nuevo: la segunda choca
      // con el índice único y lee el registro que creó la primera.
      if (esViolacionUnica(error)) return this.releerVinculado(claims.sub);
      throw error;
    }
  }

  private async releerVinculado(keycloakId: string): Promise<Usuario> {
    const usuario = await this.repositorio.buscarPorKeycloakId(keycloakId);
    if (!usuario) throw new ConflictException('No se pudo vincular el usuario. Intenta nuevamente.');
    return usuario;
  }
}
