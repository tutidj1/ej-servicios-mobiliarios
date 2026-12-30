'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Trophy } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { type EstadoEvento, pesos } from '@/lib/gestion/calculos';
import {
  type CotizacionBase,
  type PresupuestoBase,
  conversionPorMes,
  eventosPorMesDelEvento,
  nombreDeClave,
  presupuestosPorMes,
} from '@/lib/gestion/conversion';
import { type Coincidencia, type ClienteParaCruce, emparejarCotizaciones } from '@/lib/gestion/cruce';
import { mensajeError } from '@/lib/gestion/tipos';
import { type Aviso, BTN_SECUNDARIO, TARJETA } from '../estilos';
import { Encabezado, Mensaje } from '../ui';

const plata = (n: number) => pesos(Math.round(n * 100)).replace(/,00$/, '');

interface Datos {
  cotizaciones: CotizacionBase[];
  estadosPorCotizacion: Record<string, EstadoEvento[]>;
  presupuestos: PresupuestoBase[];
  coincidencias: Coincidencia[];
}

/** Barra apilada: cerradas (verde), perdidas (rojo claro) y abiertas (ámbar). */
function BarraApilada({ cerradas, perdidas, abiertas, maximo }: { cerradas: number; perdidas: number; abiertas: number; maximo: number }) {
  const ancho = (n: number) => (maximo > 0 ? `${(n / maximo) * 100}%` : '0%');
  return (
    <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-stone-100" aria-hidden="true">
      <div className="h-full bg-emerald-600" style={{ width: ancho(cerradas) }} />
      <div className="h-full bg-red-300" style={{ width: ancho(perdidas) }} />
      <div className="h-full bg-amber-300" style={{ width: ancho(abiertas) }} />
    </div>
  );
}

function Leyenda({ items }: { items: { color: string; texto: string }[] }) {
  return (
    <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 font-manrope text-xs text-stone-600">
      {items.map((i) => (
        <span key={i.texto} className="inline-flex items-center gap-1.5">
          <span className={`h-2.5 w-2.5 rounded-full ${i.color}`} /> {i.texto}
        </span>
      ))}
    </div>
  );
}

