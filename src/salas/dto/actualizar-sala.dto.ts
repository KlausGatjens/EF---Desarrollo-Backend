import { OmitType, PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsOptional } from 'class-validator';
import { CrearSalaDto } from './crear-sala.dto';

/** DTO de entrada para PATCH /salas/:codigo. Una sala no cambia de sede. */
export class ActualizarSalaDto extends PartialType(OmitType(CrearSalaDto, ['codigoSede'] as const)) {
  @IsOptional()
  @IsBoolean({ message: 'activo debe ser true o false' })
  activo?: boolean;
}
