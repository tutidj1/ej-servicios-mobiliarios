import { describe, expect, it } from 'vitest';
import { conversionPorMes, eventosPorMesDelEvento, nombreDeClave, presupuestosPorMes, situacionCotizacion } from './conversion';

const cot = (id: string, created_at: string, estado: string, fecha_evento: string | null = null) => ({ id, created_at, estado, fecha_evento });

describe('situación de una cotización', () => {
  it('se cerró si figura confirmada o si su evento está confirmado, entregado o devuelto', () => {
    expect(situacionCotizacion(cot('1', '2026-12-05T15:00:00Z', 'confirmado'))).toBe('cerrada');
    expect(situacionCotizacion(cot('1', '2026-12-05T15:00:00Z', 'contactado'), ['confirmado'])).toBe('cerrada');
    expect(situacionCotizacion(cot('1', '2026-12-05T15:00:00Z', 'pendiente'), ['presupuesto', 'devuelto'])).toBe('cerrada');
  });

  it('se perdió si está cancelada o si todos sus eventos se cancelaron', () => {
    expect(situacionCotizacion(cot('1', '2026-12-05T15:00:00Z', 'cancelado'))).toBe('perdida');
    expect(situacionCotizacion(cot('1', '2026-12-05T15:00:00Z', 'contactado'), ['cancelado'])).toBe('perdida');
  });

  it('sigue abierta si está pendiente, contactada o con un presupuesto sin cerrar', () => {
    expect(situacionCotizacion(cot('1', '2026-12-05T15:00:00Z', 'pendiente'))).toBe('abierta');
    expect(situacionCotizacion(cot('1', '2026-12-05T15:00:00Z', 'contactado'), ['presupuesto'])).toBe('abierta');
    expect(situacionCotizacion(cot('1', '2026-12-05T15:00:00Z', 'contactado'), ['cancelado', 'presupuesto'])).toBe('abierta');
  });
});

describe('conversión por mes de la cotización', () => {
  const cotizaciones = [
    cot('a', '2026-12-03T15:00:00Z', 'confirmado'),
    cot('b', '2026-12-10T15:00:00Z', 'pendiente'),
    cot('c', '2026-12-20T15:00:00Z', 'cancelado'),
    cot('d', '2026-12-21T15:00:00Z', 'contactado'),
    cot('e', '2026-11-15T15:00:00Z', 'contactado'),
    cot('f', '2026-11-16T15:00:00Z', 'contactado'),
  ];

  it('cuenta cuántas se cerraron de las que llegaron cada mes, con el porcentaje', () => {
    const r = conversionPorMes(cotizaciones, { d: ['entregado'], e: ['confirmado'] });
    expect(r.map((m) => m.clave)).toEqual(['2026-12', '2026-11']);
    expect(r[0]).toMatchObject({ total: 4, cerradas: 2, perdidas: 1, abiertas: 1, porcentaje: 50 });
    expect(r[1]).toMatchObject({ total: 2, cerradas: 1, perdidas: 0, abiertas: 1, porcentaje: 50 });
  });

  it('sin cotizaciones no devuelve nada', () => {
    expect(conversionPorMes([])).toEqual([]);
  });
});

describe('para qué mes son los eventos', () => {
  it('agrupa por la fecha del evento y salta las que no tienen fecha', () => {
    const r = eventosPorMesDelEvento(
      [
        cot('a', '2026-12-03T15:00:00Z', 'confirmado', '2027-01-15'),
        cot('b', '2026-12-04T15:00:00Z', 'pendiente', '2027-01-30'),
        cot('c', '2026-12-05T15:00:00Z', 'pendiente', '2026-12-31'),
        cot('d', '2026-12-06T15:00:00Z', 'pendiente', null),
      ],
      {},
    );
    expect(r).toEqual([
      { clave: '2027-01', total: 2, cerradas: 1 },
      { clave: '2026-12', total: 1, cerradas: 0 },
    ]);
  });
});

describe('presupuestos cerrados por mes', () => {
  it('cuenta cerrados, cancelados y abiertos, y promedia el monto de cerrados y no cerrados', () => {
    const r = presupuestosPorMes([
      { id: '1', created_at: '2026-12-02T15:00:00Z', estado: 'confirmado', total: 100000 },
      { id: '2', created_at: '2026-12-03T15:00:00Z', estado: 'devuelto', total: 200000 },
      { id: '3', created_at: '2026-12-04T15:00:00Z', estado: 'presupuesto', total: 300000 },
      { id: '4', created_at: '2026-12-05T15:00:00Z', estado: 'cancelado', total: 500000 },
      { id: '5', created_at: '2026-11-05T15:00:00Z', estado: 'presupuesto', total: 0 },
    ]);
    expect(r[0]).toMatchObject({ clave: '2026-12', total: 4, cerrados: 2, cancelados: 1, abiertos: 1, porcentaje: 50, promedioCerrados: 150000, promedioNoCerrados: 400000 });
    expect(r[1]).toMatchObject({ clave: '2026-11', total: 1, cerrados: 0, porcentaje: 0, promedioCerrados: null, promedioNoCerrados: null });
  });
});

describe('nombres de mes', () => {
  it('convierte la clave en texto', () => {
    expect(nombreDeClave('2026-12')).toBe('diciembre 2026');
    expect(nombreDeClave('2027-01')).toBe('enero 2027');
  });
});
