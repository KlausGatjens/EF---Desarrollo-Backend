import { Module } from '@nestjs/common';
import { UsuarioSqlServerRepositorio } from './repositorios/usuario-sqlserver.repositorio';
import { USUARIO_REPOSITORIO } from './repositorios/usuario.repositorio';
import { UsuarioFactory } from './usuario.factory';
import { UsuariosController } from './usuarios.controller';
import { UsuariosService } from './usuarios.service';

@Module({
  controllers: [UsuariosController],
  providers: [
    UsuariosService,
    UsuarioFactory,
    { provide: USUARIO_REPOSITORIO, useClass: UsuarioSqlServerRepositorio },
  ],
  exports: [UsuariosService],
})
export class UsuariosModule {}
