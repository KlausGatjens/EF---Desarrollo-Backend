import { SetMetadata } from '@nestjs/common';
import { Rol } from '../constantes/roles';

export const ROLES_REQUERIDOS = 'rolesRequeridos';

/** Restringe un endpoint a uno o más roles de Keycloak. */
export const Roles = (...roles: Rol[]) => SetMetadata(ROLES_REQUERIDOS, roles);
