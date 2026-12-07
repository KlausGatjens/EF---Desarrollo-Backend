import { Rol } from '../constantes/roles';

/** Usuario de la petición: datos de SQL Server + roles y sesión del token de Keycloak. */
export interface UsuarioAutenticado {
  codigo: string;
  keycloakId: string;
  nombres: string;
  correo: string;
  roles: string[];
  /** Identificador del token (claim jti), usado para cerrar la sesión. */
  jti: string;
  /** Expiración del token en segundos desde epoch (claim exp). */
  expiracion: number;
}

export const esAdmin = (usuario: UsuarioAutenticado): boolean => usuario.roles.includes(Rol.ADMIN);

declare module 'express-serve-static-core' {
  interface Request {
    usuario?: UsuarioAutenticado;
    idPeticion?: string;
  }
}
