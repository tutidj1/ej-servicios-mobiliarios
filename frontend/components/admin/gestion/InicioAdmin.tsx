'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CalendarDays, ChevronRight, CircleCheck, ClipboardList, HandCoins, Mic, PartyPopper, Plus, Tag, Truck, Undo2, Wallet } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { BTN_PRIMARIO, BTN_SECUNDARIO, TARJETA } from '../estilos';
import { Encabezado, Indicador, Mensaje } from '../ui';
import { aCentavos, fechaCorta, hoyArgentina, pesos, sumarDias, type EstadoEvento } from '@/lib/gestion/calculos';
import { avisos, cobrosPendientes, cuando, movimientos, resumenMes, type Aviso, type EventoPanel, type Movimiento } from '@/lib/gestion/panelInicio';

interface FilaEvento {
  id: string;
  lugar: string | null;
  estado: EstadoEvento;
  fecha_evento: string;
  fecha_entrega: string;
  fecha_devolucion: string;
  flete_cobrado: number | string | null;
  clientes: { nombre_apellido: string } | null;
  evento_lineas: { cantidad_total: number | null; precio_unitario: number | string | null }[] | null;
  pagos: { monto: number | string | null }[] | null;
}

/** Pasa una fila de la base al formato del panel (montos en pesos). */
function aPanel(e: FilaEvento): EventoPanel {
  let total = aCentavos(e.flete_cobrado);
  for (const l of e.evento_lineas ?? []) total += (l.cantidad_total ?? 0) * aCentavos(l.precio_unitario);
  const cobrado = (e.pagos ?? []).reduce((t, p) => t + aCentavos(p.monto), 0);
  return {
    id: e.id,
    cliente: e.clientes?.nombre_apellido ?? 'Sin cliente',
    lugar: e.lugar,
    estado: e.estado,
    fecha_evento: e.fecha_evento,
    fecha_entrega: e.fecha_entrega,
    fecha_devolucion: e.fecha_devolucion,
    total: total / 100,
    cobrado: cobrado / 100,
  };
}

/** Pesos → texto ("$ 15.000"). `pesos()` recibe centavos. */
const plata = (p: number) => pesos(Math.round(p * 100));
const dias = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`;

const TEXTO_AVISO: Record<Aviso['tipo'], { icono: React.ReactNode; color: string; titulo: (a: Aviso) => string; detalle: (a: Aviso) => string }> = {
  devolucion_atrasada: {
    icono: <Undo2 size={20} />,
    color: 'bg-red-100 text-red-800',
    titulo: (a) => `Retirar lo de ${a.cliente}`,
    detalle: (a) => `La devolución era hace ${dias(a.dias)}. Si ya volvió, marcalo como devuelto.`,
  },
  por_cobrar: {
    icono: <HandCoins size={20} />,
    color: 'bg-amber-100 text-amber-800',
    titulo: (a) => `Cobrarle ${plata(a.monto ?? 0)} a ${a.cliente}`,
    detalle: (a) => `El evento terminó hace ${dias(a.dias)}.`,
  },
  sin_precio: {
    icono: <Tag size={20} />,
    color: 'bg-stone-200 text-stone-700',
    titulo: (a) => `Ponerle precio al evento de ${a.cliente}`,
    detalle: (a) =>
      a.dias > 0 ? `Está confirmado (es en ${dias(a.dias)}) y no tiene total cargado.` : a.dias === 0 ? 'Es hoy y no tiene total cargado.' : 'Está confirmado y no tiene total cargado.',
  },
};

function Fila({ icono, color, titulo, detalle, onClick, oscuro = false }: { icono: React.ReactNode; color: string; titulo: string; detalle: string; onClick: () => void; oscuro?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={`flex min-h-[64px] w-full items-center gap-3 rounded-2xl p-3 text-left font-manrope ${oscuro ? 'bg-white/5 hover:bg-white/10' : 'bg-stone-50 hover:bg-stone-100'}`}>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${color}`}>{icono}</span>
      <span className="min-w-0 flex-1">
        <span className={`block text-sm font-bold ${oscuro ? 'text-white' : 'text-stone-900'}`}>{titulo}</span>
        <span className={`block text-xs ${oscuro ? 'text-stone-400' : 'text-stone-500'}`}>{detalle}</span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-stone-400" />
    </button>
  );
}

