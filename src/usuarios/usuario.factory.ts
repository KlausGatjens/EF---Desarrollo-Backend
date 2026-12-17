import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ClaimsToken } from '../auth/verificador/verificador-token.interface';
import { FilaSql } from '../common/interfaces/fila-sql';
import { NuevoUsuario, Usuario } from './entidades/usuario.entity';

/**
 * Factory Pattern para usuarios.
 * - desdeFila: fila de SQL Server -> entidad Usuario.
 * - desdeClaims: claims del token de Keycloak -> datos para registrar al
 *   usuario la primera vez que inicia sesión.
 */
@Injectable()
export class UsuarioFactory {
  desdeFila(fila: FilaSql): Usuario {
    return {
      codigo: String(fila.codigo).toLowerCase(),
      keycloakId: (fila.keycloakId as string | null) ?? null,
      nombres: String(fila.nombres),
      correo: String(fila.correo),
      activo: Boolean(fila.activo),
      fechaRegistro: new Date(fila.fechaRegistro as Date),
    };
  }

  desdeClaims(claims: ClaimsToken): NuevoUsuario {
    const correo = claims.email?.trim().toLowerCase();
    if (!correo) {
      throw new UnauthorizedException(
        'El token no incluye el correo del usuario. Revisa el scope "email" del cliente en Keycloak.',
      );
    }
    const nombreCompleto = [claims.given_name, claims.family_name].filter(Boolean).join(' ');
    const nombres = (claims.name || nombreCompleto || claims.preferred_username || correo).slice(0, 100);
    return { keycloakId: claims.sub, nombres, correo };
  }
}
