import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { hoyEnLima } from '../src/common/utilidades/fechas';
import { crearAplicacionPrueba, ContextoPrueba, TOKENS } from './soporte/aplicacion-prueba';
import { IDS } from './soporte/repositorios-memoria';

const API = '/api/v1';
const manana = hoyEnLima(new Date(Date.now() + 24 * 60 * 60 * 1000));
const enLima = (hora: string) => `${manana}T${hora}:00-05:00`;
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('API de reservas de coworking (e2e)', () => {
  let ctx: ContextoPrueba;
  let app: INestApplication;
  const http = () => request(app.getHttpServer());

  beforeEach(async () => {
    ctx = await crearAplicacionPrueba();
    app = ctx.app;
  });

  afterEach(async () => {
    await app.close();
  });

  describe('Salud y middleware', () => {
    it('GET /salud es público y reporta SQL Server y Redis', async () => {
      const res = await http().get(`${API}/salud`).expect(200);
      expect(res.body).toMatchObject({ estado: 'ok', servicios: { sqlServer: 'ok', redis: 'ok' } });
    });

    it('LoggingMiddleware agrega X-Request-Id y acumula métricas en Redis', async () => {
      const res = await http().get(`${API}/salud`).expect(200);
      expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);

      const metricas = await http().get(`${API}/salud/metricas`).set(bearer(TOKENS.admin)).expect(200);
      expect(metricas.body.totalPeticiones).toBeGreaterThanOrEqual(1);
      expect(metricas.body.porEstado['200']).toBeGreaterThanOrEqual(1);
    });

    it('una ruta inexistente responde 404 con el formato de error de la API', async () => {
      const res = await http().get(`${API}/no-existe`).set(bearer(TOKENS.ana)).expect(404);
      expect(res.body).toMatchObject({
        estado: 404,
        error: 'Not Found',
        mensaje: 'La ruta solicitada no existe.',
        ruta: `${API}/no-existe`,
      });
      expect(res.body.fecha).toBeDefined();
    });

    it('ValidacionPeticionMiddleware rechaza un cuerpo que no es JSON (415)', async () => {
      const res = await http()
        .post(`${API}/sedes`)
        .set(bearer(TOKENS.admin))
        .set('Content-Type', 'text/plain')
        .send('nombre=Sede')
        .expect(415);
      expect(res.body.mensaje).toContain('JSON');
    });

    it('ValidacionPeticionMiddleware rechaza un arreglo JSON como cuerpo (400)', async () => {
      await http().post(`${API}/sedes`).set(bearer(TOKENS.admin)).send([{ nombre: 'x' }]).expect(400);
    });

    it('un JSON mal formado responde 400 con el formato de error de la API', async () => {
      const res = await http()
        .post(`${API}/sedes`)
        .set(bearer(TOKENS.admin))
        .set('Content-Type', 'application/json')
        .send('{"nombre": "Sede",}')
        .expect(400);
      expect(res.body).toMatchObject({ estado: 400, error: 'Bad Request' });
    });
  });

  describe('Autenticación (Keycloak) y autorización', () => {
    it('sin token responde 401', async () => {
      const res = await http().get(`${API}/sedes`).expect(401);
      expect(res.body.mensaje).toContain('Bearer');
    });

    it('con un token inválido responde 401', async () => {
      await http().get(`${API}/sedes`).set(bearer('token-falso')).expect(401);
    });

    it('vincula al usuario de la carga inicial por correo en su primer inicio de sesión', async () => {
      const res = await http().get(`${API}/auth/perfil`).set(bearer(TOKENS.ana)).expect(200);
      expect(res.body).toMatchObject({ codigo: IDS.ana, correo: 'ana.torres@mythos.test', roles: ['usuario'] });
      expect(ctx.bd.usuarios.find((u) => u.codigo === IDS.ana)?.keycloakId).toBe('kc-ana');
      // La sesión queda en Redis.
      expect(await ctx.redis.exists('coworking:sesion:kc-ana')).toBe(1);
    });

    it('registra a un usuario que no existía en SQL Server', async () => {
      const res = await http().get(`${API}/auth/perfil`).set(bearer(TOKENS.nuevo)).expect(200);
      expect(res.body.correo).toBe('nuevo@mythos.test');
      expect(ctx.bd.usuarios.some((u) => u.keycloakId === 'kc-nuevo')).toBe(true);
    });

    it('un usuario desactivado recibe 403', async () => {
      await http().get(`${API}/sedes`).set(bearer(TOKENS.jorgeInactivo)).expect(403);
    });

    it('un usuario sin rol admin no puede crear sedes (403)', async () => {
      await http()
        .post(`${API}/sedes`)
        .set(bearer(TOKENS.ana))
        .send({ nombre: 'Sede Surco', direccion: 'Av. Primavera 100', distrito: 'Surco' })
        .expect(403);
    });

    it('cerrar sesión revoca el token en Redis', async () => {
      await http().post(`${API}/auth/cerrar-sesion`).set(bearer(TOKENS.ana)).expect(204);
      expect(await ctx.redis.exists('coworking:token:revocado:jti-kc-ana')).toBe(1);
      const res = await http().get(`${API}/sedes`).set(bearer(TOKENS.ana)).expect(401);
      expect(res.body.mensaje).toContain('sesión fue cerrada');
    });

    it('al desactivar un usuario, su sesión en Redis se invalida', async () => {
      await http().get(`${API}/sedes`).set(bearer(TOKENS.luis)).expect(200);
      await http()
        .patch(`${API}/usuarios/${IDS.luis}/estado`)
        .set(bearer(TOKENS.admin))
        .send({ activo: false })
        .expect(200);
      await http().get(`${API}/sedes`).set(bearer(TOKENS.luis)).expect(403);
    });

    it('un admin no puede desactivarse a sí mismo', async () => {
      await http()
        .patch(`${API}/usuarios/${IDS.admin}/estado`)
        .set(bearer(TOKENS.admin))
        .send({ activo: false })
        .expect(409);
    });
  });

  describe('Sedes', () => {
    it('la segunda consulta se responde desde la caché de Redis', async () => {
      await http().get(`${API}/sedes`).set(bearer(TOKENS.ana)).expect(200);
      const res = await http().get(`${API}/sedes`).set(bearer(TOKENS.ana)).expect(200);
      expect(res.body).toHaveLength(2);
      expect(ctx.sedes.consultas).toBe(1);
      expect(await ctx.redis.exists('coworking:cache:sedes')).toBe(1);
    });

    it('un admin crea una sede (201) y se invalida la caché', async () => {
      await http().get(`${API}/sedes`).set(bearer(TOKENS.admin)).expect(200);
      const res = await http()
        .post(`${API}/sedes`)
        .set(bearer(TOKENS.admin))
        .send({ nombre: '  Sede Surco  ', direccion: 'Av. Primavera 100', distrito: 'Surco' })
        .expect(201);
      expect(res.body).toMatchObject({ nombre: 'Sede Surco', activo: true });
      expect(await ctx.redis.exists('coworking:cache:sedes')).toBe(0);
    });

    it('DTO inválido: responde 400 con el detalle de cada campo', async () => {
      const res = await http()
        .post(`${API}/sedes`)
        .set(bearer(TOKENS.admin))
        .send({ nombre: 'S', direccion: 'Av', distrito: '' })
        .expect(400);
      expect(res.body.mensaje).toBe('Los datos enviados no son válidos.');
      expect(res.body.detalles).toEqual(
        expect.arrayContaining([expect.stringContaining('nombre'), expect.stringContaining('direccion')]),
      );
    });

    it('rechaza propiedades que no existen en el DTO (400)', async () => {
      const res = await http()
        .post(`${API}/sedes`)
        .set(bearer(TOKENS.admin))
        .send({ nombre: 'Sede Surco', direccion: 'Av. Primavera 100', distrito: 'Surco', activo: false })
        .expect(400);
      expect(res.body.detalles.join(' ')).toContain('activo');
    });

    it('un nombre duplicado (violación UNIQUE en SQL Server) responde 409', async () => {
      await http()
        .post(`${API}/sedes`)
        .set(bearer(TOKENS.admin))
        .send({ nombre: 'Sede Miraflores', direccion: 'Otra dirección', distrito: 'Miraflores' })
        .expect(409);
    });

    it('un código que no es UUID responde 400', async () => {
      const res = await http().get(`${API}/sedes/123`).set(bearer(TOKENS.ana)).expect(400);
      expect(res.body.mensaje).toBe('El código de la ruta debe ser un UUID válido.');
    });
  });

  describe('Salas', () => {
    it('lista solo salas disponibles por defecto y filtra por capacidad', async () => {
      const todas = await http().get(`${API}/salas`).set(bearer(TOKENS.ana)).expect(200);
      expect(todas.body.map((s: { nombre: string }) => s.nombre)).not.toContain('Sala Olivar');

      const grandes = await http().get(`${API}/salas?capacidadMinima=10`).set(bearer(TOKENS.ana)).expect(200);
      expect(grandes.body).toHaveLength(1);
      expect(grandes.body[0].nombre).toBe('Sala Pacífico');
    });

    it('valida los filtros del query string', async () => {
      await http().get(`${API}/salas?capacidadMinima=cero`).set(bearer(TOKENS.ana)).expect(400);
      await http().get(`${API}/salas?incluirInactivas=quizas`).set(bearer(TOKENS.ana)).expect(400);
    });

    it('un admin crea una sala; si la sede no existe responde 404', async () => {
      await http()
        .post(`${API}/salas`)
        .set(bearer(TOKENS.admin))
        .send({ codigoSede: IDS.sedeSanIsidro, nombre: 'Sala Lima', capacidad: 6, precioHora: 40.5 })
        .expect(201);
      await http()
        .post(`${API}/salas`)
        .set(bearer(TOKENS.admin))
        .send({ codigoSede: '10000000-0000-4000-8000-000000000999', nombre: 'Sala X', capacidad: 6, precioHora: 40 })
        .expect(404);
    });

    it('DELETE desactiva la sala (baja lógica, 204)', async () => {
      await http().delete(`${API}/salas/${IDS.cabinaFocus}`).set(bearer(TOKENS.admin)).expect(204);
      const res = await http().get(`${API}/salas/${IDS.cabinaFocus}`).set(bearer(TOKENS.ana)).expect(200);
      expect(res.body).toMatchObject({ activo: false, disponible: false });
    });

    it('la disponibilidad muestra bloques ocupados y libres y se invalida al reservar', async () => {
      const antes = await http()
        .get(`${API}/salas/${IDS.salaPacifico}/disponibilidad?fecha=${manana}`)
        .set(bearer(TOKENS.ana))
        .expect(200);
      expect(antes.body.ocupados).toHaveLength(0);
      expect(antes.body.libres).toEqual([expect.objectContaining({ horario: '08:00 - 22:00' })]);

      await http()
        .post(`${API}/reservas`)
        .set(bearer(TOKENS.ana))
        .send({ codigoSala: IDS.salaPacifico, fechaInicio: enLima('09:00'), fechaFin: enLima('11:00'), cantidadAsistentes: 6 })
        .expect(201);

      const despues = await http()
        .get(`${API}/salas/${IDS.salaPacifico}/disponibilidad?fecha=${manana}`)
        .set(bearer(TOKENS.ana))
        .expect(200);
      expect(despues.body.ocupados.map((b: { horario: string }) => b.horario)).toEqual(['09:00 - 11:00']);
      expect(despues.body.libres.map((b: { horario: string }) => b.horario)).toEqual([
        '08:00 - 09:00',
        '11:00 - 22:00',
      ]);
    });
  });

  describe('Reservas', () => {
    const reservaValida = () => ({
      codigoSala: IDS.salaPacifico,
      fechaInicio: enLima('14:00'),
      fechaFin: enLima('15:30'),
      cantidadAsistentes: 4,
      motivo: 'Reunión de equipo',
    });

    it('registra una reserva (201) para el usuario autenticado', async () => {
      const res = await http().post(`${API}/reservas`).set(bearer(TOKENS.ana)).send(reservaValida()).expect(201);
      expect(res.body).toMatchObject({
        codigoUsuario: IDS.ana,
        nombreSala: 'Sala Pacífico',
        estado: 'CONFIRMADA',
        montoTotal: 90,
      });
    });

    it('el mismo horario responde 409 con el mensaje del procedimiento almacenado', async () => {
      await http().post(`${API}/reservas`).set(bearer(TOKENS.ana)).send(reservaValida()).expect(201);
      const res = await http().post(`${API}/reservas`).set(bearer(TOKENS.luis)).send(reservaValida()).expect(409);
      expect(res.body.mensaje).toBe('La sala ya está reservada en ese horario.');
    });

    it('traduce los demás errores del procedimiento: capacidad (400), sala inactiva (409), sala inexistente (404)', async () => {
      await http()
        .post(`${API}/reservas`)
        .set(bearer(TOKENS.ana))
        .send({ ...reservaValida(), codigoSala: IDS.cabinaFocus, cantidadAsistentes: 5 })
        .expect(400);
      await http()
        .post(`${API}/reservas`)
        .set(bearer(TOKENS.ana))
        .send({ ...reservaValida(), codigoSala: IDS.salaOlivar, cantidadAsistentes: 2 })
        .expect(409);
      await http()
        .post(`${API}/reservas`)
        .set(bearer(TOKENS.ana))
        .send({ ...reservaValida(), codigoSala: '20000000-0000-4000-8000-000000000999' })
        .expect(404);
    });

    it('exige fechas ISO 8601 con zona horaria', async () => {
      const res = await http()
        .post(`${API}/reservas`)
        .set(bearer(TOKENS.ana))
        .send({ ...reservaValida(), fechaInicio: `${manana} 14:00` })
        .expect(400);
      expect(res.body.detalles[0]).toContain('fechaInicio');
    });

    it('un usuario no puede reservar a nombre de otro; un admin sí', async () => {
      await http()
        .post(`${API}/reservas`)
        .set(bearer(TOKENS.ana))
        .send({ ...reservaValida(), codigoUsuario: IDS.luis })
        .expect(403);
      const res = await http()
        .post(`${API}/reservas`)
        .set(bearer(TOKENS.admin))
        .send({ ...reservaValida(), codigoUsuario: IDS.luis })
        .expect(201);
      expect(res.body.codigoUsuario).toBe(IDS.luis);
    });

    it('cada usuario ve solo sus reservas; las de otro responden 403 salvo para el admin', async () => {
      const creada = await http().post(`${API}/reservas`).set(bearer(TOKENS.ana)).send(reservaValida()).expect(201);
      const codigo = creada.body.codigo as string;

      const mias = await http().get(`${API}/reservas/mias`).set(bearer(TOKENS.luis)).expect(200);
      expect(mias.body).toHaveLength(0);
      await http().get(`${API}/reservas/${codigo}`).set(bearer(TOKENS.luis)).expect(403);
      await http().get(`${API}/reservas/${codigo}`).set(bearer(TOKENS.admin)).expect(200);
      await http().get(`${API}/reservas`).set(bearer(TOKENS.luis)).expect(403);

      const todas = await http().get(`${API}/reservas?estado=CONFIRMADA`).set(bearer(TOKENS.admin)).expect(200);
      expect(todas.body).toHaveLength(1);
    });

    it('cancela una reserva (200) y no permite cancelarla dos veces (409)', async () => {
      const creada = await http().post(`${API}/reservas`).set(bearer(TOKENS.ana)).send(reservaValida()).expect(201);
      const ruta = `${API}/reservas/${creada.body.codigo}/cancelar`;

      const cancelada = await http().patch(ruta).set(bearer(TOKENS.ana)).expect(200);
      expect(cancelada.body.estado).toBe('CANCELADA');
      expect(cancelada.body.fechaCancelacion).not.toBeNull();
      await http().patch(ruta).set(bearer(TOKENS.ana)).expect(409);

      // El horario queda libre otra vez.
      await http().post(`${API}/reservas`).set(bearer(TOKENS.luis)).send(reservaValida()).expect(201);
    });
  });
});
