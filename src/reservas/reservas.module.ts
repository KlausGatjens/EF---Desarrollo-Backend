import { Module } from '@nestjs/common';
import { ReservaSqlServerRepositorio } from './repositorios/reserva-sqlserver.repositorio';
import { RESERVA_REPOSITORIO } from './repositorios/reserva.repositorio';
import { ReservaFactory } from './reserva.factory';
import { ReservasController } from './reservas.controller';
import { ReservasService } from './reservas.service';

@Module({
  controllers: [ReservasController],
  providers: [
    ReservasService,
    ReservaFactory,
    { provide: RESERVA_REPOSITORIO, useClass: ReservaSqlServerRepositorio },
  ],
  exports: [ReservasService],
})
export class ReservasModule {}
