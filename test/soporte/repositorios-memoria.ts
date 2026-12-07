import { randomUUID } from 'node:crypto';
import { FiltroReservas, Reserva, SolicitudReserva } from '../../src/reservas/entidades/reserva.entity';
import { ReservaRepositorio } from '../../src/reservas/repositorios/reserva.repositorio';
import { CambiosSala, FiltroSalas, NuevaSala, Sala } from '../../src/salas/entidades/sala.entity';
import { SalaRepositorio } from '../../src/salas/repositorios/sala.repositorio';
import { CambiosSede, NuevaSede, Sede } from '../../src/sedes/entidades/sede.entity';
import { SedeRepositorio } from '../../src/sedes/repositorios/sede.repositorio';
import { NuevoUsuario, Usuario } from '../../src/usuarios/entidades/usuario.entity';
import { UsuarioRepositorio } from '../../src/usuarios/repositorios/usuario.repositorio';

/** Error con la misma forma que RequestError de mssql (THROW del procedimiento). */
export class ErrorSqlFalso extends Error {
  override readonly name = 'RequestError';
  constructor(
    readonly number: number,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

export const IDS = {
  sedeMiraflores: '10000000-0000-4000-8000-000000000001',
  sedeSanIsidro: '10000000-0000-4000-8000-000000000002',
  salaPacifico: '20000000-0000-4000-8000-000000000001',
  cabinaFocus: '20000000-0000-4000-8000-000000000003',
  salaOlivar: '20000000-0000-4000-8000-000000000006',
  admin: '30000000-0000-4000-8000-000000000001',
  ana: '30000000-0000-4000-8000-000000000002',
  luis: '30000000-0000-4000-8000-000000000003',
  jorgeInactivo: '30000000-0000-4000-8000-000000000005',
};

/** Base de datos en memoria con un subconjunto de la carga inicial (DML/04). */
export class BaseDatosMemoria {
  sedes: Sede[] = [];
  salas: (Omit<Sala, 'nombreSede' | 'disponible'>)[] = [];
  usuarios: Usuario[] = [];
  reservas: Omit<Reserva, 'nombreSala' | 'nombresUsuario'>[] = [];

  constructor() {
    const ahora = new Date();
    this.sedes = [
      { codigo: IDS.sedeMiraflores, nombre: 'Sede Miraflores', direccion: 'Av. José Larco 1232', distrito: 'Miraflores', activo: true, fechaCreacion: ahora },
      { codigo: IDS.sedeSanIsidro, nombre: 'Sede San Isidro', direccion: 'Calle Las Begonias 441', distrito: 'San Isidro', activo: true, fechaCreacion: ahora },
    ];
    this.salas = [
      { codigo: IDS.salaPacifico, codigoSede: IDS.sedeMiraflores, nombre: 'Sala Pacífico', capacidad: 12, precioHora: 60, activo: true, fechaCreacion: ahora },
      { codigo: IDS.cabinaFocus, codigoSede: IDS.sedeMiraflores, nombre: 'Cabina Focus', capacidad: 2, precioHora: 15, activo: true, fechaCreacion: ahora },
      { codigo: IDS.salaOlivar, codigoSede: IDS.sedeSanIsidro, nombre: 'Sala Olivar', capacidad: 4, precioHora: 25, activo: false, fechaCreacion: ahora },
    ];
    this.usuarios = [
      { codigo: IDS.admin, keycloakId: null, nombres: 'Administrador Coworking', correo: 'admin@mythos.test', activo: true, fechaRegistro: ahora },
      { codigo: IDS.ana, keycloakId: null, nombres: 'Ana Torres', correo: 'ana.torres@mythos.test', activo: true, fechaRegistro: ahora },
      { codigo: IDS.luis, keycloakId: null, nombres: 'Luis Ramírez', correo: 'luis.ramirez@mythos.test', activo: true, fechaRegistro: ahora },
      { codigo: IDS.jorgeInactivo, keycloakId: null, nombres: 'Jorge Salazar', correo: 'jorge.salazar@mythos.test', activo: false, fechaRegistro: ahora },
    ];
  }
}

export class SedeRepositorioMemoria implements SedeRepositorio {
  consultas = 0;
  constructor(private readonly bd: BaseDatosMemoria) {}

  async listar() {
    this.consultas++;
    return structuredClone(this.bd.sedes);
  }
  async buscarPorCodigo(codigo: string) {
    return structuredClone(this.bd.sedes.find((s) => s.codigo === codigo.toLowerCase()) ?? null);
  }
  async crear(datos: NuevaSede) {
    if (this.bd.sedes.some((s) => s.nombre === datos.nombre)) throw new ErrorSqlFalso(2627, 'UNIQUE');
    const sede: Sede = { codigo: randomUUID(), ...datos, activo: true, fechaCreacion: new Date() };
    this.bd.sedes.push(sede);
    return structuredClone(sede);
  }
  async actualizar(codigo: string, cambios: CambiosSede) {
    const sede = this.bd.sedes.find((s) => s.codigo === codigo.toLowerCase());
    if (!sede) return null;
    Object.assign(sede, definidos(cambios));
    return structuredClone(sede);
  }
}

export class SalaRepositorioMemoria implements SalaRepositorio {
  constructor(private readonly bd: BaseDatosMemoria) {}

  private completar(sala: BaseDatosMemoria['salas'][number]): Sala {
    const sede = this.bd.sedes.find((s) => s.codigo === sala.codigoSede)!;
    return structuredClone({ ...sala, nombreSede: sede.nombre, disponible: sala.activo && sede.activo });
  }
  async listar(filtro: FiltroSalas) {
    return this.bd.salas
      .map((s) => this.completar(s))
      .filter((s) => !filtro.codigoSede || s.codigoSede === filtro.codigoSede.toLowerCase())
      .filter((s) => !filtro.capacidadMinima || s.capacidad >= filtro.capacidadMinima)
      .filter((s) => filtro.incluirInactivas || s.disponible);
  }
  async buscarPorCodigo(codigo: string) {
    const sala = this.bd.salas.find((s) => s.codigo === codigo.toLowerCase());
    return sala ? this.completar(sala) : null;
  }
  async crear(datos: NuevaSala) {
    const sala = { codigo: randomUUID(), ...datos, codigoSede: datos.codigoSede.toLowerCase(), activo: true, fechaCreacion: new Date() };
    this.bd.salas.push(sala);
    return this.completar(sala);
  }
  async actualizar(codigo: string, cambios: CambiosSala) {
    const sala = this.bd.salas.find((s) => s.codigo === codigo.toLowerCase());
    if (!sala) return null;
    Object.assign(sala, definidos(cambios));
    return this.completar(sala);
  }
}

export class UsuarioRepositorioMemoria implements UsuarioRepositorio {
  constructor(private readonly bd: BaseDatosMemoria) {}

  private buscar(condicion: (u: Usuario) => boolean) {
    return structuredClone(this.bd.usuarios.find(condicion) ?? null);
  }
  async listar() {
    return structuredClone(this.bd.usuarios);
  }
  async buscarPorCodigo(codigo: string) {
    return this.buscar((u) => u.codigo === codigo.toLowerCase());
  }
  async buscarPorKeycloakId(keycloakId: string) {
    return this.buscar((u) => u.keycloakId === keycloakId);
  }
  async buscarPorCorreo(correo: string) {
    return this.buscar((u) => u.correo === correo);
  }
  async crear(datos: NuevoUsuario) {
    if (this.bd.usuarios.some((u) => u.correo === datos.correo || u.keycloakId === datos.keycloakId)) {
      throw new ErrorSqlFalso(2627, 'UNIQUE');
    }
    const usuario: Usuario = { codigo: randomUUID(), ...datos, activo: true, fechaRegistro: new Date() };
    this.bd.usuarios.push(usuario);
    return structuredClone(usuario);
  }
  async vincularKeycloak(codigo: string, keycloakId: string) {
    const usuario = this.bd.usuarios.find((u) => u.codigo === codigo && u.keycloakId === null);
    if (!usuario) return null;
    usuario.keycloakId = keycloakId;
    return structuredClone(usuario);
  }
  async cambiarEstado(codigo: string, activo: boolean) {
    const usuario = this.bd.usuarios.find((u) => u.codigo === codigo.toLowerCase());
    if (!usuario) return null;
    usuario.activo = activo;
    return structuredClone(usuario);
  }
}

/**
 * Emula las reglas principales de dbo.sp_RegistrarReserva lanzando los
 * mismos números de error, para probar cómo la API los traduce a HTTP.
 */
export class ReservaRepositorioMemoria implements ReservaRepositorio {
  constructor(private readonly bd: BaseDatosMemoria) {}

  private completar(r: BaseDatosMemoria['reservas'][number]): Reserva {
    const sala = this.bd.salas.find((s) => s.codigo === r.codigoSala)!;
    const usuario = this.bd.usuarios.find((u) => u.codigo === r.codigoUsuario)!;
    return structuredClone({ ...r, nombreSala: sala.nombre, nombresUsuario: usuario.nombres });
  }

  async registrar(s: SolicitudReserva): Promise<Reserva> {
    if (s.fechaFin <= s.fechaInicio) throw new ErrorSqlFalso(50001, 'La fecha de fin debe ser posterior a la fecha de inicio.');
    if (s.fechaInicio < new Date()) throw new ErrorSqlFalso(50002, 'No se puede reservar en una fecha pasada.');
    const sala = this.bd.salas.find((x) => x.codigo === s.codigoSala.toLowerCase());
    if (!sala) throw new ErrorSqlFalso(50010, 'La sala no existe.');
    if (!sala.activo) throw new ErrorSqlFalso(50011, 'La sala no está disponible para reservas.');
    if (s.cantidadAsistentes > sala.capacidad) throw new ErrorSqlFalso(50005, 'La cantidad de asistentes supera la capacidad de la sala.');
    const cruza = (r: BaseDatosMemoria['reservas'][number]) =>
      r.estado === 'CONFIRMADA' && r.fechaInicio < s.fechaFin && r.fechaFin > s.fechaInicio;
    if (this.bd.reservas.some((r) => r.codigoSala === sala.codigo && cruza(r))) {
      throw new ErrorSqlFalso(50020, 'La sala ya está reservada en ese horario.');
    }
    const minutos = (s.fechaFin.getTime() - s.fechaInicio.getTime()) / 60000;
    const reserva = {
      codigo: randomUUID(),
      codigoSala: sala.codigo,
      codigoUsuario: s.codigoUsuario.toLowerCase(),
      fechaInicio: s.fechaInicio,
      fechaFin: s.fechaFin,
      cantidadAsistentes: s.cantidadAsistentes,
      motivo: s.motivo,
      montoTotal: Math.round(sala.precioHora * minutos / 60 * 100) / 100,
      estado: 'CONFIRMADA' as const,
      fechaRegistro: new Date(),
      fechaCancelacion: null,
    };
    this.bd.reservas.push(reserva);
    return this.completar(reserva);
  }

  async listar(f: FiltroReservas) {
    return this.bd.reservas
      .filter((r) => !f.codigoSala || r.codigoSala === f.codigoSala.toLowerCase())
      .filter((r) => !f.codigoUsuario || r.codigoUsuario === f.codigoUsuario.toLowerCase())
      .filter((r) => !f.estado || r.estado === f.estado)
      .filter((r) => !f.desde || r.fechaFin > f.desde)
      .filter((r) => !f.hasta || r.fechaInicio < f.hasta)
      .map((r) => this.completar(r));
  }

  async buscarPorCodigo(codigo: string) {
    const reserva = this.bd.reservas.find((r) => r.codigo === codigo.toLowerCase());
    return reserva ? this.completar(reserva) : null;
  }

  async cancelar(codigo: string) {
    const reserva = this.bd.reservas.find((r) => r.codigo === codigo && r.estado === 'CONFIRMADA');
    if (!reserva) return null;
    Object.assign(reserva, { estado: 'CANCELADA', fechaCancelacion: new Date() });
    return this.completar(reserva);
  }
}

const definidos = <T extends object>(objeto: T): Partial<T> =>
  Object.fromEntries(Object.entries(objeto).filter(([, valor]) => valor !== undefined)) as Partial<T>;
