import { BadRequestException, ParseUUIDPipe } from '@nestjs/common';

/** Valida que el parámetro :codigo de la ruta sea un UUID (mensaje en español). */
export const CodigoUuidPipe = new ParseUUIDPipe({
  exceptionFactory: () => new BadRequestException('El código de la ruta debe ser un UUID válido.'),
});
