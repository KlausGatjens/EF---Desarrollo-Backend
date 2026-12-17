import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  calcularDisponibilidad,
  HORA_APERTURA,
  HORA_CIERRE,
  hoyEnLima,
  rangoDiaLima,
  ZONA_HORARIA,
} from '../common/utilidades/fechas';
import { Configuracion } from '../config/configuracion';
import { CacheService } from '../database/redis/cache.service';
import { ClavesRedis } from '../database/redis/claves-redis';
import { ReservasService } from '../reservas/reservas.service';
import { SedesService } from '../sedes/sedes.service';
import { ActualizarSalaDto } from './dto/actualizar-sala.dto';
import { CrearSalaDto } from './dto/crear-sala.dto';
import { FiltroSalasDto } from './dto/filtro-salas.dto';
import { DisponibilidadSala, Sala } from './entidades/sala.entity';
import { SALA_REPOSITORIO, type SalaRepositorio } from './repositorios/sala.repositorio';
import { SalaFactory } from './sala.factory';

const dosDigitos = (hora: number) => String(hora).padStart(2, '0');

/** Service Layer de salas: catálogo con caché en Redis y disponibilidad por día. */
@Injectable()
export class SalasService {
  private readonly ttl: Configuracion['cache'];

  constructor(
    @Inject(SALA_REPOSITORIO) private readonly repositorio: SalaRepositorio,
    private readonly fabrica: SalaFactory,
    private readonly sedesService: SedesService,
    private readonly reservasService: ReservasService,
    private readonly cache: CacheService,
    config: ConfigService,
  ) {
    this.ttl = config.getOrThrow<Configuracion['cache']>('cache');
  }

  listar(filtro: FiltroSalasDto): Promise<Sala[]> {
    const claveFiltro = [
      `sede=${filtro.codigoSede?.toLowerCase() ?? 'todas'}`,
      `capacidad=${filtro.capacidadMinima ?? 0}`,
      `inactivas=${filtro.incluirInactivas === true}`,
    ].join(';');
    return this.cache.obtenerOCalcular(ClavesRedis.salasLista(claveFiltro), this.ttl.ttlCatalogo, () =>
      this.repositorio.listar(filtro),
    );
  }

  async obtener(codigo: string): Promise<Sala> {
    const clave = ClavesRedis.salaDetalle(codigo.toLowerCase());
    const enCache = await this.cache.obtener<Sala>(clave);
    if (enCache) return enCache;

    const sala = await this.repositorio.buscarPorCodigo(codigo);
    if (!sala) throw new NotFoundException('La sala no existe.');
    await this.cache.guardar(clave, sala, this.ttl.ttlCatalogo);
    return sala;
  }

  /**
   * Bloques ocupados y libres de una sala en un día (hora de Lima), calculados
   * con las reservas confirmadas. Se guarda en Redis por poco tiempo y se
   * invalida cada vez que se registra o cancela una reserva de la sala.
   */
  async disponibilidad(codigo: string, fecha: string = hoyEnLima()): Promise<DisponibilidadSala> {
    const sala = await this.obtener(codigo);
    const clave = ClavesRedis.disponibilidad(sala.codigo, fecha);

    return this.cache.obtenerOCalcular(clave, this.ttl.ttlDisponibilidad, async () => {
      const { inicio, fin } = rangoDiaLima(fecha);
      const reservas = await this.reservasService.confirmadasDeSala(sala.codigo, inicio, fin);
      const { ocupados, libres } = calcularDisponibilidad(
        fecha,
        reservas.map((r) => ({ inicio: new Date(r.fechaInicio), fin: new Date(r.fechaFin) })),
      );
      return {
        codigoSala: sala.codigo,
        nombreSala: sala.nombre,
        fecha,
        zonaHoraria: ZONA_HORARIA,
        horarioAtencion: `${dosDigitos(HORA_APERTURA)}:00 - ${dosDigitos(HORA_CIERRE)}:00`,
        ocupados,
        libres: sala.disponible ? libres : [],
        consultadoEn: new Date().toISOString(),
      };
    });
  }

  async crear(dto: CrearSalaDto): Promise<Sala> {
    await this.sedesService.obtener(dto.codigoSede); // 404 si la sede no existe
    const sala = await this.repositorio.crear(this.fabrica.desdeDto(dto));
    await this.invalidarCache(sala.codigo);
    return sala;
  }

  async actualizar(codigo: string, dto: ActualizarSalaDto): Promise<Sala> {
    const sala = await this.repositorio.actualizar(codigo, dto);
    if (!sala) throw new NotFoundException('La sala no existe.');
    await this.invalidarCache(sala.codigo);
    return sala;
  }

  /** Baja lógica: la sala queda inactiva y conserva su historial de reservas. */
  async desactivar(codigo: string): Promise<void> {
    await this.actualizar(codigo, { activo: false });
  }

  private async invalidarCache(codigoSala: string): Promise<void> {
    await this.cache.eliminar(ClavesRedis.salaDetalle(codigoSala));
    await this.cache.eliminarPorPatron(
      ClavesRedis.salasListaPatron(),
      ClavesRedis.disponibilidadPatron(codigoSala),
    );
  }
}
