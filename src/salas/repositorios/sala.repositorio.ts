import { CambiosSala, FiltroSalas, NuevaSala, Sala } from '../entidades/sala.entity';

export const SALA_REPOSITORIO = Symbol('SALA_REPOSITORIO');

/** Repository Pattern: contrato de acceso a datos de salas. */
export interface SalaRepositorio {
  listar(filtro: FiltroSalas): Promise<Sala[]>;
  buscarPorCodigo(codigo: string): Promise<Sala | null>;
  crear(datos: NuevaSala): Promise<Sala>;
  actualizar(codigo: string, cambios: CambiosSala): Promise<Sala | null>;
}
