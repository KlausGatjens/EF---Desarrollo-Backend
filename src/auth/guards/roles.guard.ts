import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { Rol } from '../../common/constantes/roles';
import { ROLES_REQUERIDOS } from '../../common/decoradores/roles.decorator';

/** Guard global de autorización: aplica @Roles(...) usando los roles del token. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(contexto: ExecutionContext): boolean {
    const requeridos = this.reflector.getAllAndOverride<Rol[] | undefined>(ROLES_REQUERIDOS, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);
    if (!requeridos || requeridos.length === 0) return true;

    const { usuario } = contexto.switchToHttp().getRequest<Request>();
    if (!usuario || !requeridos.some((rol) => usuario.roles.includes(rol))) {
      throw new ForbiddenException('No tienes permisos para realizar esta acción.');
    }
    return true;
  }
}