export default function EstadisticasAdmin({ onIrAPrecios }: { onIrAPrecios?: () => void }) {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [cargando, setCargando] = useState(true);

  const cargar = useCallback(async () => {
    setCargando(true);
    setAviso(null);
    const [cot, cli, ev] = await Promise.all([
      supabase.from('cotizaciones').select('id, created_at, estado, fecha_evento, nombre, telefono, whatsapp').order('created_at', { ascending: false }).limit(3000),
      supabase.from('clientes').select('nombre_apellido, telefono, lead_id, eventos(id, estado, fecha_evento, created_at)').limit(5000),
      supabase.from('eventos').select('id, created_at, estado, flete_cobrado').order('created_at', { ascending: false }).limit(3000),
    ]);
    const fallo = cot.error || cli.error || ev.error;
    if (fallo) {
      setAviso({ tipo: 'error', texto: mensajeError(fallo, 'No se pudieron cargar las estadísticas.') });
      setCargando(false);
      return;
    }

    const estadosPorCotizacion: Record<string, EstadoEvento[]> = {};
    const clientes = (cli.data as unknown as ClienteParaCruce[]) ?? [];
    for (const c of clientes) {
      if (!c.lead_id) continue;
      estadosPorCotizacion[c.lead_id] = [...(estadosPorCotizacion[c.lead_id] ?? []), ...(c.eventos ?? []).map((e) => e.estado)];
    }
    // Eventos armados a mano (sin "Convertir en evento") que coinciden con una cotización por teléfono o nombre
    const cotizaciones = ((cot.data as (CotizacionBase & { nombre: string | null; telefono: string | null; whatsapp: string | null })[]) ?? []);
    const cruce = emparejarCotizaciones(cotizaciones, clientes);
    for (const c of Object.values(cruce)) estadosPorCotizacion[c.cotizacionId] = c.estados;

    // Eventos que nacieron de una cotización web (convertidos, o armados a mano pero emparejados). Los que cerró la mamá por mensaje, Instagram, etc. quedan afuera.
    const idsWeb = new Set<string>();
    for (const c of clientes) if (c.lead_id) for (const e of c.eventos ?? []) if (e.id) idsWeb.add(e.id);
    for (const c of Object.values(cruce)) for (const id of c.eventoIds) idsWeb.add(id);

    // Monto de cada presupuesto: artículos (cantidad × precio) + flete cobrado
    const eventos = (ev.data as { id: string; created_at: string; estado: EstadoEvento; flete_cobrado: number | null }[]) ?? [];
    const sumaLineas = new Map<string, number>();
    for (let i = 0; i < eventos.length; i += 100) {
      const ids = eventos.slice(i, i + 100).map((e) => e.id);
      const ln = await supabase.from('evento_lineas').select('evento_id, cantidad_total, precio_unitario').in('evento_id', ids);
      if (ln.error) {
        setAviso({ tipo: 'error', texto: mensajeError(ln.error, 'No se pudieron cargar los montos de los presupuestos.') });
        setCargando(false);
        return;
      }
      for (const l of (ln.data as { evento_id: string; cantidad_total: number; precio_unitario: number | null }[]) ?? []) {
        sumaLineas.set(l.evento_id, (sumaLineas.get(l.evento_id) ?? 0) + Number(l.cantidad_total || 0) * Number(l.precio_unitario || 0));
      }
    }

    setDatos({
      cotizaciones,
      coincidencias: Object.values(cruce),
      estadosPorCotizacion,
      presupuestos: eventos.filter((e) => idsWeb.has(e.id)).map((e) => ({ id: e.id, created_at: e.created_at, estado: e.estado, total: (sumaLineas.get(e.id) ?? 0) + Number(e.flete_cobrado || 0) })),
    });
    setCargando(false);
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const conversion = useMemo(() => (datos ? conversionPorMes(datos.cotizaciones, datos.estadosPorCotizacion).slice(0, 12) : []), [datos]);
  const paraCuando = useMemo(() => (datos ? eventosPorMesDelEvento(datos.cotizaciones, datos.estadosPorCotizacion).slice(0, 12) : []), [datos]);
  const presupuestos = useMemo(() => (datos ? presupuestosPorMes(datos.presupuestos).slice(0, 12) : []), [datos]);

  const maxConversion = Math.max(1, ...conversion.map((m) => m.total));
  const maxParaCuando = Math.max(1, ...paraCuando.map((m) => m.total));
  const maxPresupuestos = Math.max(1, ...presupuestos.map((m) => m.total));

  return (
    <div>
      <Encabezado
        titulo="Estadísticas"
        descripcion="De las cotizaciones que llegan por la web, cuántas se cierran cada mes. Sirve para ver en qué se está fallando."
        accion={
          <button type="button" onClick={cargar} disabled={cargando} className={BTN_SECUNDARIO}>
            <RefreshCw size={16} className={cargando ? 'animate-spin' : ''} /> {cargando ? 'Actualizando…' : 'Actualizar'}
          </button>
        }
      />
      <div className="mb-4">
        <Mensaje aviso={aviso} />
      </div>
      {cargando && !datos && <p className="font-manrope text-sm text-stone-600">Cargando…</p>}

      {datos && (
        <div className="space-y-6">
          {/* 1. De las cotizaciones de cada mes, cuántas se cerraron */}
          <section className={TARJETA}>
            <h2 className="text-xl text-stone-900">Cotizaciones de la web: ¿cuántas se cerraron?</h2>
            <p className="mb-4 mt-1 font-manrope text-sm text-stone-600">
              Cada mes es el de la fecha en que llegó la cotización. Se cuenta como cerrada cuando figura “confirmado” o cuando el evento armado a partir de ella está confirmado.
            </p>
            <Leyenda items={[{ color: 'bg-emerald-600', texto: 'Cerradas' }, { color: 'bg-red-300', texto: 'Canceladas' }, { color: 'bg-amber-300', texto: 'Siguen abiertas' }]} />
            {conversion.length === 0 && <p className="font-manrope text-sm text-stone-600">Todavía no hay cotizaciones.</p>}
            <ul className="space-y-4">
              {conversion.map((m) => (
                <li key={m.clave}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 font-manrope">
                    <span className="text-sm font-semibold capitalize text-stone-900">{nombreDeClave(m.clave)}</span>
                    <span className="text-sm text-stone-700">
                      <strong className="text-stone-900">{m.cerradas}</strong> de {m.total} · <strong className="text-emerald-700">{m.porcentaje}%</strong>
                    </span>
                  </div>
                  <BarraApilada cerradas={m.cerradas} perdidas={m.perdidas} abiertas={m.abiertas} maximo={maxConversion} />
                  <p className="mt-1 font-manrope text-xs text-stone-500">
                    {m.cerradas} {m.cerradas === 1 ? 'cerrada' : 'cerradas'} · {m.perdidas} {m.perdidas === 1 ? 'cancelada' : 'canceladas'} · {m.abiertas} {m.abiertas === 1 ? 'abierta' : 'abiertas'}
                  </p>
                </li>
              ))}
            </ul>
            {datos.coincidencias.length > 0 && (
              <details className="mt-4 rounded-xl bg-emerald-50 p-3 font-manrope text-xs leading-relaxed text-emerald-900">
                <summary className="cursor-pointer font-semibold">
                  {datos.coincidencias.length} {datos.coincidencias.length === 1 ? 'cotización coincide' : 'cotizaciones coinciden'} con eventos cargados a mano (tocá para revisar)
                </summary>
                <p className="mt-2">Se emparejaron por teléfono o nombre porque el evento no se armó con “Convertir en evento”. Ya se cuentan como cerradas si el evento está confirmado.</p>
                <ul className="mt-2 space-y-1">
                  {datos.coincidencias.map((c) => {
                    const q = datos.cotizaciones.find((x) => x.id === c.cotizacionId) as (CotizacionBase & { nombre?: string | null }) | undefined;
                    return (
                      <li key={c.cotizacionId}>
                        <strong>{q?.nombre || 'Cotización'}</strong> ↔ {c.cliente} · {c.motivo} · evento: {c.estados.join(', ')}
                      </li>
                    );
                  })}
                </ul>
              </details>
            )}
            <p className="mt-4 rounded-xl bg-stone-50 p-3 font-manrope text-xs leading-relaxed text-stone-600">
              Un mes reciente puede mostrar pocas cerradas porque todavía hay cotizaciones abiertas. Para que esta cuenta sea fiel, hay que ir cambiando el estado de cada cotización (contactado, confirmado, cancelado) en la sección Cotizaciones web.
            </p>
          </section>

          {/* 2. Para cuándo son los eventos */}
          <section className={TARJETA}>
            <h2 className="text-xl text-stone-900">¿Para cuándo son los eventos?</h2>
            <p className="mb-4 mt-1 font-manrope text-sm text-stone-600">Las cotizaciones agrupadas por el mes de la fecha del evento (no por cuándo llegaron).</p>
            <Leyenda items={[{ color: 'bg-emerald-600', texto: 'Cerradas' }, { color: 'bg-stone-300', texto: 'Sin cerrar' }]} />
            {paraCuando.length === 0 && <p className="font-manrope text-sm text-stone-600">Todavía no hay cotizaciones con fecha.</p>}
            <ul className="space-y-3">
              {paraCuando.map((m) => (
                <li key={m.clave} className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-3 font-manrope">
                  <span className="text-sm capitalize text-stone-800">{nombreDeClave(m.clave)}</span>
                  <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-stone-100" aria-hidden="true">
                    <div className="h-full bg-emerald-600" style={{ width: `${(m.cerradas / maxParaCuando) * 100}%` }} />
                    <div className="h-full bg-stone-300" style={{ width: `${((m.total - m.cerradas) / maxParaCuando) * 100}%` }} />
                  </div>
                  <span className="text-sm text-stone-700">
                    <strong className="text-stone-900">{m.total}</strong>
                    <span className="text-stone-500"> · {m.cerradas} cerr.</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {/* 3. Presupuestos cerrados por mes y plata */}
          <section className={TARJETA}>
            <h2 className="text-xl text-stone-900">Presupuestos cerrados y precio</h2>
            <p className="mb-4 mt-1 font-manrope text-sm text-stone-600">
              Solo los presupuestos que salieron de una cotización de la web (convertidos o emparejados). Los que se cerraron por mensaje, Instagram o Facebook no entran. Por mes de creación. Cerrado = confirmado, entregado o devuelto. El monto es lo cargado en el presupuesto (artículos más flete).
            </p>
            <Leyenda items={[{ color: 'bg-emerald-600', texto: 'Cerrados' }, { color: 'bg-red-300', texto: 'Cancelados' }, { color: 'bg-amber-300', texto: 'Siguen abiertos' }]} />
            {presupuestos.length === 0 && <p className="font-manrope text-sm text-stone-600">Todavía no hay presupuestos de cotizaciones web.</p>}
            <ul className="space-y-5">
              {presupuestos.map((m) => (
                <li key={m.clave}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 font-manrope">
                    <span className="text-sm font-semibold capitalize text-stone-900">{nombreDeClave(m.clave)}</span>
                    <span className="text-sm text-stone-700">
                      <strong className="text-stone-900">{m.cerrados}</strong> de {m.total} · <strong className="text-emerald-700">{m.porcentaje}%</strong>
                    </span>
                  </div>
                  <BarraApilada cerradas={m.cerrados} perdidas={m.cancelados} abiertas={m.abiertos} maximo={maxPresupuestos} />
                  <div className="mt-2 grid grid-cols-2 gap-2 font-manrope">
                    <div className="rounded-xl bg-emerald-50 p-2.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">Monto promedio de los cerrados</p>
                      <p className="text-base font-bold tabular-nums text-emerald-900">{m.promedioCerrados === null ? '—' : plata(m.promedioCerrados)}</p>
                    </div>
                    <div className="rounded-xl bg-stone-50 p-2.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">Monto promedio de los no cerrados</p>
                      <p className="text-base font-bold tabular-nums text-stone-800">{m.promedioNoCerrados === null ? '—' : plata(m.promedioNoCerrados)}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-4 rounded-xl bg-stone-50 p-3 font-manrope text-xs leading-relaxed text-stone-600">
              Si los presupuestos que no se cierran son sistemáticamente más caros que los que sí, puede ser una señal de precio alto. Los números no dicen por qué se pierde un presupuesto: eso hay que preguntarlo a los clientes.
            </p>
            {onIrAPrecios && (
              <button type="button" onClick={onIrAPrecios} className={`${BTN_SECUNDARIO} mt-4`}>
                <Trophy size={16} /> Ver el precio ganador de cada artículo
              </button>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
