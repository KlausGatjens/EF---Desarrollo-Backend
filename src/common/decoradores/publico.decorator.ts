import { SetMetadata } from '@nestjs/common';

export const ES_PUBLICO = 'esPublico';

/** Marca un endpoint que no requiere token (por ejemplo, el chequeo de salud). */
export const Publico = () => SetMetadata(ES_PUBLICO, true);
