import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { UsuarioAutenticado } from '../interfaces/usuario-autenticado.interface';

/** Inyecta en el controlador el usuario autenticado por AutenticacionGuard. */
export const UsuarioActual = createParamDecorator(
  (_dato: unknown, contexto: ExecutionContext): UsuarioAutenticado => {
    const peticion = contexto.switchToHttp().getRequest<Request>();
    return peticion.usuario as UsuarioAutenticado;
  },
);
