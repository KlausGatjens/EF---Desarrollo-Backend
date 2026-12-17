import { Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { UsuarioActual } from '../common/decoradores/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../common/interfaces/usuario-autenticado.interface';
import { SesionService } from './sesion.service';

/**
 * El inicio de sesión lo hace Keycloak (endpoint /token del realm, ver
 * request.http). La API recibe el token y expone el perfil y el cierre de sesión.
 */
@Controller('auth')
export class AuthController {
  constructor(private readonly sesionService: SesionService) {}

  /** Datos del usuario autenticado y sus roles. */
  @Get('perfil')
  perfil(@UsuarioActual() usuario: UsuarioAutenticado) {
    return {
      codigo: usuario.codigo,
      nombres: usuario.nombres,
      correo: usuario.correo,
      roles: usuario.roles,
      sesionExpiraEn: new Date(usuario.expiracion * 1000).toISOString(),
    };
  }

  /** Revoca el token actual en Redis: deja de ser aceptado aunque no haya expirado. */
  @Post('cerrar-sesion')
  @HttpCode(HttpStatus.NO_CONTENT)
  cerrarSesion(@UsuarioActual() usuario: UsuarioAutenticado): Promise<void> {
    return this.sesionService.cerrarSesion(usuario);
  }
}
