import { describe, expect, it } from 'vitest';
import { claveTelefono, emparejarCotizaciones, normalizarNombre } from './cruce';

const cot = (o: Partial<Parameters<typeof emparejarCotizaciones>[0][0]> = {}) => ({
  id: 'q1', created_at: '2026-12-01T15:00:00Z', nombre: 'Carolina Asensio', telefono: '0343 15-555-1234', whatsapp: null, fecha_evento: '2027-01-10', ...o,
});
const cli = (o: Partial<Parameters<typeof emparejarCotizaciones>[1][0]> = {}) => ({
  nombre_apellido: 'Carolina Asensio', telefono: '+54 9 343 555 1234', lead_id: null,
  eventos: [{ estado: 'confirmado' as const, fecha_evento: '2027-01-10', created_at: '2026-12-02T12:00:00Z' }], ...o,
});

describe('cruce de cotizaciones con eventos cargados a mano', () => {
  it('normaliza nombres y teléfonos', () => {
    expect(normalizarNombre('María  de los Ángeles')).toEqual(['maria', 'angeles']);
    expect(claveTelefono('+54 9 343 555-1234')).toBe('5551234');
    expect(claveTelefono('123')).toBe('');
  });

  it('empareja por teléfono aunque el nombre sea distinto', () => {
    const r = emparejarCotizaciones([cot({ nombre: 'Caro' })], [cli({ nombre_apellido: 'Otra Persona' })]);
    expect(r.q1).toMatchObject({ motivo: 'mismo teléfono', estados: ['confirmado'] });
  });

  it('empareja por nombre (2 palabras) sin teléfono', () => {
    const r = emparejarCotizaciones([cot({ telefono: null })], [cli({ telefono: null, nombre_apellido: 'Asensio Carolina Beatriz' })]);
    expect(r.q1.motivo).toBe('mismo nombre');
  });

  it('con una sola palabra en común exige la misma fecha de evento', () => {
    const c = cli({ telefono: null, nombre_apellido: 'Carolina Pérez' });
    expect(emparejarCotizaciones([cot({ telefono: null })], [c]).q1.motivo).toBe('nombre parecido y misma fecha');
    expect(emparejarCotizaciones([cot({ telefono: null, fecha_evento: '2027-02-02' })], [c]).q1).toBeUndefined();
  });

  it('no cuenta eventos anteriores a la cotización ni cotizaciones ya vinculadas', () => {
    const viejo = cli({ eventos: [{ estado: 'devuelto', fecha_evento: '2026-05-01', created_at: '2026-04-01T00:00:00Z' }] });
    expect(emparejarCotizaciones([cot()], [viejo]).q1).toBeUndefined();
    expect(emparejarCotizaciones([cot()], [cli(), cli({ lead_id: 'q1', eventos: [] })])).toEqual({});
  });

  it('no empareja personas distintas', () => {
    expect(emparejarCotizaciones([cot()], [cli({ nombre_apellido: 'Juan Gómez', telefono: '3425550000' })])).toEqual({});
  });
});
