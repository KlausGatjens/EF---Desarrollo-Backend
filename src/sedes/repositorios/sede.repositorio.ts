import { CambiosSede, NuevaSede, Sede } from '../entidades/sede.entity';

/** Token de inyección del repositorio de sedes. */
export const SEDE_REPOSITORIO = Symbol('SEDE_REPOSITORIO');

/**
 * Repository Pattern: contrato de acceso a datos de sedes. El servicio
 * depende de esta interfaz, no de SQL Server; la implementación concreta
 * se elige en SedesModule (y en las pruebas se reemplaza por una en memoria).
 */
export interface SedeRepositorio {
  listar(): Promise<Sede[]>;
  buscarPorCodigo(codigo: string): Promise<Sede | null>;
  crear(datos: NuevaSede): Promise<Sede>;
  actualizar(codigo: string, cambios: CambiosSede): Promise<Sede | null>;
}
