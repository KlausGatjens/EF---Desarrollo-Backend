import { Injectable } from '@nestjs/common';
import { FilaSql } from '../common/interfaces/fila-sql';
import { CrearSedeDto } from './dto/crear-sede.dto';
import { NuevaSede, Sede } from './entidades/sede.entity';

/**
 * Factory Pattern: centraliza la creación de objetos Sede.
 * - desdeFila: convierte una fila de SQL Server en la entidad.
 * - desdeDto: convierte el DTO validado en los datos para registrar.
 */
@Injectable()
export class SedeFactory {
  desdeFila(fila: FilaSql): Sede {
    return {
      codigo: String(fila.codigo).toLowerCase(),
      nombre: String(fila.nombre),
      direccion: String(fila.direccion),
      distrito: String(fila.distrito),
      activo: Boolean(fila.activo),
      fechaCreacion: new Date(fila.fechaCreacion as Date),
    };
  }

  desdeDto(dto: CrearSedeDto): NuevaSede {
    return { nombre: dto.nombre, direccion: dto.direccion, distrito: dto.distrito };
  }
}
