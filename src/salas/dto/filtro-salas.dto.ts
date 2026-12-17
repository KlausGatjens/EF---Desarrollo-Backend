import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsUUID, Matches, Max, Min } from 'class-validator';
import { ABooleano, PATRON_FECHA } from '../../common/utilidades/transformaciones';

/** Query string de GET /salas. */
export class FiltroSalasDto {
  @IsOptional()
  @IsUUID('all', { message: 'codigoSede debe ser un UUID válido' })
  codigoSede?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'capacidadMinima debe ser un número entero' })
  @Min(1, { message: 'capacidadMinima debe ser al menos 1' })
  @Max(500, { message: 'capacidadMinima no puede superar 500' })
  capacidadMinima?: number;

  /** Por defecto solo se listan salas activas de sedes activas. */
  @IsOptional()
  @ABooleano()
  @IsBoolean({ message: 'incluirInactivas debe ser true o false' })
  incluirInactivas?: boolean;
}

/** Query string de GET /salas/:codigo/disponibilidad. */
export class DisponibilidadDto {
  /** Día (hora de Lima) con formato YYYY-MM-DD. Por defecto, hoy. */
  @IsOptional()
  @Matches(PATRON_FECHA, { message: 'fecha debe tener el formato YYYY-MM-DD' })
  fecha?: string;
}
