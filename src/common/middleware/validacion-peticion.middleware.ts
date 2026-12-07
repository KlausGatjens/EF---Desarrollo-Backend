import {
  BadRequestException,
  Injectable,
  NestMiddleware,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

const METODOS_CON_CUERPO = new Set(['POST', 'PUT', 'PATCH']);

/**
 * Middleware de validación de datos (primer filtro, antes de los DTOs).
 * - Las peticiones POST/PUT/PATCH que envían cuerpo deben ser JSON (415 si no).
 * - El cuerpo JSON debe ser un objeto, no un arreglo ni un valor suelto (400).
 * Después, el ValidationPipe valida cada campo contra su DTO con class-validator.
 */
@Injectable()
export class ValidacionPeticionMiddleware implements NestMiddleware {
  use(peticion: Request, _respuesta: Response, siguiente: NextFunction): void {
    if (!METODOS_CON_CUERPO.has(peticion.method) || !this.tieneCuerpo(peticion)) {
      return siguiente();
    }

    if (!peticion.is('application/json')) {
      throw new UnsupportedMediaTypeException(
        'El cuerpo de la petición debe enviarse como JSON (Content-Type: application/json).',
      );
    }

    const cuerpo: unknown = peticion.body;
    if (cuerpo === null || typeof cuerpo !== 'object' || Array.isArray(cuerpo)) {
      throw new BadRequestException('El cuerpo de la petición debe ser un objeto JSON.');
    }

    siguiente();
  }

  private tieneCuerpo(peticion: Request): boolean {
    const longitud = Number(peticion.header('content-length') ?? 0);
    return longitud > 0 || peticion.header('transfer-encoding') !== undefined;
  }
}