const COLUMNAS_PANEL =
  'id, lugar, estado, fecha_evento, fecha_entrega, fecha_devolucion, flete_cobrado, clientes(nombre_apellido), evento_lineas(cantidad_total, precio_unitario), pagos(monto)';

function saludo(): string {
  const h = Number(new Intl.DateTimeFormat('es-AR', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date()));
  if (h < 13) return 'Buen día';
  if (h < 20) return 'Buenas tardes';
  return 'Buenas noches';
}

export default function InicioAdmin({
  onNuevoEvento,
  onHablar,
  onIrA,
  onAbrirEvento,
}: {
  onNuevoEvento: () => void;
  onHablar: () => void;
  onIrA: (seccion: 'calendario' | 'cotizaciones') => void;
  onAbrirEvento: (id: string) => void;
}) {
  const [eventos, setEventos] = useState<EventoPanel[] | null>(null);
  const [error, setError] = useState(false);
  const [nuevas, setNuevas] = useState<number | null>(null);
  const hoy = hoyArgentina();
  // Evento que se está por marcar como cobrado (para preguntar cómo pagó)
  const [cobrando, setCobrando] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [avisoCobro, setAvisoCobro] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  const cargarEventos = useCallback(async () => {
    // Alcanza con los eventos que terminaron en los últimos 4 meses (cobros viejos) y los que vienen.
    const desde = sumarDias(hoyArgentina(), -120);
    const { data, error: err } = await supabase
      .from('eventos')
      .select(COLUMNAS_PANEL)
      .neq('estado', 'cancelado')
      .gte('fecha_devolucion', desde);
    if (err) {
      setError(true);
      setEventos([]);
      return;
    }
    setError(false);
    setEventos(((data as unknown as FilaEvento[]) ?? []).map(aPanel));
  }, []);

  useEffect(() => {
    cargarEventos();
    supabase
      .from('cotizaciones')
      .select('id', { count: 'exact', head: true })
      .eq('estado', 'pendiente')
      .then(({ count }) => setNuevas(count ?? 0));
  }, [cargarEventos]);

  /** Anota como pagado todo lo que falta. Se vuelve a leer el evento para no cobrar dos veces. */
  const marcarCobrado = async (eventoId: string, medio: 'efectivo' | 'transferencia') => {
    setGuardando(true);
    setAvisoCobro(null);
    const { data, error: errLectura } = await supabase.from('eventos').select(COLUMNAS_PANEL).eq('id', eventoId).single();
    let fallo = !!errLectura || !data;
    if (!fallo) {
      const e = aPanel(data as unknown as FilaEvento);
      const falta = Math.round((e.total - e.cobrado) * 100) / 100;
      if (falta > 0) {
        const { error: errPago } = await supabase.from('pagos').insert({ evento_id: eventoId, tipo: 'saldo', monto: falta, medio, fecha: hoyArgentina() });
        fallo = !!errPago;
        if (!fallo) setAvisoCobro({ tipo: 'ok', texto: `Listo: anoté ${plata(falta)} de ${e.cliente} (${medio}). Si fue un error, borrá el pago en el evento, pestaña Dinero.` });
      } else setAvisoCobro({ tipo: 'ok', texto: 'Ese evento ya estaba cobrado.' });
    }
    if (fallo) setAvisoCobro({ tipo: 'error', texto: 'No se pudo anotar el cobro. Probá de nuevo.' });
    await cargarEventos();
    setCobrando(null);
    setGuardando(false);
  };

  const movs = eventos ? movimientos(eventos, hoy, 7) : null;
  const deHoy = movs?.filter((m) => m.dia === hoy) ?? [];
  const proximos = movs?.filter((m) => m.dia !== hoy) ?? [];
  const pendientes = eventos ? avisos(eventos, hoy) : [];
  // Los cobros tienen su propio bloque, con el botón para marcarlos
  const paraResolver = pendientes.filter((a) => a.tipo !== 'por_cobrar');
  const cobros = eventos ? cobrosPendientes(eventos, hoy) : [];
  const mes = eventos && !error ? resumenMes(eventos, hoy) : null;
  const nombreMes = new Intl.DateTimeFormat('es-AR', { month: 'long', timeZone: 'UTC' }).format(new Date(`${hoy}T12:00:00Z`));

  const filaMov = (m: Movimiento, oscuro = false) => (
    <li key={`${m.eventoId}-${m.tipo}`}>
      <Fila
        oscuro={oscuro}
        icono={m.tipo === 'entrega' ? <Truck size={20} /> : <Undo2 size={20} />}
        color={m.tipo === 'entrega' ? 'bg-emerald-100 text-emerald-800' : 'bg-sky-100 text-sky-800'}
        titulo={`${m.tipo === 'entrega' ? 'Entregar' : 'Retirar'} · ${m.cliente}`}
        detalle={`${cuando(m.dia, hoy)}${m.lugar ? ` · ${m.lugar}` : ''}`}
        onClick={() => onAbrirEvento(m.eventoId)}
      />
    </li>
  );

  let resumenHoy = 'Mirando cómo viene todo…';
  if (eventos !== null) {
    if (deHoy.length === 0 && pendientes.length === 0) resumenHoy = 'Hoy no hay nada urgente. 🙂';
    else {
      const partes: string[] = [];
      if (deHoy.length) partes.push(`${deHoy.length} ${deHoy.length === 1 ? 'movimiento' : 'movimientos'} hoy`);
      if (pendientes.length) partes.push(`${pendientes.length} ${pendientes.length === 1 ? 'cosa para resolver' : 'cosas para resolver'}`);
      resumenHoy = `Tenés ${partes.join(' y ')}.`;
    }
  }

  const fechaHoy = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${hoy}T12:00:00Z`));
  const porcentaje = mes && mes.total > 0 ? Math.min(100, Math.round((mes.cobrado / mes.total) * 100)) : null;

  return (
    <div className="space-y-5">
      <Encabezado
        sobretitulo={fechaHoy}
        titulo={saludo()}
        acento="👋"
        descripcion={resumenHoy}
        accion={
          <div className="flex gap-2 sm:flex-wrap">
            <button type="button" className={`${BTN_PRIMARIO} min-h-[52px] flex-1 sm:flex-none`} onClick={onNuevoEvento}>
              <Plus size={18} /> Nuevo evento
            </button>
            <button type="button" className={`${BTN_SECUNDARIO} min-h-[52px] max-md:!hidden`} onClick={onHablar}>
              <Mic size={18} /> Hablar
            </button>
            <button type="button" className={`${BTN_SECUNDARIO} min-h-[52px] max-md:!hidden`} onClick={() => onIrA('calendario')}>
              <CalendarDays size={18} /> Calendario
            </button>
          </div>
        }
      />

      {nuevas !== null && nuevas > 0 && (
        <button
          type="button"
          onClick={() => onIrA('cotizaciones')}
          className="flex w-full min-h-[64px] items-center gap-3 rounded-3xl bg-stone-200 p-4 text-left font-manrope ring-1 ring-stone-300"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-900 text-stone-50"><ClipboardList size={20} /></span>
          <span className="flex-1 text-sm font-semibold text-stone-900">
            {nuevas} {nuevas === 1 ? 'consulta' : 'consultas'} de la web sin contestar
          </span>
          <ChevronRight size={18} className="text-stone-700" />
        </button>
      )}

      {error && (
        <p className="rounded-3xl bg-red-50 p-4 font-manrope text-sm text-red-800 ring-1 ring-red-200">No se pudieron cargar los eventos. Revisá la conexión y volvé a entrar.</p>
      )}

      {mes && (
        <section aria-label={`Cómo viene ${nombreMes}`}>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Indicador destacado icono={<PartyPopper size={16} />} titulo={`Eventos de ${nombreMes}`} valor={String(mes.eventos)} />
            <Indicador icono={<Wallet size={16} />} titulo="Total" valor={plata(mes.total)} />
            <Indicador icono={<HandCoins size={16} />} titulo="Cobrado" valor={plata(mes.cobrado)} tono="text-emerald-700">
              {porcentaje !== null && (
                <span className="mt-2 flex items-center gap-2">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-100" aria-hidden>
                    <span className="block h-full rounded-full bg-emerald-500" style={{ width: `${porcentaje}%` }} />
                  </span>
                  <span className="text-xs font-semibold text-stone-500">{porcentaje}%</span>
                </span>
              )}
            </Indicador>
            <Indicador icono={<ClipboardList size={16} />} titulo="Falta cobrar" valor={plata(mes.porCobrar)} tono={mes.porCobrar > 0 ? 'text-amber-700' : undefined} />
          </div>
          <p className="mt-2 font-manrope text-xs text-stone-500">Cuenta los eventos de este mes que no son presupuesto. Los presupuestos todavía no suman.</p>
        </section>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <section className={TARJETA}>
            <h2 className="mb-3 text-xl text-stone-900">Hoy</h2>
            {movs === null && <p className="font-manrope text-sm text-stone-600">Cargando…</p>}
            {movs !== null && deHoy.length === 0 && <p className="font-manrope text-sm text-stone-600">Hoy no hay que entregar ni retirar nada.</p>}
            <ul className="space-y-2">{deHoy.map((m) => filaMov(m))}</ul>
          </section>

          {(cobros.length > 0 || avisoCobro) && (
            <section className={TARJETA}>
              <h2 className="mb-3 flex items-center gap-2 text-xl text-stone-900">
                <HandCoins size={20} className="text-stone-500" /> Por cobrar
              </h2>
              <div className="mb-2"><Mensaje aviso={avisoCobro} /></div>
              <ul className="space-y-2">
                {cobros.map((c) => (
                  <li key={c.eventoId} className="rounded-2xl bg-stone-50 p-3 font-manrope">
                    <div className="flex flex-wrap items-center gap-2">
                      <button type="button" onClick={() => onAbrirEvento(c.eventoId)} className="min-h-[44px] min-w-0 basis-full text-left sm:flex-1 sm:basis-0">
                        <span className="block text-sm font-bold text-stone-900">{c.cliente} · {plata(c.falta)}</span>
                        <span className={`block text-xs ${c.terminado ? 'font-semibold text-amber-700' : 'text-stone-500'}`}>
                          {c.terminado ? 'Ya terminó' : 'Evento'} · {fechaCorta(c.fecha_evento)}
                        </span>
                      </button>
                      <button type="button" className={`${BTN_SECUNDARIO} flex-1 sm:flex-none`} onClick={() => onAbrirEvento(c.eventoId)}>
                        Ver evento
                      </button>
                      {cobrando !== c.eventoId && (
                        <button type="button" className={`${BTN_PRIMARIO} flex-1 sm:flex-none`} onClick={() => { setCobrando(c.eventoId); setAvisoCobro(null); }}>
                          <CircleCheck size={16} /> Ya cobré
                        </button>
                      )}
                    </div>
                    {cobrando === c.eventoId && (
                      <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-stone-200 pt-2">
                        <span className="w-full text-sm text-stone-700 sm:w-auto">¿Cómo te pagó {plata(c.falta)}?</span>
                        <button type="button" disabled={guardando} className={BTN_PRIMARIO} onClick={() => marcarCobrado(c.eventoId, 'efectivo')}>Efectivo</button>
                        <button type="button" disabled={guardando} className={BTN_PRIMARIO} onClick={() => marcarCobrado(c.eventoId, 'transferencia')}>Transferencia</button>
                        <button type="button" disabled={guardando} className={BTN_SECUNDARIO} onClick={() => setCobrando(null)}>Cancelar</button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {paraResolver.length > 0 && (
            <section className={TARJETA}>
              <h2 className="mb-3 flex items-center gap-2 text-xl text-stone-900">
                <AlertTriangle size={20} className="text-amber-600" /> Para resolver
              </h2>
              <ul className="space-y-2">
                {paraResolver.slice(0, 8).map((a) => {
                  const t = TEXTO_AVISO[a.tipo];
                  return (
                    <li key={`${a.eventoId}-${a.tipo}`}>
                      <Fila icono={t.icono} color={t.color} titulo={t.titulo(a)} detalle={t.detalle(a)} onClick={() => onAbrirEvento(a.eventoId)} />
                    </li>
                  );
                })}
              </ul>
              {paraResolver.length > 8 && <p className="mt-2 font-manrope text-xs text-stone-500">Y {paraResolver.length - 8} más: están en Eventos.</p>}
            </section>
          )}
        </div>

        <section className="rounded-3xl bg-stone-900 p-5 text-white">
          <h2 className="mb-3 text-xl">Próximos <span className="titulo-acento text-acento-amarillo">7 días</span></h2>
          {movs !== null && proximos.length === 0 && <p className="font-manrope text-sm text-stone-400">No hay entregas ni devoluciones en los próximos días.</p>}
          <ul className="space-y-2">{proximos.map((m) => filaMov(m, true))}</ul>
        </section>
      </div>
    </div>
  );
}
