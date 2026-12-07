import { Transform } from 'class-transformer';

/** Quita espacios al inicio y al final de un texto antes de validarlo. */
export const Recortar = () =>
  Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value));

/**
 * Convierte "true"/"false" de un query string a booleano. Cualquier otro
 * valor se deja igual para que @IsBoolean lo rechace.
 */
export const ABooleano = () =>
  Transform(({ value }: { value: unknown }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  });

/** Formato YYYY-MM-DD. */
export const PATRON_FECHA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Fecha y hora ISO 8601 con zona horaria explícita (Z o ±hh:mm). */
export const PATRON_FECHA_HORA_ISO =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;
