import { BloqueHorario } from '../../common/utilidades/fechas';

/** Sala de reuniones. Tabla dbo.Salas (con el nombre de su sede). */
export interface Sala {
  codigo: string;
  codigoSede: string;
  nombreSede: string;
  nombre: string;
  capacidad: number;
  precioHora: number;
  /** Estado propio de la sala. */
  activo: boolean;
  /** true si la sala y su sede están activas: se puede reservar. */
  disponible: boolean;
  fechaCreacion: Date;
}

export type NuevaSala = Pick<Sala, 'codigoSede' | 'nombre' | 'capacidad' | 'precioHora'>;

export type CambiosSala = Partial<Pick<Sala, 'nombre' | 'capacidad' | 'precioHora' | 'activo'>>;

export interface FiltroSalas {
  codigoSede?: string;
  capacidadMinima?: number;
  incluirInactivas?: boolean;
}

/** Respuesta de GET /salas/:codigo/disponibilidad. */
export interface DisponibilidadSala {
  codigoSala: string;
  nombreSala: string;
  fecha: string;
  zonaHoraria: string;
  horarioAtencion: string;
  ocupados: BloqueHorario[];
  libres: BloqueHorario[];
  consultadoEn: string;
}
