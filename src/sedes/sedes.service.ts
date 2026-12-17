import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Configuracion } from '../config/configuracion';
import { CacheService } from '../database/redis/cache.service';
import { ClavesRedis } from '../database/redis/claves-redis';
import { ActualizarSedeDto } from './dto/actualizar-sede.dto';
import { CrearSedeDto } from './dto/crear-sede.dto';
import { Sede } from './entidades/sede.entity';
import { SEDE_REPOSITORIO, type SedeRepositorio } from './repositorios/sede.repositorio';
import { SedeFactory } from './sede.factory';

/**
 * Service Layer: reglas de negocio de sedes. Los controladores no acceden a
 * la base de datos; llaman a este servicio, que usa el repositorio (SQL
 * Server) y la caché (Redis).
 */
@Injectable()
export class SedesService {
  private readonly ttlCatalogo: number;

  constructor(
    @Inject(SEDE_REPOSITORIO) private readonly repositorio: SedeRepositorio,
    private readonly fabrica: SedeFactory,
    private readonly cache: CacheService,
    config: ConfigService,
  ) {
    this.ttlCatalogo = config.getOrThrow<Configuracion['cache']>('cache').ttlCatalogo;
  }

  listar(): Promise<Sede[]> {
    return this.cache.obtenerOCalcular(ClavesRedis.sedes(), this.ttlCatalogo, () =>
      this.repositorio.listar(),
    );
  }

  async obtener(codigo: string): Promise<Sede> {
    const sede = await this.repositorio.buscarPorCodigo(codigo);
    if (!sede) throw new NotFoundException('La sede no existe.');
    return sede;
  }

  async crear(dto: CrearSedeDto): Promise<Sede> {
    const sede = await this.repositorio.crear(this.fabrica.desdeDto(dto));
    await this.invalidarCache();
    return sede;
  }

  async actualizar(codigo: string, dto: ActualizarSedeDto): Promise<Sede> {
    const sede = await this.repositorio.actualizar(codigo, dto);
    if (!sede) throw new NotFoundException('La sede no existe.');
    await this.invalidarCache();
    return sede;
  }

  /** Las salas muestran el nombre y el estado de su sede: también se invalidan. */
  private async invalidarCache(): Promise<void> {
    await this.cache.eliminar(ClavesRedis.sedes());
    await this.cache.eliminarPorPatron(
      ClavesRedis.salasListaPatron(),
      ClavesRedis.salasDetallePatron(),
      ClavesRedis.disponibilidadPatron(),
    );
  }
}
