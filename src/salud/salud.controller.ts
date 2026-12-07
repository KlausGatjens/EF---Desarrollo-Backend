import { Controller, Get, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Rol } from '../common/constantes/roles';
import { Publico } from '../common/decoradores/publico.decorator';
import { Roles } from '../common/decoradores/roles.decorator';
import { DisponibilidadDto } from '../salas/dto/filtro-salas.dto';
import { EstadoSalud, SaludService } from './salud.service';

@Controller('salud')
export class SaludController {
  constructor(private readonly saludService: SaludService) {}

  /** Público: 200 si SQL Server y Redis responden, 503 si alguno falla. */
  @Get()
  @Publico()
  async verificar(@Res({ passthrough: true }) respuesta: Response): Promise<EstadoSalud> {
    const salud = await this.saludService.verificar();
    if (salud.estado !== 'ok') respuesta.status(503);
    return salud;
  }

  /** Solo admin: métricas de peticiones del día guardadas en Redis. */
  @Get('metricas')
  @Roles(Rol.ADMIN)
  metricas(@Query() consulta: DisponibilidadDto) {
    return this.saludService.metricas(consulta.fecha);
  }
}
