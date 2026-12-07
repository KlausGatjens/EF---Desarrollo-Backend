/**
 * Configuración tipada de la aplicación.
 * Lee las variables de entorno (ya validadas por `esquemaVariablesEntorno`)
 * y las agrupa por responsabilidad. Se inyecta con ConfigService.
 */
export interface Configuracion {
  entorno: string;
  puerto: number;
  sqlServer: {
    servidor: string;
    puerto: number;
    baseDatos: string;
    usuario: string;
    clave: string;
    cifrar: boolean;
    confiarCertificado: boolean;
  };
  redis: {
    host: string;
    puerto: number;
    usuario?: string;
    clave?: string;
    baseDatos: number;
    tls: boolean;
  };
  keycloak: {
    url: string;
    realm: string;
    clientId: string;
    audiencia?: string;
  };
  cache: {
    ttlCatalogo: number;
    ttlDisponibilidad: number;
    ttlSesion: number;
  };
}

const texto = (valor: string | undefined): string | undefined =>
  valor && valor.trim() !== '' ? valor.trim() : undefined;

const entero = (valor: string | undefined, porDefecto: number): number => {
  const numero = Number.parseInt(valor ?? '', 10);
  return Number.isNaN(numero) ? porDefecto : numero;
};

const booleano = (valor: string | undefined, porDefecto: boolean): boolean =>
  valor === undefined || valor === '' ? porDefecto : valor.toLowerCase() === 'true';

export const configuracion = (): Configuracion => ({
  entorno: process.env.NODE_ENV ?? 'development',
  puerto: entero(process.env.PORT, 3000),
  sqlServer: {
    servidor: process.env.SQL_SERVER ?? 'localhost',
    puerto: entero(process.env.SQL_PORT, 1433),
    baseDatos: process.env.SQL_DATABASE ?? 'CoworkingDB',
    usuario: process.env.SQL_USER ?? '',
    clave: process.env.SQL_PASSWORD ?? '',
    cifrar: booleano(process.env.SQL_ENCRYPT, false),
    confiarCertificado: booleano(process.env.SQL_TRUST_CERTIFICATE, true),
  },
  redis: {
    host: process.env.REDIS_HOST ?? 'localhost',
    puerto: entero(process.env.REDIS_PORT, 6379),
    usuario: texto(process.env.REDIS_USERNAME),
    clave: texto(process.env.REDIS_PASSWORD),
    baseDatos: entero(process.env.REDIS_DB, 0),
    tls: booleano(process.env.REDIS_TLS, false),
  },
  keycloak: {
    url: (process.env.KEYCLOAK_URL ?? 'http://localhost:8080').replace(/\/+$/, ''),
    realm: process.env.KEYCLOAK_REALM ?? 'coworking',
    clientId: process.env.KEYCLOAK_CLIENT_ID ?? 'coworking-api',
    audiencia: texto(process.env.KEYCLOAK_AUDIENCE),
  },
  cache: {
    ttlCatalogo: entero(process.env.CACHE_TTL_CATALOGO, 600),
    ttlDisponibilidad: entero(process.env.CACHE_TTL_DISPONIBILIDAD, 120),
    ttlSesion: entero(process.env.SESION_TTL, 900),
  },
});
