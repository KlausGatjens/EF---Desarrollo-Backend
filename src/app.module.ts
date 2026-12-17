import { MiddlewareConsumer, Module, NestModule, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { AuthModule } from './auth/auth.module';
import { FiltroExcepcionesGlobal } from './common/filtros/excepciones.filter';
import { LoggingMiddleware } from './common/middleware/logging.middleware';
import { ValidacionPeticionMiddleware } from './common/middleware/validacion-peticion.middleware';
import { configuracion } from './config/configuracion';
import { esquemaVariablesEntorno } from './config/validacion-entorno';
import { RedisModule } from './database/redis/redis.module';
import { SqlServerModule } from './database/sqlserver/sqlserver.module';
import { ReservasModule } from './reservas/reservas.module';
import { SalasModule } from './salas/salas.module';
import { SaludModule } from './salud/salud.module';
import { SedesModule } from './sedes/sedes.module';
import { UsuariosModule } from './usuarios/usuarios.module';

/**
 * Módulo raíz. Reúne la configuración, las conexiones (SQL Server y Redis),
 * la autenticación y los módulos de negocio, y registra los middleware, el
 * pipe de validación y el filtro de excepciones globales.
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuracion],
      validationSchema: esquemaVariablesEntorno,
      validationOptions: { abortEarly: false, allowUnknown: true },
    }),
    SqlServerModule,
    RedisModule,
    AuthModule,
    SedesModule,
    SalasModule,
    UsuariosModule,
    ReservasModule,
    SaludModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: FiltroExcepcionesGlobal },
    {
      provide: APP_PIPE,
      // Valida cada @Body/@Query contra su DTO (class-validator).
      useValue: new ValidationPipe({
        whitelist: true, // elimina propiedades que no están en el DTO
        forbidNonWhitelisted: true, // ...y responde 400 si se envían
        transform: true, // convierte el JSON en instancias del DTO
        stopAtFirstError: true,
      }),
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumidor: MiddlewareConsumer): void {
    // Se ejecutan en orden para todas las rutas, antes de guards y pipes.
    consumidor.apply(LoggingMiddleware, ValidacionPeticionMiddleware).forRoutes('{*ruta}');
  }
}
