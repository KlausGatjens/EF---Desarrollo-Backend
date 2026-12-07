/**
 * Doble de prueba de ioredis en memoria. Implementa solo los comandos que
 * usa la API (GET, SET EX, DEL, EXISTS, SCAN, PING, HINCRBY, EXPIRE,
 * HGETALL, MULTI/EXEC y QUIT).
 */
export class RedisFalso {
  readonly datos = new Map<string, string>();
  readonly hashes = new Map<string, Map<string, number>>();

  async get(clave: string): Promise<string | null> {
    return this.datos.get(clave) ?? null;
  }

  async set(clave: string, valor: string, ..._opciones: unknown[]): Promise<'OK'> {
    this.datos.set(clave, valor);
    return 'OK';
  }

  async del(...claves: string[]): Promise<number> {
    let eliminadas = 0;
    for (const clave of claves) {
      if (this.datos.delete(clave) || this.hashes.delete(clave)) eliminadas++;
    }
    return eliminadas;
  }

  async exists(clave: string): Promise<number> {
    return this.datos.has(clave) || this.hashes.has(clave) ? 1 : 0;
  }

  async scan(_cursor: string, _match: 'MATCH', patron: string): Promise<[string, string[]]> {
    const regex = new RegExp(`^${patron.split('*').map(escapar).join('.*')}$`);
    return ['0', [...this.datos.keys()].filter((clave) => regex.test(clave))];
  }

  async ping(): Promise<'PONG'> {
    return 'PONG';
  }

  async hincrby(clave: string, campo: string, incremento: number): Promise<number> {
    const hash = this.hashes.get(clave) ?? new Map<string, number>();
    const valor = (hash.get(campo) ?? 0) + incremento;
    hash.set(campo, valor);
    this.hashes.set(clave, hash);
    return valor;
  }

  async expire(): Promise<number> {
    return 1;
  }

  async hgetall(clave: string): Promise<Record<string, string>> {
    const hash = this.hashes.get(clave) ?? new Map<string, number>();
    return Object.fromEntries([...hash].map(([campo, valor]) => [campo, String(valor)]));
  }

  multi() {
    const operaciones: (() => Promise<unknown>)[] = [];
    const cadena = {
      hincrby: (c: string, campo: string, n: number) => {
        operaciones.push(() => this.hincrby(c, campo, n));
        return cadena;
      },
      expire: () => cadena,
      exec: async () => {
        for (const operacion of operaciones) await operacion();
        return [];
      },
    };
    return cadena;
  }

  async quit(): Promise<'OK'> {
    return 'OK';
  }
}

const escapar = (texto: string) => texto.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
