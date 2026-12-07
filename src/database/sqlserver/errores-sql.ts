import { HttpStatus } from '@nestjs/common';

/**
 * Errores que lanza dbo.sp_RegistrarReserva con THROW y el código HTTP con
 * el que responde la API. Ver el repositorio EF---Desarrollo-Backend---SQL.
 */
export const ERRORES_PROCEDIMIENTO: Readonly<Record<number, HttpStatus>> = {
  50001: HttpStatus.BAD_REQUEST, // fechaFin <= fechaInicio
  50002: HttpStatus.BAD_REQUEST, // fecha pasada
  50003: HttpStatus.BAD_REQUEST, // duración fuera de rango
  50004: HttpStatus.BAD_REQUEST, // asistentes inválidos
  50005: HttpStatus.BAD_REQUEST, // supera la capacidad
  50010: HttpStatus.NOT_FOUND, // sala no existe
  50011: HttpStatus.CONFLICT, // sala o sede inactiva
  50012: HttpStatus.NOT_FOUND, // usuario no existe o inactivo
  50020: HttpStatus.CONFLICT, // sala ocupada
  50021: HttpStatus.CONFLICT, // usuario con otra reserva a la misma hora
};

/** Violación de UNIQUE / PRIMARY KEY. */
const VIOLACION_UNICA = [2601, 2627];
/** Violación de FOREIGN KEY o CHECK. */
export const VIOLACION_RESTRICCION = 547;

/** Códigos de error de red/conexión del driver mssql (tedious). */
const CODIGOS_CONEXION = ['ESOCKET', 'ETIMEOUT', 'ECONNCLOSED', 'ENOTOPEN', 'ELOGIN', 'EINSTLOOKUP'];

interface ErrorSql {
  name?: string;
  code?: string;
  number?: number;
  originalError?: { info?: { number?: number } };
}

/** Número de error de SQL Server, si la excepción viene del driver mssql. */
export function numeroErrorSql(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const e = error as ErrorSql;
  return e.number ?? e.originalError?.info?.number;
}

export const esViolacionUnica = (error: unknown): boolean =>
  VIOLACION_UNICA.includes(numeroErrorSql(error) ?? -1);

export function esErrorConexionSql(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const e = error as ErrorSql;
  return e.name === 'ConnectionError' || CODIGOS_CONEXION.includes(e.code ?? '');
}
