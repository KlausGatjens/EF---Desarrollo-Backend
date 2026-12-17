import { Injectable } from '@nestjs/common';
import { FilaSql } from '../common/interfaces/fila-sql';
import { CrearSalaDto } from './dto/crear-sala.dto';
import { NuevaSala, Sala } from './entidades/sala.entity';

/** Factory Pattern: creación de objetos Sala desde filas SQL y desde DTOs. */
@Injectable()
export class SalaFactory {
  desdeFila(fila: FilaSql): Sala {
    return {
      codigo: String(fila.codigo).toLowerCase(),
      codigoSede: String(fila.codigoSede).toLowerCase(),
      nombreSede: String(fila.nombreSede ?? ''),
      nombre: String(fila.nombre),
      capacidad: Number(fila.capacidad),
      precioHora: Number(fila.precioHora),
      activo: Boolean(fila.activo),
      disponible: Boolean(fila.disponible),
      fechaCreacion: new Date(fila.fechaCreacion as Date),
    };
  }

  desdeDto(dto: CrearSalaDto): NuevaSala {
    return {
      codigoSede: dto.codigoSede,
      nombre: dto.nombre,
      capacidad: dto.capacidad,
      precioHora: dto.precioHora,
    };
  }
}
