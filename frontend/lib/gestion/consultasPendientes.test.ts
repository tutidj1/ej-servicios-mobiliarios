import { describe, expect, it } from 'vitest';
import { consultaYaTienePresupuesto, mismaPersona, type ConsultaCalendario, type EventoParaComparar } from './consultasPendientes';

const consulta: ConsultaCalendario = {
  id: 'c1',
  nombre: 'Morena Gómez',
  telefono: '+54 9 342 506-8365',
  whatsapp: null,
  fecha_evento: '2026-11-29',
};

const evento = (nombre: string, telefono: string | null, fecha = '2026-11-29', estado = 'presupuesto'): EventoParaComparar => ({
  fecha_evento: fecha,
  estado,
  clientes: { nombre_apellido: nombre, telefono },
});

describe('mismaPersona', () => {
  it('reconoce el mismo teléfono escrito de otra forma', () => {
    expect(mismaPersona(consulta, { nombre_apellido: 'Otra cosa', telefono: '342 506 8365' })).toBe(true);
    expect(mismaPersona(consulta, { nombre_apellido: 'Otra cosa', telefono: '0342 15 506 8365' })).toBe(true);
  });
  it('reconoce el nombre aunque cambie el formato o falte el apellido', () => {
    expect(mismaPersona(consulta, { nombre_apellido: 'morena gomez', telefono: null })).toBe(true);
    expect(mismaPersona(consulta, { nombre_apellido: 'Morena', telefono: null })).toBe(true);
    expect(mismaPersona(consulta, { nombre_apellido: 'Gómez, Morena Belén', telefono: null })).toBe(true);
  });
  it('no confunde a otra persona', () => {
    expect(mismaPersona(consulta, { nombre_apellido: 'Moreno Pérez', telefono: '342 111 2222' })).toBe(false);
    expect(mismaPersona(consulta, { nombre_apellido: 'Lucía Gómez', telefono: '342 111 2222' })).toBe(false);
  });
});

describe('consultaYaTienePresupuesto', () => {
  it('desaparece cuando hay un evento de la misma persona ese día', () => {
    expect(consultaYaTienePresupuesto(consulta, [evento('Morena Gómez', null)])).toBe(true);
  });
  it('sigue apareciendo si el evento es de otro día', () => {
    expect(consultaYaTienePresupuesto(consulta, [evento('Morena Gómez', null, '2026-12-05')])).toBe(false);
  });
  it('sigue apareciendo si el evento es de otra persona', () => {
    expect(consultaYaTienePresupuesto(consulta, [evento('Lucía Fernández', '342 111 2222')])).toBe(false);
  });
  it('un evento cancelado no cuenta', () => {
    expect(consultaYaTienePresupuesto(consulta, [evento('Morena Gómez', null, '2026-11-29', 'cancelado')])).toBe(false);
  });
});
