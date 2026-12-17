import { calcularDisponibilidad, hoyEnLima, rangoDiaLima } from './fechas';

describe('utilidades de fechas (zona horaria de Lima)', () => {
  it('un día de Lima empieza a las 05:00 UTC', () => {
    const { inicio, fin } = rangoDiaLima('2027-01-15');
    expect(inicio.toISOString()).toBe('2027-01-15T05:00:00.000Z');
    expect(fin.toISOString()).toBe('2027-01-16T05:00:00.000Z');
  });

  it('hoyEnLima usa la fecha local, no la de UTC', () => {
    // 02:00 UTC del 16 = 21:00 del 15 en Lima
    expect(hoyEnLima(new Date('2027-01-16T02:00:00Z'))).toBe('2027-01-15');
  });

  it('sin reservas, todo el horario de atención está libre', () => {
    const { ocupados, libres } = calcularDisponibilidad('2027-01-15', []);
    expect(ocupados).toEqual([]);
    expect(libres).toEqual([
      { inicio: '2027-01-15T13:00:00.000Z', fin: '2027-01-16T03:00:00.000Z', horario: '08:00 - 22:00' },
    ]);
  });

  it('fusiona reservas superpuestas o contiguas y recorta al horario de atención', () => {
    const r = (inicio: string, fin: string) => ({
      inicio: new Date(`2027-01-15T${inicio}:00-05:00`),
      fin: new Date(`2027-01-15T${fin}:00-05:00`),
    });
    const { ocupados, libres } = calcularDisponibilidad('2027-01-15', [
      r('10:00', '11:00'),
      r('07:00', '09:00'), // empieza antes de abrir
      r('10:30', '12:00'), // se superpone
      r('12:00', '13:00'), // contigua
      r('21:00', '23:00'), // termina después de cerrar
    ]);
    expect(ocupados.map((b) => b.horario)).toEqual(['08:00 - 09:00', '10:00 - 13:00', '21:00 - 22:00']);
    expect(libres.map((b) => b.horario)).toEqual(['09:00 - 10:00', '13:00 - 21:00']);
  });
});
