import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import jwt from 'jsonwebtoken';
import { JwksClient } from 'jwks-rsa';
import { Configuracion } from '../../config/configuracion';
import { ClaimsToken, VerificadorToken } from './verificador-token.interface';

/**
 * Verifica los access tokens (JWT) emitidos por Keycloak.
 * 1. Lee el "kid" de la cabecera del token.
 * 2. Obtiene la clave pública del realm desde el endpoint JWKS
 *    ({url}/realms/{realm}/protocol/openid-connect/certs). jwks-rsa la guarda
 *    en caché, así no se consulta a Keycloak en cada petición.
 * 3. Verifica firma RS256, emisor (iss), expiración (exp) y, si se configuró,
 *    la audiencia (aud).
 * 4. Comprueba que el token se emitió para el cliente de esta API (azp).
 */
@Injectable()
export class KeycloakVerificadorToken implements VerificadorToken {
  private readonly logger = new Logger('Keycloak');
  private readonly emisor: string;
  private readonly clientId: string;
  private readonly audiencia?: string;
  private readonly jwks: JwksClient;

  constructor(config: ConfigService) {
    const c = config.getOrThrow<Configuracion['keycloak']>('keycloak');
    this.emisor = `${c.url}/realms/${c.realm}`;
    this.clientId = c.clientId;
    this.audiencia = c.audiencia;
    this.jwks = new JwksClient({
      jwksUri: `${this.emisor}/protocol/openid-connect/certs`,
      cache: true,
      cacheMaxAge: 10 * 60 * 1000,
      rateLimit: true,
      jwksRequestsPerMinute: 10,
      timeout: 5_000,
    });
  }

  async verificar(token: string): Promise<ClaimsToken> {
    const decodificado = jwt.decode(token, { complete: true });
    if (!decodificado || typeof decodificado.payload === 'string' || !decodificado.header.kid) {
      throw new UnauthorizedException('El token de acceso no tiene un formato válido.');
    }

    const clavePublica = await this.obtenerClavePublica(decodificado.header.kid);

    let claims: ClaimsToken;
    try {
      claims = jwt.verify(token, clavePublica, {
        algorithms: ['RS256'],
        issuer: this.emisor,
        audience: this.audiencia,
      }) as ClaimsToken;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new UnauthorizedException('El token de acceso expiró. Inicia sesión nuevamente.');
      }
      throw new UnauthorizedException('El token de acceso no es válido.');
    }

    if (claims.azp !== this.clientId) {
      throw new UnauthorizedException('El token no fue emitido para esta aplicación.');
    }
    return claims;
  }

  private async obtenerClavePublica(kid: string): Promise<string> {
    try {
      const clave = await this.jwks.getSigningKey(kid);
      return clave.getPublicKey();
    } catch (error) {
      if ((error as Error).name === 'SigningKeyNotFoundError') {
        throw new UnauthorizedException('El token fue firmado con una clave desconocida.');
      }
      this.logger.error(`No se pudo obtener las claves públicas: ${(error as Error).message}`);
      throw new ServiceUnavailableException('No se pudo contactar al proveedor de identidad.');
    }
  }
}
