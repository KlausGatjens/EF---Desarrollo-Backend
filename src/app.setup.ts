import { INestApplication } from '@nestjs/common';

export const PREFIJO_API = 'api/v1';

/**
 * Configuración común de la aplicación HTTP. La usan main.ts y las pruebas
 * e2e, para que ambas levanten la API de la misma forma.
 */
export function configurarAplicacion(app: INestApplication): INestApplication {
  app.setGlobalPrefix(PREFIJO_API);
  app.enableCors();
  app.enableShutdownHooks();
  return app;
}
