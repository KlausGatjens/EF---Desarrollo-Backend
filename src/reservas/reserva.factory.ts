import { ForbiddenException, Injectable } from '@nestjs/common';
import { FilaSql } from '../common/interfaces/fila-sql';
import { esAdmin, UsuarioAutenticado } from '../common/interfaces/usuario-autenticado.interface';
import { CrearReservaDto } from './dto/crear-reserva.dto';
import { EstadoReserva, Reserva, SolicitudReserva } from './entidades/reserva.entity';

const aFecha = (valor: unknown): Date | null =>
  valor === null || valor === undefined ? null : new Date(valor as Date);

/**
 * Factory Pattern para reservas.
 * - desdeFila: fila de SQL Server -> entidad Reserva.
 * - crearSolicitud: DTO + usuario autenticado -> parámetros del procedimiento.
 *   Decide para quién es la reserva: un usuario reserva para sí mismo; solo
 *   un admin puede indicar otro codigoUsuario.
 */
@Injectable()
export class ReservaFactory {
  desdeFila(fila: FilaSql): Reserva {
    return {
      codigo: String(fila.codigo).toLowerCase(),
      codigoSala: String(fila.codigoSala).toLowerCase(),
      nombreSala: String(fila.nombreSala ?? ''),
      codigoUsuario: String(fila.codigoUsuario).toLowerCase(),
      nombresUsuario: String(fila.nombresUsuario ?? ''),
      fechaInicio: new Date(fila.fechaInicio as Date),
      fechaFin: new Date(fila.fechaFin as Date),
      cantidadAsistentes: Number(fila.cantidadAsistentes),
      motivo: (fila.motivo as string | null) ?? null,
      montoTotal: Number(fila.montoTotal),
      estado: fila.estado as EstadoReserva,
      fechaRegistro: new Date(fila.fechaRegistro as Date),
      fechaCancelacion: aFecha(fila.fechaCancelacion),
    };
  }

  crearSolicitud(dto: CrearReservaDto, usuario: UsuarioAutenticado): SolicitudReserva {
    if (dto.codigoUsuario && dto.codigoUsuario.toLowerCase() !== usuario.codigo && !esAdmin(usuario)) {
      throw new ForbiddenException('Solo un administrador puede registrar reservas para otro usuario.');
    }
    return {
      codigoSala: dto.codigoSala,
      codigoUsuario: dto.codigoUsuario ?? usuario.codigo,
      fechaInicio: new Date(dto.fechaInicio),
      fechaFin: new Date(dto.fechaFin),
      cantidadAsistentes: dto.cantidadAsistentes,
      motivo: dto.motivo ? dto.motivo : null,
    };
  }
}
