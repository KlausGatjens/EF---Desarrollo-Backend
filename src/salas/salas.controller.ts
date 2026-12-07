import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Rol } from '../common/constantes/roles';
import { Roles } from '../common/decoradores/roles.decorator';
import { CodigoUuidPipe } from '../common/pipes/codigo-uuid.pipe';
import { ActualizarSalaDto } from './dto/actualizar-sala.dto';
import { CrearSalaDto } from './dto/crear-sala.dto';
import { DisponibilidadDto, FiltroSalasDto } from './dto/filtro-salas.dto';
import { DisponibilidadSala, Sala } from './entidades/sala.entity';
import { SalasService } from './salas.service';

/** Endpoints de salas. Consultar: cualquier usuario autenticado. Modificar: admin. */
@Controller('salas')
export class SalasController {
  constructor(private readonly salasService: SalasService) {}

  @Get()
  listar(@Query() filtro: FiltroSalasDto): Promise<Sala[]> {
    return this.salasService.listar(filtro);
  }

  @Get(':codigo')
  obtener(@Param('codigo', CodigoUuidPipe) codigo: string): Promise<Sala> {
    return this.salasService.obtener(codigo);
  }

  @Get(':codigo/disponibilidad')
  disponibilidad(
    @Param('codigo', CodigoUuidPipe) codigo: string,
    @Query() consulta: DisponibilidadDto,
  ): Promise<DisponibilidadSala> {
    return this.salasService.disponibilidad(codigo, consulta.fecha);
  }

  @Post()
  @Roles(Rol.ADMIN)
  crear(@Body() dto: CrearSalaDto): Promise<Sala> {
    return this.salasService.crear(dto);
  }

  @Patch(':codigo')
  @Roles(Rol.ADMIN)
  actualizar(
    @Param('codigo', CodigoUuidPipe) codigo: string,
    @Body() dto: ActualizarSalaDto,
  ): Promise<Sala> {
    return this.salasService.actualizar(codigo, dto);
  }

  @Delete(':codigo')
  @Roles(Rol.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  desactivar(@Param('codigo', CodigoUuidPipe) codigo: string): Promise<void> {
    return this.salasService.desactivar(codigo);
  }
}
