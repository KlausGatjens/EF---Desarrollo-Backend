/**
 * Variables de entorno para las pruebas (se cargan antes de importar AppModule,
 * porque ConfigModule las valida al iniciar). No se conecta a servicios reales:
 * SQL Server, Redis y Keycloak se reemplazan por dobles de prueba.
 */
Object.assign(process.env, {
  NODE_ENV: 'test',
  PORT: '3999',
  SQL_SERVER: 'localhost',
  SQL_DATABASE: 'CoworkingDB',
  SQL_USER: 'prueba',
  SQL_PASSWORD: 'prueba',
  REDIS_HOST: 'localhost',
  KEYCLOAK_URL: 'http://localhost:8080',
  KEYCLOAK_REALM: 'coworking',
  KEYCLOAK_CLIENT_ID: 'coworking-api',
});
