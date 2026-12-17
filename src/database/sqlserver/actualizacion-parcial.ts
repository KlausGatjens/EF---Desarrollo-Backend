import type { ISqlType, Request } from 'mssql';

export interface CampoActualizable {
  /** Nombre de la columna (fijo en el código, nunca viene del cliente). */
  columna: string;
  tipo: (() => ISqlType) | ISqlType;
  /** undefined = el cliente no envió el campo y no se modifica. */
  valor: unknown;
}

/**
 * Arma el SET de un UPDATE parcial (PATCH) solo con los campos enviados.
 * Cada valor viaja como parámetro (@columna), nunca concatenado en el SQL.
 * Devuelve null si no hay nada que actualizar.
 */
export function construirSet(peticion: Request, campos: CampoActualizable[]): string | null {
  const presentes = campos.filter((campo) => campo.valor !== undefined);
  if (presentes.length === 0) return null;
  for (const campo of presentes) peticion.input(campo.columna, campo.tipo, campo.valor);
  return presentes.map((campo) => `${campo.columna} = @${campo.columna}`).join(', ');
}
