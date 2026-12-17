/** Sede (local) del coworking. Tabla dbo.Sedes. */
export interface Sede {
  codigo: string;
  nombre: string;
  direccion: string;
  distrito: string;
  activo: boolean;
  fechaCreacion: Date;
}

/** Datos para registrar una sede. */
export type NuevaSede = Pick<Sede, 'nombre' | 'direccion' | 'distrito'>;

/** Campos que se pueden modificar de una sede. */
export type CambiosSede = Partial<Pick<Sede, 'nombre' | 'direccion' | 'distrito' | 'activo'>>;
