import { Module } from '@nestjs/common';
import { ReservasModule } from '../reservas/reservas.module';
import { SedesModule } from '../sedes/sedes.module';
import { SalaSqlServerRepositorio } from './repositorios/sala-sqlserver.repositorio';
import { SALA_REPOSITORIO } from './repositorios/sala.repositorio';
import { SalaFactory } from './sala.factory';
import { SalasController } from './salas.controller';
import { SalasService } from './salas.service';

@Module({
  imports: [SedesModule, ReservasModule],
  controllers: [SalasController],
  providers: [
    SalasService,
    SalaFactory,
    { provide: SALA_REPOSITORIO, useClass: SalaSqlServerRepositorio },
  ],
})
export class SalasModule {}
