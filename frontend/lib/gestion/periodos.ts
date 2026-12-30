// Períodos para filtrar las cotizaciones del panel (día, semana, mes). Todo en hora local: la semana va de lunes a domingo.

export type ModoPeriodo = 'todo' | 'mes' | 'semana' | 'dia';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export function inicioDia(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Lunes de la semana de `d`. */
export function inicioSemana(d: Date): Date {
  const dia = inicioDia(d);
  const desdeLunes = (dia.getDay() + 6) % 7; // lunes = 0 … domingo = 6
  return new Date(dia.getFullYear(), dia.getMonth(), dia.getDate() - desdeLunes);
}

export function inicioMes(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

/** Rango [desde, hasta) del período que contiene `ancla`. Para 'todo' no hay rango. */
export function rangoPeriodo(modo: ModoPeriodo, ancla: Date): { desde: Date; hasta: Date } | null {
  if (modo === 'todo') return null;
  if (modo === 'dia') {
    const desde = inicioDia(ancla);
    return { desde, hasta: new Date(desde.getFullYear(), desde.getMonth(), desde.getDate() + 1) };
  }
  if (modo === 'semana') {
    const desde = inicioSemana(ancla);
    return { desde, hasta: new Date(desde.getFullYear(), desde.getMonth(), desde.getDate() + 7) };
  }
  const desde = inicioMes(ancla);
  return { desde, hasta: new Date(desde.getFullYear(), desde.getMonth() + 1, 1) };
}

/** Mueve el ancla un período hacia atrás (-1) o adelante (+1). */
export function moverPeriodo(modo: ModoPeriodo, ancla: Date, pasos: number): Date {
  if (modo === 'dia') return new Date(ancla.getFullYear(), ancla.getMonth(), ancla.getDate() + pasos);
  if (modo === 'semana') return new Date(ancla.getFullYear(), ancla.getMonth(), ancla.getDate() + 7 * pasos);
  if (modo === 'mes') return new Date(ancla.getFullYear(), ancla.getMonth() + pasos, 1);
  return ancla;
}

export function enRango(fecha: Date, rango: { desde: Date; hasta: Date } | null): boolean {
  if (!rango) return true;
  const t = fecha.getTime();
  return t >= rango.desde.getTime() && t < rango.hasta.getTime();
}

export function nombreMes(d: Date): string {
  return `${MESES[d.getMonth()]} ${d.getFullYear()}`;
}

/** Texto del período, por ejemplo "diciembre 2026", "21 al 27 de diciembre" o "28 de diciembre de 2026". */
export function etiquetaPeriodo(modo: ModoPeriodo, ancla: Date): string {
  if (modo === 'todo') return 'Todas las cotizaciones';
  if (modo === 'mes') return nombreMes(ancla);
  if (modo === 'dia') return `${ancla.getDate()} de ${MESES[ancla.getMonth()]} de ${ancla.getFullYear()}`;
  const r = rangoPeriodo('semana', ancla)!;
  const ultimo = new Date(r.hasta.getFullYear(), r.hasta.getMonth(), r.hasta.getDate() - 1);
  if (r.desde.getMonth() === ultimo.getMonth()) return `${r.desde.getDate()} al ${ultimo.getDate()} de ${MESES[ultimo.getMonth()]} de ${ultimo.getFullYear()}`;
  return `${r.desde.getDate()} de ${MESES[r.desde.getMonth()]} al ${ultimo.getDate()} de ${MESES[ultimo.getMonth()]} de ${ultimo.getFullYear()}`;
}

/** "YYYY-MM-DD" en hora local (para el campo de fecha). */
export function aTextoFecha(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** Convierte "YYYY-MM-DD" a fecha local; devuelve null si no es válida. */
export function desdeTextoFecha(t: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Cantidad de cotizaciones por mes, del más reciente al más antiguo. `mes` es el primer día del mes. */
export function conteoPorMes(fechas: Date[]): { clave: string; mes: Date; cantidad: number }[] {
  const mapa = new Map<string, { mes: Date; cantidad: number }>();
  for (const f of fechas) {
    const clave = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}`;
    const previo = mapa.get(clave);
    if (previo) previo.cantidad += 1;
    else mapa.set(clave, { mes: inicioMes(f), cantidad: 1 });
  }
  return Array.from(mapa.entries())
    .map(([clave, v]) => ({ clave, ...v }))
    .sort((a, b) => b.mes.getTime() - a.mes.getTime());
}

/**
 * Fecha y hora de una cotización en hora de Argentina y en formato de 24 horas, sin AM/PM que se preste a confusión.
 * Ejemplo: "30/12/2026 · 04:10 hs (madrugada)" o "30/12/2026 · 16:10 hs (tarde)".
 */
export function fechaHoraArgentina(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const partes = new Intl.DateTimeFormat('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(d);
  const p = (tipo: string) => partes.find((x) => x.type === tipo)?.value ?? '';
  const hora = Number(p('hour'));
  const momento = hora < 6 ? 'madrugada' : hora < 12 ? 'mañana' : hora < 20 ? 'tarde' : 'noche';
  return `${p('day')}/${p('month')}/${p('year')} · ${p('hour')}:${p('minute')} hs (${momento})`;
}
