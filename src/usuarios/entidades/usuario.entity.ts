/** Usuario del coworking. Tabla dbo.Usuarios. Contraseñas y roles viven en Keycloak. */
export interface Usuario {
  codigo: string;
  keycloakId: string | null;
  nombres: string;
  correo: string;
  activo: boolean;
  fechaRegistro: Date;
}

/** Datos para registrar un usuario que inicia sesión por primera vez. */
export type NuevoUsuario = Pick<Usuario, 'nombres' | 'correo'> & { keycloakId: string };
