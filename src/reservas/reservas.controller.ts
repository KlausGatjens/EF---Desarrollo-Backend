import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { Rol } from '../common/constantes/roles';
import { Roles } from '../common/decoradores/roles.decorator';
import { UsuarioActual } from '../common/decoradores/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../common/interfaces/usuario-autenticado.interface';
import { CodigoUuidPipe } from '../common/pipes/codigo-uuid.pipe';
import { CrearReservaDto } from './dto/crear-reserva.dto';
import { FiltroReservasDto } from './dto/filtro-reservas.dto';
import { Reserva } from './entidades/reserva.entity';
import { ReservasService } from './reservas.service';

/**
 * Endpoints de reservas. Un usuario gestiona sus propias reservas; el admin
 * puede ver y cancelar todas.
 */
@Controller('reservas')
export class ReservasController {
  constructor(private readonly reservasService: ReservasService) {}

  /** Registra una reserva (ejecuta dbo.sp_RegistrarReserva). */
  @Post()
  crear(@Body() dto: CrearReservaDto, @UsuarioActual() usuario: UsuarioAutenticado): Promise<Reserva> {
    return this.reservasService.crear(dto, usuario);
  }

  @Get('mias')
  listarMias(
    @Query() filtro: FiltroReservasDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<Reserva[]> {
    return this.reservasService.listarMias(usuario, filtro);
  }

  @Get()
  @Roles(Rol.ADMIN)
  listar(@Query() filtro: FiltroReservasDto): Promise<Reserva[]> {
    return this.reservasService.listar(filtro);
  }

  @Get(':codigo')
  obtener(
    @Param('codigo', CodigoUuidPipe) codigo: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<Reserva> {
    return this.reservasService.obtener(codigo, usuario);
  }

  @Patch(':codigo/cancelar')
  cancelar(
    @Param('codigo', CodigoUuidPipe) codigo: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<Reserva> {
    return this.reservasService.cancelar(codigo, usuario);
  }
}
