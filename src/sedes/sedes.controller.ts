import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { Rol } from '../common/constantes/roles';
import { Roles } from '../common/decoradores/roles.decorator';
import { CodigoUuidPipe } from '../common/pipes/codigo-uuid.pipe';
import { ActualizarSedeDto } from './dto/actualizar-sede.dto';
import { CrearSedeDto } from './dto/crear-sede.dto';
import { Sede } from './entidades/sede.entity';
import { SedesService } from './sedes.service';

/** Endpoints de sedes. Consultar: cualquier usuario autenticado. Modificar: admin. */
@Controller('sedes')
export class SedesController {
  constructor(private readonly sedesService: SedesService) {}

  @Get()
  listar(): Promise<Sede[]> {
    return this.sedesService.listar();
  }

  @Get(':codigo')
  obtener(@Param('codigo', CodigoUuidPipe) codigo: string): Promise<Sede> {
    return this.sedesService.obtener(codigo);
  }

  @Post()
  @Roles(Rol.ADMIN)
  crear(@Body() dto: CrearSedeDto): Promise<Sede> {
    return this.sedesService.crear(dto);
  }

  @Patch(':codigo')
  @Roles(Rol.ADMIN)
  actualizar(
    @Param('codigo', CodigoUuidPipe) codigo: string,
    @Body() dto: ActualizarSedeDto,
  ): Promise<Sede> {
    return this.sedesService.actualizar(codigo, dto);
  }
}
