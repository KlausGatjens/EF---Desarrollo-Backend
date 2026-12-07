import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configurarAplicacion, PREFIJO_API } from './app.setup';

async function iniciar(): Promise<void> {
  const logger = new Logger('Inicio');
  // abortOnError: false -> los errores de inicio llegan al catch de abajo.
  const app = configurarAplicacion(await NestFactory.create(AppModule, { abortOnError: false }));

  // El enunciado exige que el puerto venga de la variable de entorno PORT.
  const puerto = app.get(ConfigService).getOrThrow<number>('puerto');
  await app.listen(puerto);
  logger.log(`API disponible en http://localhost:${puerto}/${PREFIJO_API}`);
}

iniciar().catch((error: unknown) => {
  new Logger('Inicio').error(
    `No se pudo iniciar la API: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
});
