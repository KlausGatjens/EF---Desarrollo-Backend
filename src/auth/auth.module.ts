import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { AuthController } from './auth.controller';
import { AutenticacionGuard } from './guards/autenticacion.guard';
import { RolesGuard } from './guards/roles.guard';
import { SesionService } from './sesion.service';
import { KeycloakVerificadorToken } from './verificador/keycloak-verificador-token.service';
import { VERIFICADOR_TOKEN } from './verificador/verificador-token.interface';

@Module({
  imports: [UsuariosModule],
  controllers: [AuthController],
  providers: [
    SesionService,
    { provide: VERIFICADOR_TOKEN, useClass: KeycloakVerificadorToken },
    // Guards globales, en este orden: primero autenticación, luego roles.
    { provide: APP_GUARD, useClass: AutenticacionGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AuthModule {}
