// Estadísticas de cierre: de las cotizaciones que llegan cada mes, cuántas se cierran.
// Todo se agrupa por el mes en que se hizo la cotización (o el presupuesto), no por el mes del evento.

import type { EstadoEvento } from './calculos';

/** Estados de un evento que cuentan como "se cerró": ya está confirmado o se hizo. */
export const ESTADOS_CERRADOS: EstadoEvento[] = ['confirmado', 'entregado', 'devuelto'];

export interface CotizacionBase {
  id: string;
  created_at: string;
  estado: string;
  fecha_evento: string | null;
}

export type SituacionCotizacion = 'cerrada' | 'perdida' | 'abierta';

/**
 * Una cotización se cerró si figura "confirmado" o si el evento armado a partir de ella está confirmado/hecho.
 * Se perdió si figura "cancelado" (o su evento se canceló) y no hay nada cerrado. Si no, sigue abierta.
 */
export function situacionCotizacion(c: CotizacionBase, estadosEvento: EstadoEvento[] = []): SituacionCotizacion {
  if (c.estado === 'confirmado' || estadosEvento.some((e) => ESTADOS_CERRADOS.includes(e))) return 'cerrada';
  if (c.estado === 'cancelado' || (estadosEvento.length > 0 && estadosEvento.every((e) => e === 'cancelado'))) return 'perdida';
  return 'abierta';
}

export function claveMes(iso: string): string {
  // Las fechas "YYYY-MM-DD" se leen tal cual; las que traen hora se pasan a hora local
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso.slice(0, 7);
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export interface ResumenMes {
  clave: string;
  total: number;
  cerradas: number;
  perdidas: number;
  abiertas: number;
  /** Porcentaje de cerradas sobre el total (0 a 100, redondeado). */
  porcentaje: number;
}

const pct = (parte: number, total: number) => (total > 0 ? Math.round((parte / total) * 100) : 0);

/** Cotizaciones de cada mes y cuántas se cerraron. Del mes más nuevo al más viejo. */
export function conversionPorMes(
  cotizaciones: CotizacionBase[],
  estadosPorCotizacion: Record<string, EstadoEvento[] | undefined> = {},
): ResumenMes[] {
  const meses = new Map<string, ResumenMes>();
  for (const c of cotizaciones) {
    const clave = claveMes(c.created_at);
    const m = meses.get(clave) ?? { clave, total: 0, cerradas: 0, perdidas: 0, abiertas: 0, porcentaje: 0 };
    m.total += 1;
    const s = situacionCotizacion(c, estadosPorCotizacion[c.id]);
    if (s === 'cerrada') m.cerradas += 1;
    else if (s === 'perdida') m.perdidas += 1;
    else m.abiertas += 1;
    meses.set(clave, m);
  }
  return Array.from(meses.values())
    .map((m) => ({ ...m, porcentaje: pct(m.cerradas, m.total) }))
    .sort((a, b) => (a.clave < b.clave ? 1 : -1));
}

export interface EventoMes {
  clave: string;
  total: number;
  cerradas: number;
}

/** Para qué mes son los eventos de las cotizaciones (por fecha del evento). Del mes más cercano al más lejano. */
export function eventosPorMesDelEvento(
  cotizaciones: CotizacionBase[],
  estadosPorCotizacion: Record<string, EstadoEvento[] | undefined> = {},
): EventoMes[] {
  const meses = new Map<string, EventoMes>();
  for (const c of cotizaciones) {
    if (!c.fecha_evento) continue;
    const clave = claveMes(c.fecha_evento);
    const m = meses.get(clave) ?? { clave, total: 0, cerradas: 0 };
    m.total += 1;
    if (situacionCotizacion(c, estadosPorCotizacion[c.id]) === 'cerrada') m.cerradas += 1;
    meses.set(clave, m);
  }
  return Array.from(meses.values()).sort((a, b) => (a.clave < b.clave ? 1 : -1));
}

export interface PresupuestoBase {
  id: string;
  created_at: string;
  estado: EstadoEvento;
  /** Total del presupuesto en pesos (artículos + flete). */
  total: number;
}

export interface PresupuestosMes {
  clave: string;
  total: number;
  cerrados: number;
  cancelados: number;
  abiertos: number;
  porcentaje: number;
  /** Promedio en pesos de lo que se cerró y de lo que no (null si no hay ninguno). */
  promedioCerrados: number | null;
  promedioNoCerrados: number | null;
}

const promedio = (lista: number[]) => (lista.length ? Math.round(lista.reduce((a, b) => a + b, 0) / lista.length) : null);

/** Presupuestos (eventos) de cada mes y cuántos se cerraron, con el monto promedio de los cerrados y de los no cerrados. */
export function presupuestosPorMes(presupuestos: PresupuestoBase[]): PresupuestosMes[] {
  const grupos = new Map<string, PresupuestoBase[]>();
  for (const p of presupuestos) {
    const clave = claveMes(p.created_at);
    grupos.set(clave, [...(grupos.get(clave) ?? []), p]);
  }
  return Array.from(grupos.entries())
    .map(([clave, lista]) => {
      const cerrados = lista.filter((p) => ESTADOS_CERRADOS.includes(p.estado));
      const cancelados = lista.filter((p) => p.estado === 'cancelado');
      const noCerrados = lista.filter((p) => !ESTADOS_CERRADOS.includes(p.estado));
      return {
        clave,
        total: lista.length,
        cerrados: cerrados.length,
        cancelados: cancelados.length,
        abiertos: lista.length - cerrados.length - cancelados.length,
        porcentaje: pct(cerrados.length, lista.length),
        promedioCerrados: promedio(cerrados.filter((p) => p.total > 0).map((p) => p.total)),
        promedioNoCerrados: promedio(noCerrados.filter((p) => p.total > 0).map((p) => p.total)),
      };
    })
    .sort((a, b) => (a.clave < b.clave ? 1 : -1));
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** "2026-12" → "diciembre 2026" */
export function nombreDeClave(clave: string): string {
  const [a, m] = clave.split('-').map(Number);
  return `${MESES[(m || 1) - 1]} ${a}`;
}
