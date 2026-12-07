import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { Rol } from '../common/constantes/roles';
import { Roles } from '../common/decoradores/roles.decorator';
import { UsuarioActual } from '../common/decoradores/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../common/interfaces/usuario-autenticado.interface';
import { CodigoUuidPipe } from '../common/pipes/codigo-uuid.pipe';
import { CambiarEstadoUsuarioDto } from './dto/cambiar-estado-usuario.dto';
import { Usuario } from './entidades/usuario.entity';
import { UsuariosService } from './usuarios.service';

/**
 * Administración de usuarios (solo admin). Los usuarios se registran solos
 * al iniciar sesión con Keycloak; ver GET /auth/perfil.
 */
@Controller('usuarios')
@Roles(Rol.ADMIN)
export class UsuariosController {
  constructor(private readonly usuariosService: UsuariosService) {}

  @Get()
  listar(): Promise<Usuario[]> {
    return this.usuariosService.listar();
  }

  @Get(':codigo')
  obtener(@Param('codigo', CodigoUuidPipe) codigo: string): Promise<Usuario> {
    return this.usuariosService.obtener(codigo);
  }

  @Patch(':codigo/estado')
  cambiarEstado(
    @Param('codigo', CodigoUuidPipe) codigo: string,
    @Body() dto: CambiarEstadoUsuarioDto,
    @UsuarioActual() actual: UsuarioAutenticado,
  ): Promise<Usuario> {
    return this.usuariosService.cambiarEstado(codigo, dto.activo, actual);
  }
}
