'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, MapPin, MessageCircle, PartyPopper, Phone, RefreshCw, Trash2, Users } from 'lucide-react';
import { mensajeError } from '@/lib/gestion/tipos';
import { supabase } from '@/lib/supabase';
import { linkWhatsappCliente } from '@/lib/phone';
import { formatearFecha } from '@/lib/services/whatsappService';
import { Aviso, BTN_PELIGRO_SUAVE, BTN_PRIMARIO, BTN_SECUNDARIO, CAMPO, TARJETA } from './estilos';
import {
  aTextoFecha,
  conteoPorMes,
  desdeTextoFecha,
  enRango,
  etiquetaPeriodo,
  fechaHoraArgentina,
  inicioMes,
  moverPeriodo,
  nombreMes,
  rangoPeriodo,
  type ModoPeriodo,
} from '@/lib/gestion/periodos';
import { Encabezado, Mensaje } from './ui';

interface FilaCotizacion {
  id: string;
  codigo: string | null;
  nombre: string;
  telefono: string | null;
  whatsapp: string | null;
  fecha_evento: string;
  tipo_evento: string;
  cantidad_invitados: number;
  ubicacion: string | null;
  mobiliario_solicitado: string[] | null;
  items: Record<string, string[]> | null;
  mensaje: string | null;
  estado: string;
  created_at: string;
}

const ESTADOS = ['pendiente', 'contactado', 'confirmado', 'cancelado'];

const MODOS: { valor: ModoPeriodo; texto: string }[] = [
  { valor: 'todo', texto: 'Todas' },
  { valor: 'mes', texto: 'Por mes' },
  { valor: 'semana', texto: 'Por semana' },
  { valor: 'dia', texto: 'Por día' },
];

const COLOR_ESTADO: Record<string, string> = {
  pendiente: 'bg-amber-100 text-amber-800',
  contactado: 'bg-sky-100 text-sky-800',
  confirmado: 'bg-emerald-100 text-emerald-800',
  cancelado: 'bg-stone-200 text-stone-600',
};

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Crea cliente (canal web, vinculado a la cotización) y evento en estado presupuesto.
 * Los artículos pedidos que coinciden con el inventario se agregan en cantidad 0:
 * la cantidad y el precio los pone la operadora (no se infieren).
 * Si la cotización ya se convirtió, devuelve el evento existente.
 */
