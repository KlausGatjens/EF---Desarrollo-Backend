/**
 * Utilidades de fechas. La base de datos guarda todo en UTC; el coworking
 * opera en Lima (UTC-5, sin horario de verano), así que los "días" y el
 * horario de atención se calculan con ese desfase.
 */
export const ZONA_HORARIA = 'America/Lima';
const DESFASE_LIMA = '-05:00';
const MS_POR_HORA = 60 * 60 * 1000;

/** Horario de atención del coworking (hora local de Lima). */
export const HORA_APERTURA = 8;
export const HORA_CIERRE = 22;

export interface Intervalo {
  inicio: Date;
  fin: Date;
}

/** Inicio y fin (UTC) de un día calendario de Lima con formato YYYY-MM-DD. */
export function rangoDiaLima(fecha: string): Intervalo {
  const inicio = new Date(`${fecha}T00:00:00${DESFASE_LIMA}`);
  return { inicio, fin: new Date(inicio.getTime() + 24 * MS_POR_HORA) };
}

/** Fecha de hoy en Lima con formato YYYY-MM-DD. */
export function hoyEnLima(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_HORARIA }).format(ahora);
}

/** Hora local de Lima con formato HH:mm. */
export function horaEnLima(fecha: Date): string {
  return new Intl.DateTimeFormat('es-PE', {
    timeZone: ZONA_HORARIA,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(fecha);
}

export interface BloqueHorario {
  inicio: string;
  fin: string;
  horario: string;
}

const aBloque = ({ inicio, fin }: Intervalo): BloqueHorario => ({
  inicio: inicio.toISOString(),
  fin: fin.toISOString(),
  horario: `${horaEnLima(inicio)} - ${horaEnLima(fin)}`,
});

/**
 * Calcula los bloques ocupados y libres de un día dentro del horario de
 * atención. Las reservas que se superponen se fusionan en un solo bloque.
 */
export function calcularDisponibilidad(
  fecha: string,
  reservas: Intervalo[],
  apertura = HORA_APERTURA,
  cierre = HORA_CIERRE,
): { ocupados: BloqueHorario[]; libres: BloqueHorario[] } {
  const { inicio: inicioDia } = rangoDiaLima(fecha);
  const abre = new Date(inicioDia.getTime() + apertura * MS_POR_HORA);
  const cierra = new Date(inicioDia.getTime() + cierre * MS_POR_HORA);

  const ocupados: Intervalo[] = [];
  reservas
    .map((r) => ({
      inicio: new Date(Math.max(r.inicio.getTime(), abre.getTime())),
      fin: new Date(Math.min(r.fin.getTime(), cierra.getTime())),
    }))
    .filter((r) => r.fin > r.inicio)
    .sort((a, b) => a.inicio.getTime() - b.inicio.getTime())
    .forEach((r) => {
      const ultimo = ocupados[ocupados.length - 1];
      if (ultimo && r.inicio <= ultimo.fin) {
        if (r.fin > ultimo.fin) ultimo.fin = r.fin;
      } else {
        ocupados.push({ ...r });
      }
    });

  const libres: Intervalo[] = [];
  let cursor = abre;
  for (const bloque of ocupados) {
    if (bloque.inicio > cursor) libres.push({ inicio: cursor, fin: bloque.inicio });
    cursor = bloque.fin;
  }
  if (cursor < cierra) libres.push({ inicio: cursor, fin: cierra });

  return { ocupados: ocupados.map(aBloque), libres: libres.map(aBloque) };
}
