import Joi from 'joi';

/**
 * Valida las variables de entorno al iniciar. Si falta una obligatoria o
 * tiene un formato incorrecto, la aplicación no arranca y muestra el error.
 */
export const esquemaVariablesEntorno = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
  PORT: Joi.number().port().default(3000),

  SQL_SERVER: Joi.string().required(),
  SQL_PORT: Joi.number().port().default(1433),
  SQL_DATABASE: Joi.string().required(),
  SQL_USER: Joi.string().required(),
  SQL_PASSWORD: Joi.string().required(),
  SQL_ENCRYPT: Joi.boolean().default(false),
  SQL_TRUST_CERTIFICATE: Joi.boolean().default(true),

  REDIS_HOST: Joi.string().required(),
  REDIS_PORT: Joi.number().port().default(6379),
  REDIS_USERNAME: Joi.string().allow('').optional(),
  REDIS_PASSWORD: Joi.string().allow('').optional(),
  REDIS_DB: Joi.number().integer().min(0).default(0),
  REDIS_TLS: Joi.boolean().default(false),

  KEYCLOAK_URL: Joi.string().uri({ scheme: ['http', 'https'] }).required(),
  KEYCLOAK_REALM: Joi.string().required(),
  KEYCLOAK_CLIENT_ID: Joi.string().required(),
  KEYCLOAK_AUDIENCE: Joi.string().allow('').optional(),

  CACHE_TTL_CATALOGO: Joi.number().integer().min(1).default(600),
  CACHE_TTL_DISPONIBILIDAD: Joi.number().integer().min(1).default(120),
  SESION_TTL: Joi.number().integer().min(1).default(900),
});
