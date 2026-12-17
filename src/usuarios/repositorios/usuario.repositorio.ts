import { NuevoUsuario, Usuario } from '../entidades/usuario.entity';

export const USUARIO_REPOSITORIO = Symbol('USUARIO_REPOSITORIO');

/** Repository Pattern: contrato de acceso a datos de usuarios. */
export interface UsuarioRepositorio {
  listar(): Promise<Usuario[]>;
  buscarPorCodigo(codigo: string): Promise<Usuario | null>;
  buscarPorKeycloakId(keycloakId: string): Promise<Usuario | null>;
  buscarPorCorreo(correo: string): Promise<Usuario | null>;
  crear(datos: NuevoUsuario): Promise<Usuario>;
  /** Asocia un usuario existente (carga inicial) con su cuenta de Keycloak. */
  vincularKeycloak(codigo: string, keycloakId: string): Promise<Usuario | null>;
  cambiarEstado(codigo: string, activo: boolean): Promise<Usuario | null>;
}
