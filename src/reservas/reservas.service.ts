import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { esAdmin, UsuarioAutenticado } from '../common/interfaces/usuario-autenticado.interface';
import { rangoDiaLima } from '../common/utilidades/fechas';
import { CacheService } from '../database/redis/cache.service';
import { ClavesRedis } from '../database/redis/claves-redis';
import { CrearReservaDto } from './dto/crear-reserva.dto';
import { FiltroReservasDto } from './dto/filtro-reservas.dto';
import { FiltroReservas, Reserva } from './entidades/reserva.entity';
import { RESERVA_REPOSITORIO, type ReservaRepositorio } from './repositorios/reserva.repositorio';
import { ReservaFactory } from './reserva.factory';

/** Service Layer de reservas: permisos, cancelación e invalidación de caché. */
@Injectable()
export class ReservasService {
  constructor(
    @Inject(RESERVA_REPOSITORIO) private readonly repositorio: ReservaRepositorio,
    private readonly fabrica: ReservaFactory,
    private readonly cache: CacheService,
  ) {}

  async crear(dto: CrearReservaDto, usuario: UsuarioAutenticado): Promise<Reserva> {
    const solicitud = this.fabrica.crearSolicitud(dto, usuario);
    const reserva = await this.repositorio.registrar(solicitud);
    // La disponibilidad de la sala cambió: se descarta la que estaba en Redis.
    await this.cache.eliminarPorPatron(ClavesRedis.disponibilidadPatron(reserva.codigoSala));
    return reserva;
  }

  /** Reservas del usuario autenticado. */
  listarMias(usuario: UsuarioAutenticado, filtro: FiltroReservasDto): Promise<Reserva[]> {
    return this.repositorio.listar({ ...this.aFiltro(filtro), codigoUsuario: usuario.codigo });
  }

  /** Todas las reservas (solo admin). */
  listar(filtro: FiltroReservasDto): Promise<Reserva[]> {
    return this.repositorio.listar(this.aFiltro(filtro));
  }

  async obtener(codigo: string, usuario: UsuarioAutenticado): Promise<Reserva> {
    const reserva = await this.repositorio.buscarPorCodigo(codigo);
    if (!reserva) throw new NotFoundException('La reserva no existe.');
    this.verificarAcceso(reserva, usuario);
    return reserva;
  }

  async cancelar(codigo: string, usuario: UsuarioAutenticado): Promise<Reserva> {
    const reserva = await this.obtener(codigo, usuario);
    if (reserva.estado === 'CANCELADA') {
      throw new ConflictException('La reserva ya está cancelada.');
    }
    if (new Date(reserva.fechaInicio).getTime() <= Date.now()) {
      throw new ConflictException('No se puede cancelar una reserva que ya empezó o terminó.');
    }

    const cancelada = await this.repositorio.cancelar(codigo);
    // Si otra petición la canceló justo antes, el UPDATE no afecta filas.
    if (!cancelada) throw new ConflictException('La reserva ya está cancelada.');

    await this.cache.eliminarPorPatron(ClavesRedis.disponibilidadPatron(cancelada.codigoSala));
    return cancelada;
  }

  /** Reservas confirmadas de una sala que se cruzan con [desde, hasta). */
  confirmadasDeSala(codigoSala: string, desde: Date, hasta: Date): Promise<Reserva[]> {
    return this.repositorio.listar({ codigoSala, estado: 'CONFIRMADA', desde, hasta });
  }

  private verificarAcceso(reserva: Reserva, usuario: UsuarioAutenticado): void {
    if (reserva.codigoUsuario !== usuario.codigo && !esAdmin(usuario)) {
      throw new ForbiddenException('No tienes acceso a esta reserva.');
    }
  }

  private aFiltro(dto: FiltroReservasDto): FiltroReservas {
    const rango = dto.fecha ? rangoDiaLima(dto.fecha) : undefined;
    return {
      codigoSala: dto.codigoSala,
      codigoUsuario: dto.codigoUsuario,
      estado: dto.estado,
      desde: rango?.inicio,
      hasta: rango?.fin,
    };
  }
}
