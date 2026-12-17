import { Module } from '@nestjs/common';
import { SedeSqlServerRepositorio } from './repositorios/sede-sqlserver.repositorio';
import { SEDE_REPOSITORIO } from './repositorios/sede.repositorio';
import { SedeFactory } from './sede.factory';
import { SedesController } from './sedes.controller';
import { SedesService } from './sedes.service';

@Module({
  controllers: [SedesController],
  providers: [
    SedesService,
    SedeFactory,
    // Inyección de Dependencias: la interfaz SedeRepositorio se resuelve con
    // la implementación de SQL Server.
    { provide: SEDE_REPOSITORIO, useClass: SedeSqlServerRepositorio },
  ],
  exports: [SedesService],
})
export class SedesModule {}
