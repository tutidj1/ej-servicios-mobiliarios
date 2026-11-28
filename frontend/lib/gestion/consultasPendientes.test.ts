import { describe, expect, it } from 'vitest';
import { consultaYaTienePresupuesto, mismaPersona, type ConsultaCalendario, type EventoParaComparar } from './consultasPendientes';

const consulta: ConsultaCalendario = {
  id: 'c1',
  nombre: 'Ana Rivas',
  telefono: '+54 9 341 555-1234',
  whatsapp: null,
  fecha_evento: '2026-11-29',
};

const evento = (nombre: string, telefono: string | null, fecha = '2026-11-29', estado = 'presupuesto'): EventoParaComparar => ({
  fecha_evento: fecha,
  estado,
  clientes: { nombre_apellido: nombre, telefono },
});

describe('mismaPersona', () => {
  it('reconoce el mismo telefono escrito de otra forma', () => {
    expect(mismaPersona(consulta, { nombre_apellido: 'Otra persona', telefono: '341 555 1234' })).toBe(true);
    expect(mismaPersona(consulta, { nombre_apellido: 'Otra persona', telefono: '0341 15 555 1234' })).toBe(true);
  });
  it('reconoce el nombre aunque cambie el formato o falte el apellido', () => {
    expect(mismaPersona(consulta, { nombre_apellido: 'ana rivas', telefono: null })).toBe(true);
    expect(mismaPersona(consulta, { nombre_apellido: 'Ana', telefono: null })).toBe(true);
    expect(mismaPersona(consulta, { nombre_apellido: 'Rivas, Ana Maria', telefono: null })).toBe(true);
  });
  it('no confunde a otra persona', () => {
    expect(mismaPersona(consulta, { nombre_apellido: 'Anibal Perez', telefono: '341 999 8888' })).toBe(false);
    expect(mismaPersona(consulta, { nombre_apellido: 'Lucia Rivas', telefono: '341 999 8888' })).toBe(false);
  });
});

describe('consultaYaTienePresupuesto', () => {
  it('desaparece cuando hay un evento de la misma persona ese día', () => {
    expect(consultaYaTienePresupuesto(consulta, [evento('Ana Rivas', null)])).toBe(true);
  });
  it('sigue apareciendo si el evento es de otro día', () => {
    expect(consultaYaTienePresupuesto(consulta, [evento('Ana Rivas', null, '2026-12-05')])).toBe(false);
  });
  it('sigue apareciendo si el evento es de otra persona', () => {
    expect(consultaYaTienePresupuesto(consulta, [evento('Lucía Fernández', '342 111 2222')])).toBe(false);
  });
  it('un evento cancelado no cuenta', () => {
    expect(consultaYaTienePresupuesto(consulta, [evento('Ana Rivas', null, '2026-11-29', 'cancelado')])).toBe(false);
  });
});
