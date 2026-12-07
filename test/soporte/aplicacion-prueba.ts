import './entorno';
import { INestApplication, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module';
import { configurarAplicacion } from '../../src/app.setup';
import {
  ClaimsToken,
  VERIFICADOR_TOKEN,
  VerificadorToken,
} from '../../src/auth/verificador/verificador-token.interface';
import { REDIS_CLIENTE } from '../../src/database/redis/redis.provider';
import { SQL_POOL } from '../../src/database/sqlserver/sqlserver.provider';
import { RESERVA_REPOSITORIO } from '../../src/reservas/repositorios/reserva.repositorio';
import { SALA_REPOSITORIO } from '../../src/salas/repositorios/sala.repositorio';
import { SEDE_REPOSITORIO } from '../../src/sedes/repositorios/sede.repositorio';
import { USUARIO_REPOSITORIO } from '../../src/usuarios/repositorios/usuario.repositorio';
import { RedisFalso } from './redis-falso';
import {
  BaseDatosMemoria,
  ReservaRepositorioMemoria,
  SalaRepositorioMemoria,
  SedeRepositorioMemoria,
  UsuarioRepositorioMemoria,
} from './repositorios-memoria';

const enUnaHora = () => Math.floor(Date.now() / 1000) + 3600;

const claims = (sub: string, email: string, name: string, roles: string[]): ClaimsToken => ({
  sub,
  email,
  name,
  azp: 'coworking-api',
  jti: `jti-${sub}`,
  exp: enUnaHora(),
  realm_access: { roles },
});

/** Tokens de prueba: el verificador falso los traduce a claims de Keycloak. */
export const TOKENS = {
  admin: 'token-admin',
  ana: 'token-ana',
  luis: 'token-luis',
  nuevo: 'token-nuevo',
  jorgeInactivo: 'token-jorge',
};

class VerificadorFalso implements VerificadorToken {
  private readonly tokens: Record<string, () => ClaimsToken> = {
    [TOKENS.admin]: () => claims('kc-admin', 'admin@mythos.test', 'Administrador', ['admin', 'usuario']),
    [TOKENS.ana]: () => claims('kc-ana', 'ana.torres@mythos.test', 'Ana Torres', ['usuario']),
    [TOKENS.luis]: () => claims('kc-luis', 'luis.ramirez@mythos.test', 'Luis Ramírez', ['usuario']),
    [TOKENS.nuevo]: () => claims('kc-nuevo', 'nuevo@mythos.test', 'Persona Nueva', ['usuario']),
    [TOKENS.jorgeInactivo]: () => claims('kc-jorge', 'jorge.salazar@mythos.test', 'Jorge', ['usuario']),
  };

  async verificar(token: string): Promise<ClaimsToken> {
    const crear = this.tokens[token];
    if (!crear) throw new UnauthorizedException('El token de acceso no es válido.');
    return crear();
  }
}

export interface ContextoPrueba {
  app: INestApplication;
  bd: BaseDatosMemoria;
  redis: RedisFalso;
  sedes: SedeRepositorioMemoria;
}

/**
 * Levanta la API completa (módulos, middleware, guards, pipes y filtro
 * reales) reemplazando solo las conexiones externas y los repositorios.
 */
export async function crearAplicacionPrueba(): Promise<ContextoPrueba> {
  const bd = new BaseDatosMemoria();
  const redis = new RedisFalso();
  const sedes = new SedeRepositorioMemoria(bd);
  const pool = {
    request: () => ({ query: async () => ({ recordset: [{ ok: 1 }] }) }),
    close: async () => undefined,
  };

  const modulo = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(SQL_POOL).useValue(pool)
    .overrideProvider(REDIS_CLIENTE).useValue(redis)
    .overrideProvider(VERIFICADOR_TOKEN).useValue(new VerificadorFalso())
    .overrideProvider(SEDE_REPOSITORIO).useValue(sedes)
    .overrideProvider(SALA_REPOSITORIO).useValue(new SalaRepositorioMemoria(bd))
    .overrideProvider(USUARIO_REPOSITORIO).useValue(new UsuarioRepositorioMemoria(bd))
    .overrideProvider(RESERVA_REPOSITORIO).useValue(new ReservaRepositorioMemoria(bd))
    .compile();

  const app = configurarAplicacion(modulo.createNestApplication({ logger: false }));
  await app.init();
  return { app, bd, redis, sedes };
}
