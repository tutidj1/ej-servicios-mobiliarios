import { describe, expect, it } from 'vitest';
import { aTextoFecha, conteoPorMes, fechaHoraArgentina, desdeTextoFecha, enRango, etiquetaPeriodo, inicioSemana, moverPeriodo, rangoPeriodo } from './periodos';

describe('períodos de cotizaciones', () => {
  it('la semana empieza el lunes (también cuando la fecha cae domingo)', () => {
    expect(aTextoFecha(inicioSemana(new Date(2026, 11, 30)))).toBe('2026-12-28'); // miércoles
    expect(aTextoFecha(inicioSemana(new Date(2026, 11, 27)))).toBe('2026-12-21'); // domingo
    expect(aTextoFecha(inicioSemana(new Date(2026, 11, 28)))).toBe('2026-12-28'); // lunes
  });

  it('el rango del mes incluye el último día y deja afuera el primero del mes siguiente', () => {
    const r = rangoPeriodo('mes', new Date(2026, 11, 15));
    expect(enRango(new Date(2026, 11, 1, 0, 0), r)).toBe(true);
    expect(enRango(new Date(2026, 11, 31, 23, 59), r)).toBe(true);
    expect(enRango(new Date(2027, 0, 1, 0, 0), r)).toBe(false);
    expect(enRango(new Date(2026, 10, 30, 23, 59), r)).toBe(false);
  });

  it('el rango del día cubre las 24 horas', () => {
    const r = rangoPeriodo('dia', new Date(2026, 11, 30, 15, 0));
    expect(enRango(new Date(2026, 11, 30, 0, 0), r)).toBe(true);
    expect(enRango(new Date(2026, 11, 30, 23, 59), r)).toBe(true);
    expect(enRango(new Date(2026, 11, 31, 0, 0), r)).toBe(false);
  });

  it('"todo" no filtra nada', () => {
    expect(rangoPeriodo('todo', new Date())).toBeNull();
    expect(enRango(new Date(2020, 0, 1), null)).toBe(true);
  });

  it('se puede avanzar y retroceder entre períodos, también cruzando de año', () => {
    expect(aTextoFecha(moverPeriodo('mes', new Date(2026, 11, 15), 1))).toBe('2027-01-01');
    expect(aTextoFecha(moverPeriodo('mes', new Date(2026, 0, 10), -1))).toBe('2025-12-01');
    expect(aTextoFecha(moverPeriodo('semana', new Date(2026, 11, 30), -1))).toBe('2026-12-23');
    expect(aTextoFecha(moverPeriodo('dia', new Date(2026, 11, 31), 1))).toBe('2027-01-01');
  });

  it('las etiquetas se leen bien', () => {
    expect(etiquetaPeriodo('mes', new Date(2026, 11, 15))).toBe('diciembre 2026');
    expect(etiquetaPeriodo('dia', new Date(2026, 11, 30))).toBe('30 de diciembre de 2026');
    expect(etiquetaPeriodo('semana', new Date(2026, 11, 23))).toBe('21 al 27 de diciembre de 2026');
    expect(etiquetaPeriodo('semana', new Date(2026, 11, 30))).toBe('28 de diciembre al 3 de enero de 2027');
  });

  it('cuenta las cotizaciones por mes, del más nuevo al más viejo', () => {
    const r = conteoPorMes([new Date(2026, 10, 5), new Date(2026, 11, 1), new Date(2026, 11, 20), new Date(2026, 9, 31, 23, 30)]);
    expect(r.map((x) => [x.clave, x.cantidad])).toEqual([['2026-12', 2], ['2026-11', 1], ['2026-10', 1]]);
  });

  it('convierte el texto del campo de fecha y rechaza lo inválido', () => {
    expect(aTextoFecha(desdeTextoFecha('2026-12-30')!)).toBe('2026-12-30');
    expect(desdeTextoFecha('')).toBeNull();
    expect(desdeTextoFecha('30/12/2026')).toBeNull();
  });
});

describe('hora de las cotizaciones', () => {
  it('se muestra en hora de Argentina y en 24 horas, aclarando el momento del día', () => {
    expect(fechaHoraArgentina('2026-12-30T07:10:43+00:00')).toBe('30/12/2026 · 04:10 hs (madrugada)');
    expect(fechaHoraArgentina('2026-12-30T19:10:00Z')).toBe('30/12/2026 · 16:10 hs (tarde)');
    expect(fechaHoraArgentina('2026-12-31T02:30:00Z')).toBe('30/12/2026 · 23:30 hs (noche)');
    expect(fechaHoraArgentina('2026-12-30T12:05:00Z')).toBe('30/12/2026 · 09:05 hs (mañana)');
  });

  it('no se rompe con una fecha inválida', () => {
    expect(fechaHoraArgentina('nada')).toBe('');
  });
});
