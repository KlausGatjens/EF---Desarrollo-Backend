import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { createHash } from 'node:crypto';
import { ES_PUBLICO } from '../../common/decoradores/publico.decorator';
import { SesionService } from '../sesion.service';
import {
  ClaimsToken,
  VERIFICADOR_TOKEN,
  type VerificadorToken,
} from '../verificador/verificador-token.interface';

/**
 * Guard global de autenticación. Todas las rutas exigen
 * "Authorization: Bearer <token de Keycloak>", salvo las marcadas con @Publico().
 */
@Injectable()
export class AutenticacionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(VERIFICADOR_TOKEN) private readonly verificador: VerificadorToken,
    private readonly sesiones: SesionService,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const esPublico = this.reflector.getAllAndOverride<boolean>(ES_PUBLICO, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);
    if (esPublico) return true;

    const peticion = contexto.switchToHttp().getRequest<Request>();
    const token = this.extraerToken(peticion);
    const claims = await this.verificador.verificar(token);

    // Keycloak incluye jti; si no viniera, se usa un hash del token.
    const jti = claims.jti ?? createHash('sha256').update(token).digest('hex');
    if (await this.sesiones.estaRevocado(jti)) {
      throw new UnauthorizedException('La sesión fue cerrada. Inicia sesión nuevamente.');
    }

    const usuario = await this.sesiones.obtenerUsuario(claims);
    if (!usuario.activo) {
      throw new ForbiddenException('Tu usuario está desactivado. Contacta al administrador.');
    }

    peticion.usuario = {
      codigo: usuario.codigo,
      keycloakId: claims.sub,
      nombres: usuario.nombres,
      correo: usuario.correo,
      roles: this.extraerRoles(claims),
      jti,
      expiracion: claims.exp,
    };
    return true;
  }

  private extraerToken(peticion: Request): string {
    const [tipo, token] = (peticion.header('authorization') ?? '').split(' ');
    if (tipo?.toLowerCase() !== 'bearer' || !token) {
      throw new UnauthorizedException(
        'Se requiere un token de acceso: Authorization: Bearer <token>.',
      );
    }
    return token;
  }

  /** Roles del realm y del cliente (realm_access y resource_access). */
  private extraerRoles(claims: ClaimsToken): string[] {
    const roles = new Set(claims.realm_access?.roles ?? []);
    if (claims.azp) claims.resource_access?.[claims.azp]?.roles?.forEach((rol) => roles.add(rol));
    return [...roles];
  }
}
