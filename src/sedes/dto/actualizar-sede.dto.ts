import { PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsOptional } from 'class-validator';
import { CrearSedeDto } from './crear-sede.dto';

/** DTO de entrada para PATCH /sedes/:codigo. Todos los campos son opcionales. */
export class ActualizarSedeDto extends PartialType(CrearSedeDto) {
  @IsOptional()
  @IsBoolean({ message: 'activo debe ser true o false' })
  activo?: boolean;
}