async function convertirEnEvento(f: FilaCotizacion): Promise<{ id?: string; error?: string }> {
  const previo = await supabase.from('clientes').select('id, eventos(id)').eq('lead_id', f.id).limit(1).maybeSingle();
  const eventosPrevios = (previo.data as { id: string; eventos: { id: string }[] } | null)?.eventos;
  if (eventosPrevios?.length) return { id: eventosPrevios[0].id };

  let clienteId = (previo.data as { id: string } | null)?.id;
  if (!clienteId) {
    const c = await supabase
      .from('clientes')
      .insert({ nombre_apellido: f.nombre, telefono: f.telefono || f.whatsapp || null, canal_origen: 'web', lead_id: f.id })
      .select('id')
      .single();
    if (c.error || !c.data) return { error: mensajeError(c.error, 'No se pudo crear el cliente.') };
    clienteId = c.data.id;
  }

  const pedidos = f.items ? Object.values(f.items).flat() : f.mobiliario_solicitado ?? [];
  const notas = [
    pedidos.length ? `Pedido desde la web: ${pedidos.join(', ')}.` : '',
    f.mensaje ? `Mensaje: “${f.mensaje}”` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const ev = await supabase
    .from('eventos')
    .insert({
      cliente_id: clienteId,
      fecha_evento: f.fecha_evento,
      fecha_entrega: f.fecha_evento,
      fecha_devolucion: f.fecha_evento,
      lugar: f.ubicacion,
      tipo_evento: f.tipo_evento,
      cantidad_personas: f.cantidad_invitados > 0 ? f.cantidad_invitados : null,
      notas: notas || null,
    })
    .select('id')
    .single();
  if (ev.error || !ev.data) return { error: mensajeError(ev.error, 'No se pudo crear el evento.') };

  if (pedidos.length) {
    const { data: items } = await supabase.from('items').select('id, nombre, alias').eq('activo', true);
    const buscados = new Set(pedidos.map(normalizar));
    const coinciden = ((items as { id: string; nombre: string; alias: string[] }[]) ?? []).filter(
      (i) => buscados.has(normalizar(i.nombre)) || i.alias.some((a) => buscados.has(normalizar(a))),
    );
    if (coinciden.length) {
      await supabase.from('evento_lineas').insert(coinciden.map((i) => ({ evento_id: ev.data.id, item_id: i.id })));
    }
  }
  return { id: ev.data.id };
}

export default function CotizacionesAdmin({
  puedeConvertir = false,
  puedeEliminar = true,
  onEventoCreado,
}: {
  puedeConvertir?: boolean;
  puedeEliminar?: boolean;
  onEventoCreado?: (id: string) => void;
}) {
  const [convirtiendo, setConvirtiendo] = useState<string | null>(null);
  const [filas, setFilas] = useState<FilaCotizacion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [filtro, setFiltro] = useState('todas');
  const [modo, setModo] = useState<ModoPeriodo>('todo');
  const [ancla, setAncla] = useState<Date>(() => new Date());
  const [aviso, setAviso] = useState<Aviso | null>(null);

  const [actualizando, setActualizando] = useState(false);
  const [ultima, setUltima] = useState<Date | null>(null);

  const cargar = useCallback(async (primera = false) => {
    if (primera) setCargando(true);
    else setActualizando(true);
    const { data, error } = await supabase
      .from('cotizaciones')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(3000);
    if (error) setAviso({ tipo: 'error', texto: 'No se pudieron cargar las cotizaciones.' });
    else {
      setFilas((data as FilaCotizacion[]) ?? []);
      setUltima(new Date());
      setAviso(null);
    }
    setCargando(false);
    setActualizando(false);
  }, []);

  // Carga inicial y actualización automática: cada 20 segundos y al volver a esta pantalla
  useEffect(() => {
    cargar(true);
    const intervalo = setInterval(() => {
      if (document.visibilityState === 'visible') cargar();
    }, 20000);
    const alVolver = () => {
      if (document.visibilityState === 'visible') cargar();
    };
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('focus', alVolver);
    return () => {
      clearInterval(intervalo);
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('focus', alVolver);
    };
  }, [cargar]);

  const cambiarEstado = async (id: string, estado: string) => {
    const { error } = await supabase.from('cotizaciones').update({ estado }).eq('id', id);
    if (error) {
      setAviso({ tipo: 'error', texto: 'No se pudo cambiar el estado.' });
      return;
    }
    setFilas((prev) => prev.map((f) => (f.id === id ? { ...f, estado } : f)));
  };

  const eliminar = async (id: string) => {
    if (!window.confirm('¿Eliminar esta cotización? No se puede deshacer.')) return;
    const { error } = await supabase.from('cotizaciones').delete().eq('id', id);
    if (error) setAviso({ tipo: 'error', texto: 'No se pudo eliminar.' });
    else setFilas((prev) => prev.filter((f) => f.id !== id));
  };

  // Primero se recorta por período (día, semana o mes) y sobre eso se aplica el filtro de estado
  const rango = rangoPeriodo(modo, ancla);
  const delPeriodo = filas.filter((f) => enRango(new Date(f.created_at), rango));
  const visibles = filtro === 'todas' ? delPeriodo : delPeriodo.filter((f) => f.estado === filtro);
  const porMes = conteoPorMes(filas.map((f) => new Date(f.created_at)));
  const mesActivo = modo === 'mes' ? inicioMes(ancla).getTime() : null;

  const elegirMes = (mes: Date) => {
    setModo('mes');
    setAncla(mes);
  };

  return (
    <div>
      <Encabezado
        titulo="Cotizaciones"
        descripcion={`Las consultas que llegan desde la web. Se actualiza solo cada pocos segundos${ultima ? ` · última vez: ${ultima.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}` : ''}.`}
        accion={
          <button type="button" onClick={() => cargar()} disabled={actualizando} className={BTN_SECUNDARIO}>
            <RefreshCw size={16} className={actualizando ? 'animate-spin' : ''} /> {actualizando ? 'Actualizando…' : 'Actualizar'}
          </button>
        }
      />

      {/* Período: ver las cotizaciones de un día, una semana o un mes, y cuántas hubo en cada mes */}
      <div className={`${TARJETA} mb-5`}>
        <div className="flex flex-wrap gap-2">
          {MODOS.map((m) => (
            <button
              key={m.valor}
              type="button"
              onClick={() => {
                setModo(m.valor);

              }}
              className={`min-h-[44px] rounded-full px-4 font-manrope text-sm font-semibold transition-colors ${
                modo === m.valor ? 'bg-stone-900 text-white' : 'bg-white text-stone-700 border border-stone-300 hover:bg-stone-50'
              }`}
            >
              {m.texto}
            </button>
          ))}
        </div>

        {modo !== 'todo' && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" aria-label="Período anterior" onClick={() => setAncla(moverPeriodo(modo, ancla, -1))} className={`${BTN_SECUNDARIO} min-h-[44px] px-3`}>
              <ChevronLeft size={18} />
            </button>
            <div className="min-w-0 flex-1 text-center">
              <p className="font-playfair text-lg font-bold capitalize text-stone-900">{etiquetaPeriodo(modo, ancla)}</p>
            </div>
            <button type="button" aria-label="Período siguiente" onClick={() => setAncla(moverPeriodo(modo, ancla, 1))} className={`${BTN_SECUNDARIO} min-h-[44px] px-3`}>
              <ChevronRight size={18} />
            </button>
            <input
              type={modo === 'mes' ? 'month' : 'date'}
              aria-label={modo === 'mes' ? 'Elegir mes' : 'Elegir fecha'}
              value={modo === 'mes' ? aTextoFecha(ancla).slice(0, 7) : aTextoFecha(ancla)}
              onChange={(e) => {
                const d = desdeTextoFecha(modo === 'mes' ? `${e.target.value}-01` : e.target.value);
                if (d) setAncla(d);
              }}
              className={`${CAMPO} sm:w-auto`}
            />
            <button type="button" onClick={() => setAncla(new Date())} className={`${BTN_SECUNDARIO} min-h-[44px]`}>
              {modo === 'mes' ? 'Este mes' : modo === 'semana' ? 'Esta semana' : 'Hoy'}
            </button>
          </div>
        )}

        <p className="mt-4 font-manrope text-sm text-stone-700">
          <strong className="text-stone-900">{delPeriodo.length}</strong> {delPeriodo.length === 1 ? 'cotización' : 'cotizaciones'}
          {modo === 'todo' ? ' en total' : ' en este período'}
        </p>

        {porMes.length > 0 && (
          <div className="mt-3">
            <p className="mb-2 font-manrope text-xs font-bold uppercase tracking-wider text-stone-500">Cuántas hubo en cada mes</p>
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {porMes.map((m) => {
                const activo = mesActivo === m.mes.getTime();
                return (
                  <button
                    key={m.clave}
                    type="button"
                    onClick={() => elegirMes(m.mes)}
                    className={`shrink-0 rounded-lg border px-3 py-2 text-left font-manrope transition-colors ${
                      activo ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-50'
                    }`}
                  >
                    <span className="block text-xs capitalize">{nombreMes(m.mes)}</span>
                    <span className="block text-lg font-bold leading-tight">{m.cantidad}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {['todas', ...ESTADOS].map((e) => {
          const cantidad = e === 'todas' ? delPeriodo.length : delPeriodo.filter((f) => f.estado === e).length;
          const activo = filtro === e;
          return (
            <button
              key={e}
              type="button"
              onClick={() => setFiltro(e)}
              className={`shrink-0 min-h-[44px] rounded-full px-4 font-manrope text-sm font-semibold capitalize transition-colors ${
                activo ? 'bg-stone-900 text-white' : 'bg-white text-stone-700 border border-stone-300 hover:bg-stone-50'
              }`}
            >
              {e} <span className={activo ? 'text-white/70' : 'text-stone-400'}>{cantidad}</span>
            </button>
          );
        })}
      </div>

      <div className="mb-4">
        <Mensaje aviso={aviso} />
      </div>
      {cargando && <p className="font-manrope text-sm text-stone-600">Cargando…</p>}
      {!cargando && visibles.length === 0 && (
        <div className={`${TARJETA} text-center font-manrope text-sm text-stone-600`}>{modo === 'todo' ? 'No hay cotizaciones para mostrar.' : 'No hay cotizaciones en este período.'}</div>
      )}

      <div className="space-y-4">
        {visibles.map((f) => {
          const tel = f.telefono || f.whatsapp || '';
          const grupos = f.items ?? (f.mobiliario_solicitado?.length ? { Artículos: f.mobiliario_solicitado } : {});
          return (
            <article key={f.id} className={TARJETA}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-playfair text-xl font-bold text-stone-900 break-words">{f.nombre}</h3>
                  <p className="font-manrope text-xs text-stone-500 mt-0.5">
                    #{f.codigo || f.id.slice(0, 6).toUpperCase()} · recibida {fechaHoraArgentina(f.created_at)}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold capitalize ${COLOR_ESTADO[f.estado] ?? 'bg-stone-200 text-stone-700'}`}>
                  {f.estado}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2 rounded-xl bg-stone-50 p-3 font-manrope text-sm text-stone-800 sm:grid-cols-2">
                <p><strong>{f.tipo_evento}</strong> · {formatearFecha(f.fecha_evento)}</p>
                <p className="flex items-center gap-1.5"><Users size={15} className="text-stone-500" /> {f.cantidad_invitados} invitados</p>
                <p className="flex items-center gap-1.5 sm:col-span-2"><MapPin size={15} className="text-stone-500 shrink-0" /> {f.ubicacion || '—'}</p>
                <p className="flex items-center gap-1.5 sm:col-span-2"><Phone size={15} className="text-stone-500" /> {tel || '—'}</p>
              </div>

              {Object.keys(grupos).length > 0 && (
                <div className="mt-4 space-y-1 font-manrope text-sm">
                  {Object.entries(grupos).map(([cat, lista]) => (
                    <p key={cat} className="text-stone-800">
                      <strong className="text-stone-900">{cat}:</strong> {lista.join(', ')}
                    </p>
                  ))}
                </div>
              )}
              {f.mensaje && <p className="mt-3 rounded-lg border-l-4 border-amber-300 bg-amber-50 p-3 font-manrope text-sm italic text-stone-700">“{f.mensaje}”</p>}

              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
                <select
                  aria-label="Estado de la cotización"
                  value={f.estado}
                  onChange={(e) => cambiarEstado(f.id, e.target.value)}
                  className="min-h-[56px] rounded-lg border-2 border-stone-300 bg-white px-4 font-manrope text-base font-semibold capitalize text-stone-800 sm:min-h-[48px] sm:w-48"
                >
                  {ESTADOS.map((e) => <option key={e} value={e}>{e}</option>)}
                </select>
                {tel && (
                  <>
                    <a
                      href={linkWhatsappCliente(tel)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${BTN_PRIMARIO} min-h-[52px] sm:min-h-[44px]`}
                    >
                      <MessageCircle size={18} /> Abrir chat de WhatsApp
                    </a>
                  </>
                )}
                {puedeConvertir && onEventoCreado && (
                  <button
                    type="button"
                    disabled={convirtiendo === f.id}
                    onClick={async () => {
                      setConvirtiendo(f.id);
                      const r = await convertirEnEvento(f);
                      setConvirtiendo(null);
                      if (r.error || !r.id) setAviso({ tipo: 'error', texto: r.error ?? 'No se pudo convertir.' });
                      else onEventoCreado(r.id);
                    }}
                    className={`${BTN_SECUNDARIO} min-h-[52px] sm:min-h-[44px]`}
                  >
                    <PartyPopper size={18} /> {convirtiendo === f.id ? 'Creando…' : 'Convertir en evento'}
                  </button>
                )}
                {puedeEliminar && (
                  <button type="button" onClick={() => eliminar(f.id)} className={`${BTN_PELIGRO_SUAVE} sm:ml-auto`}>
                    <Trash2 size={16} /> Eliminar
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
