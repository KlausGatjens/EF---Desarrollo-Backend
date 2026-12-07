/** Claims del access token de Keycloak que usa la API. */
export interface ClaimsToken {
  sub: string;
  exp: number;
  iat?: number;
  jti?: string;
  iss?: string;
  azp?: string;
  email?: string;
  name?: string;
  given_name?: string;
  family_name?: string;
  preferred_username?: string;
  realm_access?: { roles?: string[] };
  resource_access?: Record<string, { roles?: string[] }>;
}

export const VERIFICADOR_TOKEN = Symbol('VERIFICADOR_TOKEN');

/**
 * Contrato para verificar tokens del proveedor de identidad. La API depende
 * de esta interfaz; KeycloakVerificadorToken es la implementación real y en
 * las pruebas se usa una falsa (Inyección de Dependencias).
 */
export interface VerificadorToken {
  /** Verifica firma, emisor y expiración. Lanza UnauthorizedException si no es válido. */
  verificar(token: string): Promise<ClaimsToken>;
}
