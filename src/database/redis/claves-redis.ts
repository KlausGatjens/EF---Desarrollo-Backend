/**
 * Estructura de claves que la API guarda en Redis. Está documentada en el
 * repositorio EF---Desarrollo-Backend---Redis; si se cambia aquí, se debe
 * actualizar allá.
 *
 * | Clave                                          | Tipo   | TTL                      |
 * |------------------------------------------------|--------|--------------------------|
 * | coworking:cache:sedes                          | string | CACHE_TTL_CATALOGO       |
 * | coworking:cache:salas:lista:{filtro}           | string | CACHE_TTL_CATALOGO       |
 * | coworking:cache:salas:detalle:{codigoSala}     | string | CACHE_TTL_CATALOGO       |
 * | coworking:cache:disponibilidad:{sala}:{fecha}  | string | CACHE_TTL_DISPONIBILIDAD |
 * | coworking:sesion:{keycloakId}                  | string | SESION_TTL o exp. token  |
 * | coworking:token:revocado:{jti}                 | string | hasta la exp. del token  |
 * | coworking:metricas:{fecha}                     | hash   | 7 días                   |
 */
const PREFIJO = 'coworking';

export const ClavesRedis = {
  sedes: () => `${PREFIJO}:cache:sedes`,

  salasLista: (filtro: string) => `${PREFIJO}:cache:salas:lista:${filtro}`,
  salasListaPatron: () => `${PREFIJO}:cache:salas:lista:*`,
  salaDetalle: (codigoSala: string) => `${PREFIJO}:cache:salas:detalle:${codigoSala}`,
  salasDetallePatron: () => `${PREFIJO}:cache:salas:detalle:*`,

  disponibilidad: (codigoSala: string, fecha: string) =>
    `${PREFIJO}:cache:disponibilidad:${codigoSala}:${fecha}`,
  disponibilidadPatron: (codigoSala = '*') => `${PREFIJO}:cache:disponibilidad:${codigoSala}:*`,

  sesion: (keycloakId: string) => `${PREFIJO}:sesion:${keycloakId}`,
  tokenRevocado: (jti: string) => `${PREFIJO}:token:revocado:${jti}`,

  metricas: (fecha: string) => `${PREFIJO}:metricas:${fecha}`,
} as const;

/** Las métricas diarias se conservan 7 días. */
export const TTL_METRICAS = 7 * 24 * 60 * 60;
