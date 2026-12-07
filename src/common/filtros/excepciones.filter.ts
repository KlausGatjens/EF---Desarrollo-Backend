import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { STATUS_CODES } from 'node:http';
import {
  ERRORES_PROCEDIMIENTO,
  VIOLACION_RESTRICCION,
  esErrorConexionSql,
  esViolacionUnica,
  numeroErrorSql,
} from '../../database/sqlserver/errores-sql';

interface Resolucion {
  estado: number;
  mensaje: string;
  detalles?: string[];
}

/** Cuerpo de todas las respuestas de error de la API. */
export interface RespuestaError {
  estado: number;
  error: string;
  mensaje: string;
  detalles?: string[];
  ruta: string;
  fecha: string;
}

/**
 * Filtro global de excepciones: convierte cualquier error en una respuesta
 * JSON uniforme. Traduce los errores de SQL Server (THROW del procedimiento,
 * UNIQUE, FK) y de conexión a códigos HTTP. Los errores 500 no exponen
 * detalles internos al cliente; se registran en el log.
 */
@Catch()
export class FiltroExcepcionesGlobal implements ExceptionFilter {
  private readonly logger = new Logger('Excepciones');

  catch(excepcion: unknown, host: ArgumentsHost): void {
    const contexto = host.switchToHttp();
    const respuesta = contexto.getResponse<Response>();
    const peticion = contexto.getRequest<Request>();
    const { estado, mensaje, detalles } = this.resolver(excepcion);

    if (estado >= 500) {
      const pila = excepcion instanceof Error ? excepcion.stack : String(excepcion);
      this.logger.error(`[${peticion.idPeticion ?? '-'}] ${peticion.method} ${peticion.originalUrl}`, pila);
    }

    const cuerpo: RespuestaError = {
      estado,
      error: STATUS_CODES[estado] ?? 'Error',
      mensaje,
      ...(detalles ? { detalles } : {}),
      ruta: peticion.originalUrl,
      fecha: new Date().toISOString(),
    };
    respuesta.status(estado).json(cuerpo);
  }

  private resolver(excepcion: unknown): Resolucion {
    if (excepcion instanceof HttpException) return this.desdeHttp(excepcion);

    const numero = numeroErrorSql(excepcion);
    if (numero !== undefined && ERRORES_PROCEDIMIENTO[numero] !== undefined) {
      // Mensaje en español definido en el THROW del procedimiento almacenado.
      return { estado: ERRORES_PROCEDIMIENTO[numero], mensaje: (excepcion as Error).message };
    }
    if (esViolacionUnica(excepcion)) {
      return { estado: HttpStatus.CONFLICT, mensaje: 'Ya existe un registro con esos datos.' };
    }
    if (numero === VIOLACION_RESTRICCION) {
      return {
        estado: HttpStatus.CONFLICT,
        mensaje: 'La operación no cumple las restricciones de la base de datos.',
      };
    }
    if (esErrorConexionSql(excepcion) || this.esErrorRedis(excepcion)) {
      return {
        estado: HttpStatus.SERVICE_UNAVAILABLE,
        mensaje: 'Un servicio de datos no está disponible. Intenta nuevamente en unos momentos.',
      };
    }
    return { estado: HttpStatus.INTERNAL_SERVER_ERROR, mensaje: 'Error interno del servidor.' };
  }

  private desdeHttp(excepcion: HttpException): Resolucion {
    const estado = excepcion.getStatus();
    const cuerpo = excepcion.getResponse();
    if (typeof cuerpo === 'string') return { estado, mensaje: cuerpo };
    // Ruta sin controlador: Nest responde "Cannot GET /ruta".
    if (excepcion instanceof NotFoundException && /^Cannot [A-Z]+ /.test(excepcion.message)) {
      return { estado, mensaje: 'La ruta solicitada no existe.' };
    }

    const { message } = cuerpo as { message?: string | string[] };
    if (Array.isArray(message)) {
      // Errores de class-validator (ValidationPipe).
      return { estado, mensaje: 'Los datos enviados no son válidos.', detalles: message };
    }
    return { estado, mensaje: message ?? excepcion.message };
  }

  private esErrorRedis(excepcion: unknown): boolean {
    const nombre = (excepcion as { name?: string } | null)?.name;
    return nombre === 'MaxRetriesPerRequestError' || nombre === 'ReplyError';
  }
}
