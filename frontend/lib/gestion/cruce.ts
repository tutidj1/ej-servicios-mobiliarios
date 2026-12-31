// Empareja cotizaciones de la web con eventos cargados a mano. Pasa cuando se arma un evento nuevo en vez de
// usar "Convertir en evento": el evento queda sin vínculo con la cotización, pero se parece (mismo teléfono, nombre, fecha).

import type { EstadoEvento } from './calculos';

export interface CotizacionParaCruce {
  id: string;
  created_at: string;
  nombre: string | null;
  telefono: string | null;
  whatsapp: string | null;
  fecha_evento: string | null;
}

export interface ClienteParaCruce {
  nombre_apellido: string | null;
  telefono: string | null;
  lead_id: string | null;
  eventos: { id?: string; estado: EstadoEvento; fecha_evento: string; created_at?: string }[];
}

export interface Coincidencia {
  cotizacionId: string;
  cliente: string;
  estados: EstadoEvento[];
  eventoIds: string[];
  motivo: string;
}

const PALABRAS_VACIAS = new Set(['de', 'del', 'la', 'los', 'las', 'y', 'sr', 'sra', 'srta', 'don', 'dona']);

export function normalizarNombre(t: string | null | undefined): string[] {
  return (t ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((p) => p.length >= 3 && !PALABRAS_VACIAS.has(p));
}

/** Últimos 7 dígitos del teléfono (ignora 0, 15, +54, 9 y el código de área). Vacío si hay menos de 7. */
export function claveTelefono(t: string | null | undefined): string {
  const d = (t ?? '').replace(/\D/g, '');
  return d.length >= 7 ? d.slice(-7) : '';
}

const DIA = 24 * 60 * 60 * 1000;

/**
 * Para cada cotización sin evento vinculado, busca clientes con eventos que coincidan:
 *  - mismo teléfono, o
 *  - al menos 2 palabras del nombre en común, o
 *  - 1 palabra en común y la misma fecha de evento.
 * Solo cuentan eventos creados desde un día antes de la cotización (los anteriores son trabajos viejos del mismo cliente).
 */
export function emparejarCotizaciones(cotizaciones: CotizacionParaCruce[], clientes: ClienteParaCruce[]): Record<string, Coincidencia> {
  const vinculadas = new Set(clientes.map((c) => c.lead_id).filter((x): x is string => !!x));
  const preparados = clientes
    .filter((c) => !c.lead_id && c.eventos?.length)
    .map((c) => ({ c, nombre: new Set(normalizarNombre(c.nombre_apellido)), tel: claveTelefono(c.telefono) }));

  const res: Record<string, Coincidencia> = {};
  for (const q of cotizaciones) {
    if (vinculadas.has(q.id)) continue;
    const nombreQ = normalizarNombre(q.nombre);
    const telQ = new Set([claveTelefono(q.telefono), claveTelefono(q.whatsapp)].filter(Boolean));
    const desde = new Date(q.created_at).getTime() - DIA;
    for (const { c, nombre, tel } of preparados) {
      const eventos = c.eventos.filter((e) => !e.created_at || new Date(e.created_at).getTime() >= desde);
      if (!eventos.length) continue;
      const comunes = nombreQ.filter((p) => nombre.has(p)).length;
      const mismoTel = !!tel && telQ.has(tel);
      const mismaFecha = !!q.fecha_evento && eventos.some((e) => e.fecha_evento === q.fecha_evento);
      const motivo = mismoTel ? 'mismo teléfono' : comunes >= 2 ? 'mismo nombre' : comunes >= 1 && mismaFecha ? 'nombre parecido y misma fecha' : '';
      if (!motivo) continue;
      const previo = res[q.id];
      res[q.id] = {
        cotizacionId: q.id,
        cliente: previo ? previo.cliente : c.nombre_apellido || 'Cliente',
        estados: [...(previo?.estados ?? []), ...eventos.map((e) => e.estado)],
        eventoIds: [...(previo?.eventoIds ?? []), ...eventos.map((e) => e.id).filter((x): x is string => !!x)],
        motivo: previo ? previo.motivo : motivo,
      };
    }
  }
  return res;
}
