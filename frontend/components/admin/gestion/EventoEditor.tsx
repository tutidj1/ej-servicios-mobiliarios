'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeft, FileDown, Lock, MessageCircle, Plus, Send, Sparkles, Trash2, Unlock, X, Undo2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { linkWhatsappCliente } from '@/lib/phone';
import {
  ESTADOS_EVENTO,
  ESTADOS_QUE_RESERVAN,
  type EstadoEvento,
  faltantesParaDocumento,
  fechaLarga,
  hoyArgentina,
  pesos,
  repartirCantidad,
  resultadoEvento,
  sugerirCantidad,
  fechaCorta,
} from '@/lib/gestion/calculos';
import {
  COLOR_ESTADO_EVENTO,
  type Cliente,
  type Configuracion,
  type Costo,
  type Evento,
  type FilaDisponibilidad,
  type Item,
  type Linea,
  MEDIOS_PAGO,
  type MedioPago,
  type Pago,
  TIPOS_COSTO,
  TIPOS_PAGO,
  type TipoCosto,
  type TipoPago,
  leerMonto,
  mensajeError,
  mostrarMonto,
  mostrarStock,
} from '@/lib/gestion/tipos';
import { AYUDA, type Aviso, BTN_OSCURO, BTN_PELIGRO_SUAVE, BTN_PRIMARIO, BTN_SECUNDARIO, CAMPO, ETIQUETA, TARJETA } from '../estilos';
import { Mensaje } from '../ui';
import { type BorradorCliente, FormCliente, guardarCliente } from './ClientesAdmin';
import { CampoFecha, CampoRango } from './Calendarios';
import { type Locador, cargarLogo, generarContratoPdf, nombreArchivoContrato } from '@/lib/gestion/contratoPdf';
import { compartirArchivo, descargarArchivo, totalPresupuesto } from '@/lib/gestion/presupuestoPdf';
import { useBloqueoScroll, useVisualViewport } from '@/lib/useMovil';
import { sincronizarCatalogo } from '@/lib/gestion/sincronizarCatalogo';

/** Línea en edición: los montos se guardan como texto mientras la persona escribe. */
interface LineaEdicion extends Linea {
  precioTexto: string;
  costoSubTexto: string;
}

interface Disponible {
  /** Mínimo libre en todo el rango (sin contar este evento). */
  libre: number;
  /** Máximo pedido por otros presupuestos (no confirmados) en algún día del rango. */
  tentativo: number;
}

const SIGUIENTE: Partial<Record<EstadoEvento, { estado: EstadoEvento; texto: string }>> = {
  presupuesto: { estado: 'confirmado', texto: 'Confirmar evento' },
  confirmado: { estado: 'entregado', texto: 'Marcar como entregado' },
  entregado: { estado: 'devuelto', texto: 'Marcar como devuelto' },
};

// Para deshacer un toque por error
const ANTERIOR: Partial<Record<EstadoEvento, EstadoEvento>> = {
  confirmado: 'presupuesto',
  entregado: 'confirmado',
  devuelto: 'entregado',
};

const CELDA = 'w-full min-h-[44px] rounded-lg border border-stone-300 bg-white px-3 text-base font-manrope tabular-nums outline-none focus:border-stone-900';

/** Artículo interno donde se guarda la parte del total que no tiene el detalle de precios (ver "Total acordado"). */
export const ARTICULO_TOTAL_ACORDADO = 'Total acordado (sin detalle de precios)';

function aLineaEdicion(l: Linea): LineaEdicion {
  return { ...l, precioTexto: mostrarMonto(l.precio_unitario), costoSubTexto: mostrarMonto(l.costo_subalquiler_unitario) };
}

// Evita repetir la revisión del catálogo cada vez que se abre un evento
let catalogoSincronizado = false;

export default function EventoEditor({ id, esAdmin, onVolver }: { id: string; esAdmin: boolean; onVolver: () => void }) {
  const [evento, setEvento] = useState<Evento | null>(null);
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [lineas, setLineas] = useState<LineaEdicion[]>([]);
  const [costos, setCostos] = useState<Costo[]>([]);
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [config, setConfig] = useState<Configuracion>({ personas_por_mesa: 10, mostrar_ultimo_precio: false });
  const [ultimoPrecio, setUltimoPrecio] = useState<Record<string, number>>({});
  const [disp, setDisp] = useState<Record<string, Disponible>>({});
  const [fleteTexto, setFleteTexto] = useState('');
  const [totalTexto, setTotalTexto] = useState('');
  const [cambios, setCambios] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [editandoCliente, setEditandoCliente] = useState<BorradorCliente | null>(null);
  const [pestana, setPestana] = useState<'datos' | 'articulos' | 'dinero'>('datos');
  const [generando, setGenerando] = useState(false);
  const [contratoPanel, setContratoPanel] = useState<{ accion: 'descargar' | 'enviar'; sena: string; dni: string; locador: Locador } | null>(null);
  const [locador, setLocador] = useState<Locador>({ nombre: '', dni: '', telefono: '' });
  const [locadorGuardable, setLocadorGuardable] = useState(true);
  const [asistente, setAsistente] = useState<{ item: Item; cantidad: number; marcado: boolean }[] | null>(null);

  // Con el panel del contrato abierto: la página de atrás queda quieta y el panel se ajusta a lo que
  // se ve de la pantalla (en el celular, el teclado tapa la mitad de abajo).
  useBloqueoScroll(!!contratoPanel);
  const areaVisible = useVisualViewport(!!contratoPanel);

  const cerrado = !!evento?.cerrado_en;
  const bloqueado = cerrado && !esAdmin;
  const itemPorId = useMemo(() => Object.fromEntries(items.map((i) => [i.id, i])), [items]);

  const cargar = useCallback(async () => {
    // Primera vez que se abre un evento: se completan los artículos con lo nuevo del catálogo
    if (!catalogoSincronizado) {
      catalogoSincronizado = true;
      await sincronizarCatalogo(supabase);
    }
    const [ev, ln, co, pa, it, cf] = await Promise.all([
      supabase.from('eventos').select('*, clientes(*)').eq('id', id).single(),
      supabase.from('evento_lineas').select('*').eq('evento_id', id),
      supabase.from('evento_costos').select('*').eq('evento_id', id).order('fecha'),
      supabase.from('pagos').select('*').eq('evento_id', id).order('fecha'),
      supabase.from('items').select('*').order('orden_contrato', { nullsFirst: false }).order('nombre'),
      supabase.from('configuracion').select('personas_por_mesa, mostrar_ultimo_precio').eq('id', 1).maybeSingle(),
    ]);
    const error = ev.error || ln.error || co.error || pa.error || it.error;
    if (error || !ev.data) {
      setAviso({ tipo: 'error', texto: mensajeError(error, 'No se pudo abrir el evento.') });
      setCargando(false);
      return;
    }
    const { clientes, ...resto } = ev.data as Evento & { clientes: Cliente };
    setEvento(resto);
    setCliente(clientes);
    setFleteTexto(mostrarMonto(resto.flete_cobrado));
    setItems((it.data as Item[]) ?? []);
    const todosItems = (it.data as Item[]) ?? [];
    const idAjuste = todosItems.find((i) => i.nombre === ARTICULO_TOTAL_ACORDADO)?.id;
    const filasDb = (ln.data as Linea[]) ?? [];
    const filaAjuste = idAjuste ? filasDb.find((l) => l.item_id === idAjuste) : undefined;
    const detalle = filasDb.filter((l) => l !== filaAjuste);
    setLineas(detalle.map(aLineaEdicion));
    // Si el evento ya tenía un total acordado, se muestra el total completo (detalle + ajuste)
    const sumaDetalle = detalle.reduce((t, l) => t + l.cantidad_total * Number(l.precio_unitario ?? 0), 0);
    setTotalTexto(filaAjuste ? mostrarMonto(Math.round((sumaDetalle + Number(filaAjuste.precio_unitario ?? 0)) * 100) / 100) : '');
    setCostos((co.data as Costo[]) ?? []);
    setPagos((pa.data as Pago[]) ?? []);
    if (cf.data) setConfig(cf.data as Configuracion);
    setCambios(false);
    setCargando(false);
  }, [id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  // Datos del locador para el contrato (viven en la base, no en el código)
  useEffect(() => {
    supabase
      .from('configuracion')
      .select('locador_nombre, locador_dni, locador_telefono')
      .eq('id', 1)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) {
          setLocadorGuardable(false); // todavía no se aplicó la actualización 0012 de la base
          return;
        }
        if (data) setLocador({ nombre: data.locador_nombre ?? '', dni: data.locador_dni ?? '', telefono: data.locador_telefono ?? '' });
      });
  }, []);

  // Último precio usado por artículo (solo si está activado en configuración; es una sugerencia en gris)
  useEffect(() => {
    if (!config.mostrar_ultimo_precio) return;
    supabase
      .from('evento_lineas')
      .select('item_id, precio_unitario, updated_at')
      .neq('evento_id', id)
      .not('precio_unitario', 'is', null)
      .gt('precio_unitario', 0)
      .order('updated_at', { ascending: false })
      .limit(500)
      .then(({ data }) => {
        const mapa: Record<string, number> = {};
        for (const f of (data as { item_id: string; precio_unitario: number }[]) ?? []) {
          if (!(f.item_id in mapa)) mapa[f.item_id] = Number(f.precio_unitario);
        }
        setUltimoPrecio(mapa);
      });
  }, [config.mostrar_ultimo_precio, id]);

  // Stock libre en el rango de fechas (se recalcula si cambian las fechas)
  const desde = evento?.fecha_entrega;
  const hasta = evento?.fecha_devolucion;
  useEffect(() => {
    if (!desde || !hasta || desde > hasta || items.length === 0) return;
    const t = setTimeout(async () => {
      const { data, error } = await supabase.rpc('disponibilidad', {
        p_items: items.map((i) => i.id),
        p_desde: desde,
        p_hasta: hasta,
        p_excluir_evento: id,
      });
      if (error) return;
      const res: Record<string, Disponible> = {};
      for (const f of (data as FilaDisponibilidad[]) ?? []) {
        const actual = res[f.item_id];
        const libreDia = f.disponible ?? Infinity; // sin límite
        res[f.item_id] = {
          libre: actual ? Math.min(actual.libre, libreDia) : libreDia,
          tentativo: actual ? Math.max(actual.tentativo, f.tentativo) : f.tentativo,
        };
      }
      setDisp(res);
    }, 300);
    return () => clearTimeout(t);
  }, [desde, hasta, items, id]);

  // Infinity = artículo sin límite de stock (todo cuenta como propio)
  const libreDe = (itemId: string): number => {
    if (disp[itemId]) return disp[itemId].libre;
    const stock = itemPorId[itemId]?.stock_total;
    return stock === null || stock === undefined ? Infinity : stock;
  };

  // ------------------------------------------------------------------ edición
  const cambiarEvento = (cambio: Partial<Evento>) => {
    setEvento((e) => (e ? { ...e, ...cambio } : e));
    setCambios(true);
  };

  const cambiarLinea = (itemId: string, cambio: Partial<LineaEdicion>) => {
    setLineas((prev) => prev.map((l) => (l.item_id === itemId ? { ...l, ...cambio } : l)));
    setCambios(true);
  };

  const cambiarTotal = (itemId: string, texto: string) => {
    const total = Number(texto.replace(/\D/g, '') || 0);
    const r = repartirCantidad(total, libreDe(itemId));
    cambiarLinea(itemId, { cantidad_total: total, cantidad_propia: r.propia, cantidad_subalquilada: r.subalquilada });
  };

  // Subalquilar más de lo necesario se permite (por ejemplo, para no mover stock propio); menos, no.
  const cambiarSubalquiladas = (l: LineaEdicion, texto: string) => {
    const minimo = Math.max(0, l.cantidad_total - Math.max(0, libreDe(l.item_id)));
    const sub = Math.min(l.cantidad_total, Math.max(minimo, Number(texto.replace(/\D/g, '') || 0)));
    cambiarLinea(l.item_id, { cantidad_subalquilada: sub, cantidad_propia: l.cantidad_total - sub });
  };

  const agregarItem = (itemId: string, cantidad = 0) => {
    if (!itemId || lineas.some((l) => l.item_id === itemId)) return;
    const r = repartirCantidad(cantidad, libreDe(itemId));
    setLineas((prev) => [
      ...prev,
      aLineaEdicion({ item_id: itemId, cantidad_total: cantidad, cantidad_propia: r.propia, cantidad_subalquilada: r.subalquilada, precio_unitario: null, costo_subalquiler_unitario: null }),
    ]);
    setCambios(true);
  };

  const quitarLinea = (itemId: string) => {
    setLineas((prev) => prev.filter((l) => l.item_id !== itemId));
    setCambios(true);
  };

  const abrirAsistente = () => {
    const personas = evento?.cantidad_personas ?? 0;
    if (!personas) return setAviso({ tipo: 'error', texto: 'Cargá primero la cantidad de personas.' });
    const propuestas = items
      .filter((i) => i.activo && i.sugerencia !== 'ninguna')
      .map((i) => ({ item: i, cantidad: sugerirCantidad(i.sugerencia, personas, config.personas_por_mesa) ?? 0, marcado: true }))
      .filter((p) => p.cantidad > 0);
    setAsistente(propuestas);
  };

  const aplicarAsistente = () => {
    if (!asistente) return;
    for (const p of asistente.filter((a) => a.marcado)) {
      if (lineas.some((l) => l.item_id === p.item.id)) cambiarTotal(p.item.id, String(p.cantidad));
      else agregarItem(p.item.id, p.cantidad);
    }
    setAsistente(null);
  };

  // ------------------------------------------------------------------ guardar
  /** Valida montos escritos. Devuelve las líneas listas para la base o un error. */
  const prepararLineas = (): { filas?: Linea[]; error?: string } => {
    const filas: Linea[] = [];
    for (const l of lineas) {
      const nombre = itemPorId[l.item_id]?.nombre ?? 'un artículo';
      const precioEscrito = leerMonto(l.precioTexto);
      const precio = precioEscrito === null && !l.precioTexto.trim() && totalTexto.trim() ? 0 : precioEscrito;
      const costoSub = leerMonto(l.costoSubTexto);
      if (l.precioTexto.trim() && precio === null) return { error: `El precio de ${nombre} no es un número válido.` };
      if (l.costoSubTexto.trim() && costoSub === null) return { error: `El costo de subalquiler de ${nombre} no es un número válido.` };
      filas.push({
        evento_id: id,
        item_id: l.item_id,
        cantidad_total: l.cantidad_total,
        cantidad_propia: l.cantidad_propia,
        cantidad_subalquilada: l.cantidad_subalquilada,
        precio_unitario: precio,
        costo_subalquiler_unitario: costoSub,
      });
    }
    return { filas };
  };

  const avisarAjustes = (ajustes: { nombre: string; cantidad_subalquilada: number }[] | null) => {
    if (ajustes && ajustes.length > 0) {
      setAviso({
        tipo: 'error',
        texto: `Se ajustó por falta de stock: ${ajustes.map((a) => `${a.nombre} (se subalquilan ${a.cantidad_subalquilada})`).join(', ')}.`,
      });
      return true;
    }
    return false;
  };

  const guardar = async (): Promise<boolean> => {
    if (!evento) return false;
    setAviso(null);
    const { filas, error: errLineas } = prepararLineas();
    if (errLineas || !filas) {
      setAviso({ tipo: 'error', texto: errLineas! });
      return false;
    }
    const totalPedido = leerMonto(totalTexto);
    if (totalTexto.trim() && totalPedido === null) {
      setAviso({ tipo: 'error', texto: 'El total acordado no es un número válido.' });
      return false;
    }
    const sumaFilas = filas.reduce((t, f) => t + f.cantidad_total * Number(f.precio_unitario ?? 0), 0);
    if (totalPedido !== null && totalPedido < sumaFilas - 0.005) {
      setAviso({ tipo: 'error', texto: `El total acordado (${pesos(Math.round(totalPedido * 100))}) es menor que la suma de los precios (${pesos(Math.round(sumaFilas * 100))}). Corregí uno de los dos.` });
      return false;
    }
    const flete = leerMonto(fleteTexto);
    if (fleteTexto.trim() && flete === null) {
      setAviso({ tipo: 'error', texto: 'El flete cobrado no es un número válido.' });
      return false;
    }
    if (ESTADOS_QUE_RESERVAN.includes(evento.estado) || evento.estado === 'devuelto') {
      const sinPrecio = filas.filter((f) => f.cantidad_total > 0 && f.precio_unitario === null);
      if (sinPrecio.length) {
        setAviso({ tipo: 'error', texto: `El evento está ${evento.estado}: falta el precio de ${sinPrecio.map((f) => itemPorId[f.item_id]?.nombre).join(', ')}.` });
        return false;
      }
    }
    setGuardando(true);
    const { error: e1 } = await supabase
      .from('eventos')
      .update({
        lugar: evento.lugar?.trim() || null,
        tipo_evento: evento.tipo_evento?.trim() || null,
        cantidad_personas: evento.cantidad_personas || null,
        fecha_evento: evento.fecha_evento,
        fecha_entrega: evento.fecha_entrega,
        fecha_devolucion: evento.fecha_devolucion,
        flete_cobrado: flete ?? 0,
        notas: evento.notas?.trim() || null,
      })
      .eq('id', id);
    if (e1) {
      setGuardando(false);
      setAviso({ tipo: 'error', texto: mensajeError(e1, 'No se pudo guardar el evento.') });
      return false;
    }
    if (filas.length) {
      const { error: e2 } = await supabase.from('evento_lineas').upsert(filas, { onConflict: 'evento_id,item_id' });
      if (e2) {
        setGuardando(false);
        setAviso({ tipo: 'error', texto: mensajeError(e2, 'No se pudieron guardar los artículos.') });
        return false;
      }
    }
    const quedan = filas.map((f) => f.item_id);
    let borrar = supabase.from('evento_lineas').delete().eq('evento_id', id);
    if (quedan.length) borrar = borrar.not('item_id', 'in', `(${quedan.join(',')})`);
    const { error: e3 } = await borrar;
    if (e3) {
      setGuardando(false);
      setAviso({ tipo: 'error', texto: mensajeError(e3, 'No se pudieron quitar artículos.') });
      return false;
    }
    // Total acordado: la parte sin detalle se guarda como un renglón aparte (o se saca si ya no hace falta)
    const diferencia = totalPedido !== null ? Math.round((totalPedido - sumaFilas) * 100) / 100 : 0;
    let idAjuste = items.find((i) => i.nombre === ARTICULO_TOTAL_ACORDADO)?.id;
    if (diferencia > 0 && !idAjuste) {
      const { data: nuevo, error: eNuevo } = await supabase
        .from('items')
        .insert({ nombre: ARTICULO_TOTAL_ACORDADO, categoria: 'otros', stock_total: null, sugerencia: 'ninguna', alias: [] })
        .select('id')
        .single();
      if (eNuevo || !nuevo) {
        setGuardando(false);
        setAviso({ tipo: 'error', texto: mensajeError(eNuevo, 'No se pudo guardar el total acordado.') });
        return false;
      }
      idAjuste = nuevo.id;
    }
    if (idAjuste) {
      const { error: eAjuste } =
        diferencia > 0
          ? await supabase.from('evento_lineas').upsert(
              { evento_id: id, item_id: idAjuste, cantidad_total: 1, cantidad_propia: 1, cantidad_subalquilada: 0, precio_unitario: diferencia, costo_subalquiler_unitario: null },
              { onConflict: 'evento_id,item_id' },
            )
          : await supabase.from('evento_lineas').delete().eq('evento_id', id).eq('item_id', idAjuste);
      if (eAjuste) {
        setGuardando(false);
        setAviso({ tipo: 'error', texto: mensajeError(eAjuste, 'No se pudo guardar el total acordado.') });
        return false;
      }
    }
    let huboAjustes = false;
    if (ESTADOS_QUE_RESERVAN.includes(evento.estado)) {
      const { data } = await supabase.rpc('reservar_stock', { p_evento: id });
      huboAjustes = avisarAjustes(data);
    }
    setGuardando(false);
    await cargar();
    if (!huboAjustes) setAviso({ tipo: 'ok', texto: 'Guardado.' });
    return true;
  };

  const cambiarEstado = async (nuevo: EstadoEvento) => {
    if (!evento || nuevo === evento.estado) return;
    // Avanzar antes de la fecha suele ser un toque de más: se pregunta primero
    const avanza = ESTADOS_EVENTO.indexOf(nuevo) > ESTADOS_EVENTO.indexOf(evento.estado);
    const fecha = nuevo === 'entregado' ? evento.fecha_entrega : nuevo === 'devuelto' ? evento.fecha_devolucion : null;
    if (avanza && fecha && fecha > hoyArgentina() && !window.confirm(`La fecha de ${nuevo === 'entregado' ? 'entrega' : 'devolución'} es el ${fechaCorta(fecha)}, todavía no llegó. ¿Marcarlo igual como ${nuevo}?`)) return;
    if (cambios && !(await guardar())) return;
    setGuardando(true);
    const { data, error } = await supabase.rpc('cambiar_estado_evento', { p_evento: id, p_estado: nuevo });
    setGuardando(false);
    if (error) return setAviso({ tipo: 'error', texto: mensajeError(error, 'No se pudo cambiar el estado.') });
    await cargar();
    if (!avisarAjustes(data)) setAviso({ tipo: 'ok', texto: `Estado: ${nuevo}.` });
  };

  const cerrarEvento = async (cerrar: boolean) => {
    if (cerrar && !window.confirm('Al cerrar el evento, sus precios y costos quedan congelados. ¿Cerrar?')) return;
    const { error } = await supabase.from('eventos').update({ cerrado_en: cerrar ? new Date().toISOString() : null }).eq('id', id);
    if (error) return setAviso({ tipo: 'error', texto: mensajeError(error, 'No se pudo cambiar.') });
    await cargar();
  };

  const eliminarEvento = async () => {
    const extra = pagos.length ? ` Tiene ${pagos.length} ${pagos.length === 1 ? 'pago cargado' : 'pagos cargados'}.` : '';
    if (!window.confirm(`¿Eliminar este evento con sus artículos, costos y pagos?${extra} No se puede deshacer.`)) return;
    const { error } = await supabase.from('eventos').delete().eq('id', id);
    if (error) return setAviso({ tipo: 'error', texto: mensajeError(error, 'No se pudo eliminar.') });
    onVolver();
  };

  const volver = () => {
    if (cambios && !window.confirm('Hay cambios sin guardar. ¿Salir igual?')) return;
    onVolver();
  };

  // ------------------------------------------------------------------ cálculo en vivo
  const sumaPrecios = lineas.reduce((t, l) => t + l.cantidad_total * (leerMonto(l.precioTexto) ?? 0), 0);
  const totalAcordado = leerMonto(totalTexto);
  const ajusteTotal = totalAcordado !== null && totalAcordado > sumaPrecios ? Math.round((totalAcordado - sumaPrecios) * 100) / 100 : 0;
  const resultado = useMemo(
    () =>
      resultadoEvento({
        lineas: [
          ...lineas.map((l) => ({
            cantidad_total: l.cantidad_total,
            cantidad_subalquilada: l.cantidad_subalquilada,
            precio_unitario: leerMonto(l.precioTexto),
            costo_subalquiler_unitario: leerMonto(l.costoSubTexto),
          })),
          ...(ajusteTotal > 0 ? [{ cantidad_total: 1, cantidad_subalquilada: 0, precio_unitario: ajusteTotal, costo_subalquiler_unitario: null }] : []),
        ],
        fleteCobrado: leerMonto(fleteTexto),
        costos,
        pagos,
      }),
    [lineas, fleteTexto, costos, pagos, ajusteTotal],
  );

  if (cargando) return <p className="font-manrope text-sm text-stone-600">Cargando…</p>;
  if (!evento || !cliente) {
    return (
      <div className="space-y-4">
        <button type="button" onClick={onVolver} className={BTN_SECUNDARIO}><ArrowLeft size={18} /> Volver</button>
        <Mensaje aviso={aviso} />
      </div>
    );
  }

  const faltantes = faltantesParaDocumento({
    nombreLocatario: cliente.nombre_apellido,
    fechaEvento: evento.fecha_evento,
    fechaDevolucion: evento.fecha_devolucion,
    lineas: lineas.map((l) => ({
      nombre: itemPorId[l.item_id]?.nombre,
      cantidad_total: l.cantidad_total,
      cantidad_subalquilada: l.cantidad_subalquilada,
      precio_unitario: leerMonto(l.precioTexto) ?? (totalTexto.trim() ? 0 : null),
      costo_subalquiler_unitario: null,
    })),
  });
  const sinAgregar = items.filter((i) => i.activo && i.nombre !== ARTICULO_TOTAL_ACORDADO && !lineas.some((l) => l.item_id === i.id));

  // ---- Contrato en PDF (réplica de la plantilla del Drive). Pide la seña acordada y el DNI antes de armarlo.
  const abrirContrato = (accion: 'descargar' | 'enviar') => {
    let sena = pagos.filter((x) => x.tipo === 'seña').reduce((t, x) => t + Number(x.monto), 0);
    if (!sena && evento.notas) {
      const m = evento.notas.match(/Seña acordada:\s*(?:\d+%\s*=\s*)?\$\s*([\d.,]+)/);
      if (m) sena = leerMonto(m[1]) ?? 0;
    }
    setContratoPanel({ accion, sena: sena ? mostrarMonto(sena) : '', dni: cliente.dni ?? '', locador: { ...locador } });
  };

  const armarContrato = async (sena: number | null, dni: string, datosLocador: Locador) => {
    if (cambios && !(await guardar())) return null;
    if (faltantes.length) {
      setAviso({ tipo: 'error', texto: `Todavía no se puede armar el documento. ${faltantes.join(' ')}` });
      return null;
    }
    const dniLimpio = dni.trim() || null;
    if (dniLimpio !== (cliente.dni || null)) {
      const { error } = await supabase.from('clientes').update({ dni: dniLimpio }).eq('id', cliente.id);
      if (error) {
        setAviso({ tipo: 'error', texto: mensajeError(error, 'No se pudo guardar el DNI.') });
        return null;
      }
      setCliente({ ...cliente, dni: dniLimpio });
    }
    // Los datos del locador los guarda solo el administrador (la operadora los lee)
    const cambioLocador = datosLocador.nombre !== locador.nombre || datosLocador.dni !== locador.dni || datosLocador.telefono !== locador.telefono;
    if (cambioLocador && esAdmin && locadorGuardable) {
      const { error } = await supabase
        .from('configuracion')
        .update({ locador_nombre: datosLocador.nombre.trim() || null, locador_dni: datosLocador.dni.trim() || null, locador_telefono: datosLocador.telefono.trim() || null })
        .eq('id', 1);
      if (error) setAviso({ tipo: 'error', texto: 'No se pudieron guardar los datos del locador; el contrato igual los lleva.' });
      else setLocador({ ...datosLocador });
    }
    const cantidadDe = (itemId: string) => lineas.find((l) => l.item_id === itemId)?.cantidad_total ?? 0;
    const articulos = items
      .map((i) => ({ nombre: i.nombre, orden: i.orden_contrato, cantidad: cantidadDe(i.id) }))
      .filter((a) => a.orden !== null || a.cantidad > 0);
    const total = totalPresupuesto({
      lineas: [
        ...lineas.filter((l) => l.cantidad_total > 0).map((l) => ({ nombre: '', cantidad: l.cantidad_total, precio: leerMonto(l.precioTexto) ?? 0 })),
        ...(ajusteTotal > 0 ? [{ nombre: '', cantidad: 1, precio: ajusteTotal }] : []),
      ],
      fleteCobrado: leerMonto(fleteTexto) ?? 0,
    });
    const blob = await generarContratoPdf({
      locador: { nombre: datosLocador.nombre.trim(), dni: datosLocador.dni.trim(), telefono: datosLocador.telefono.trim() },
      locatario: { nombre: cliente.nombre_apellido, dni: dniLimpio, telefono: cliente.telefono },
      lugar: evento.lugar,
      // «a los … días del mes de …»: sale del día de inicio del alquiler que se eligió en el calendario
      emision: evento.fecha_evento,
      fechaDevolucion: evento.fecha_devolucion,
      articulos,
      fleteCobrado: leerMonto(fleteTexto) ?? 0,
      total,
      sena,
      logo: await cargarLogo(),
    });
    return { blob, archivo: nombreArchivoContrato(cliente.nombre_apellido, evento.fecha_evento) };
  };

  const confirmarContrato = async () => {
    if (!contratoPanel) return;
    const { accion, sena, dni, locador: datosLocador } = contratoPanel;
    if (sena.trim() && leerMonto(sena) === null) return setAviso({ tipo: 'error', texto: 'La seña no es un número válido.' });
    setGenerando(true);
    try {
      const r = await armarContrato(sena.trim() ? leerMonto(sena) : null, dni, datosLocador);
      if (r) {
        setContratoPanel(null);
        if (accion === 'descargar') {
          descargarArchivo(r.blob, r.archivo);
          setAviso({ tipo: 'ok', texto: 'Documento descargado.' });
        } else {
          const texto = `Hola ${cliente.nombre_apellido.split(' ')[0]}, te paso el presupuesto y contrato de alquiler para tu evento del ${fechaLarga(evento.fecha_evento).toLowerCase()}.`;
          if (!(await compartirArchivo(r.blob, r.archivo, texto))) {
            descargarArchivo(r.blob, r.archivo);
            if (cliente.telefono) window.open(`${linkWhatsappCliente(cliente.telefono)}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
            setAviso({ tipo: 'ok', texto: cliente.telefono ? 'Se descargó el PDF y se abrió el chat del cliente: adjuntalo ahí.' : 'Se descargó el PDF. El cliente no tiene teléfono cargado.' });
          }
        }
      }
    } catch {
      setAviso({ tipo: 'error', texto: 'No se pudo armar el PDF. Probá de nuevo.' });
    }
    setGenerando(false);
  };

  return (
    <div className="space-y-5 pb-44 md:pb-28">
      {contratoPanel && (
        <div
          className="fixed inset-x-0 top-0 bottom-0 z-50 flex items-end justify-center overflow-hidden overscroll-none bg-black/50 sm:items-center sm:p-4"
          style={areaVisible}
          onClick={() => setContratoPanel(null)}
        >
          {/*
            El panel nunca pasa lo que se ve de la pantalla: el título y los botones quedan quietos
            y solo se desliza el medio, así se llega a todos los campos sin quedarse trabado.
          */}
          <div
            className="flex max-h-full w-full max-w-md flex-col rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Datos del contrato"
          >
            <h2 className="shrink-0 px-5 pb-1 pt-5 font-playfair text-xl font-bold">Antes de armar el documento</h2>
            <div
              className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4"
              onFocusCapture={(e) => {
                const el = e.target as HTMLElement;
                if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return;
                // Con el teclado abierto, el campo que se toca sube al centro de la parte que se desliza
                window.setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 320);
              }}
            >
              {!bloqueado && (
                <div>
                  <p className={ETIQUETA}>Fechas del alquiler</p>
                  <CampoRango desde={evento.fecha_evento} hasta={evento.fecha_devolucion} onChange={(a, b) => cambiarEvento({ fecha_evento: a, fecha_entrega: a, fecha_devolucion: b })} />
                  <p className={AYUDA}>Tocá el día del evento y después el día de devolución. El día del evento es la fecha que dice arriba de todo en el contrato («a los … días del mes de …») y la devolución sale en la cláusula correspondiente.</p>
                </div>
              )}
              <div>
                <label className={ETIQUETA} htmlFor="ct-sena">Seña acordada ($)</label>
                <input id="ct-sena" className={CAMPO} inputMode="decimal" placeholder="Dejalo vacío si todavía no hay" value={contratoPanel.sena} onChange={(e) => setContratoPanel({ ...contratoPanel, sena: e.target.value })} />
                <p className={AYUDA}>Salen la seña y el saldo en el contrato. Si lo dejás vacío, quedan en blanco para completar a mano.</p>
              </div>
              <div>
                <label className={ETIQUETA} htmlFor="ct-dni">DNI del cliente</label>
                <input id="ct-dni" className={CAMPO} inputMode="numeric" value={contratoPanel.dni} onChange={(e) => setContratoPanel({ ...contratoPanel, dni: e.target.value })} />
                <p className={AYUDA}>Se guarda en la ficha del cliente. Si lo dejás vacío, queda en blanco.</p>
              </div>
              <details className="rounded-xl border border-stone-200 p-3" open={!locador.nombre || !locador.dni}>
                <summary className="cursor-pointer font-manrope text-sm font-semibold text-stone-800">
                  Datos de quien alquila (locador){!locador.nombre || !locador.dni ? ' · faltan' : ''}
                </summary>
                <div className="mt-3 space-y-3">
                  {(['nombre', 'dni', 'telefono'] as const).map((campo) => (
                    <div key={campo}>
                      <label className={ETIQUETA} htmlFor={`ct-loc-${campo}`}>{campo === 'nombre' ? 'Nombre y apellido' : campo === 'dni' ? 'DNI' : 'Teléfono'}</label>
                      <input
                        id={`ct-loc-${campo}`}
                        className={CAMPO}
                        value={contratoPanel.locador[campo]}
                        onChange={(e) => setContratoPanel({ ...contratoPanel, locador: { ...contratoPanel.locador, [campo]: e.target.value } })}
                      />
                    </div>
                  ))}
                  <p className={AYUDA}>
                    {!locadorGuardable
                      ? 'Estos datos salen en este contrato, pero todavía no se pueden guardar (falta aplicar la actualización 0012 de la base).'
                      : esAdmin
                        ? 'Se guardan una sola vez y se usan en todos los contratos. Si dejás algo vacío, queda en blanco.'
                        : 'Solo el administrador puede cambiarlos para siempre; acá salen solo en este contrato.'}
                  </p>
                </div>
              </details>
            </div>
            <div className="flex shrink-0 gap-2 border-t border-stone-200 bg-white p-4 pb-5 sm:rounded-b-2xl">
              <button type="button" disabled={generando} onClick={confirmarContrato} className={`${BTN_PRIMARIO} min-h-[52px] flex-1`}>{generando ? 'Armando…' : contratoPanel.accion === 'enviar' ? 'Armar y enviar' : 'Armar PDF'}</button>
              <button type="button" onClick={() => setContratoPanel(null)} className={BTN_SECUNDARIO}>Cancelar</button>
            </div>
          </div>
        </div>
      )}

      <button type="button" onClick={volver} className={BTN_SECUNDARIO}><ArrowLeft size={18} /> Volver a eventos</button>

      {/* Resumen siempre a la vista: quién, cuándo, cuánto y qué sigue */}
      <section className={`${TARJETA} space-y-4`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-playfair text-2xl font-bold text-stone-900 break-words">{cliente.nombre_apellido}</h1>
            <p className="font-manrope text-sm text-stone-600">
              {fechaLarga(evento.fecha_evento)}{evento.lugar ? ` · ${evento.lugar}` : ''}{evento.cantidad_personas ? ` · ${evento.cantidad_personas} personas` : ''}
            </p>
          </div>
          <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold capitalize ${COLOR_ESTADO_EVENTO[evento.estado]}`}>{evento.estado}</span>
        </div>
        <div className="grid gap-2 font-manrope sm:grid-cols-3 sm:text-center">
          {[['Total', resultado.ingresos], ['Cobrado', resultado.pagado], ['Falta cobrar', Math.max(0, resultado.saldo)]].map(([t, v]) => (
            <div key={t as string} className="flex items-center justify-between gap-3 rounded-xl bg-stone-50 px-3 py-2 sm:block sm:p-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">{t}</p>
              <p className="text-base font-bold tabular-nums text-stone-900">{pesos(v as number)}</p>
            </div>
          ))}
        </div>
        {SIGUIENTE[evento.estado] && !cerrado && (
          <button type="button" disabled={guardando} onClick={() => cambiarEstado(SIGUIENTE[evento.estado]!.estado)} className={`${BTN_PRIMARIO} min-h-[56px] w-full text-base`}>
            {SIGUIENTE[evento.estado]!.texto}
          </button>
        )}
        {ANTERIOR[evento.estado] && !cerrado && (
          <button type="button" disabled={guardando} onClick={() => cambiarEstado(ANTERIOR[evento.estado]!)} className={`${BTN_SECUNDARIO} min-h-[48px] w-full`}>
            <Undo2 size={18} />
            {evento.estado === 'devuelto' ? 'Devuelto · tocá para volver a entregado' : `Deshacer: volver a ${ANTERIOR[evento.estado]}`}
          </button>
        )}
        {evento.estado !== 'cancelado' && (
          <div className="space-y-2">
            <p className="font-manrope text-[11px] font-semibold uppercase tracking-wide text-stone-500">Documento para el cliente</p>
            {[
              { nombre: 'Presupuesto y contrato', descargar: () => abrirContrato('descargar'), enviar: () => abrirContrato('enviar') },
            ].map((doc) => (
              <div key={doc.nombre} className="grid grid-cols-2 items-center gap-2 sm:grid-cols-[1fr_auto_auto]">
                <span className="col-span-2 font-manrope text-sm font-semibold text-stone-800 sm:col-span-1">{doc.nombre}</span>
                <button type="button" disabled={generando} onClick={doc.descargar} className={`${BTN_SECUNDARIO} min-h-[48px]`} aria-label={`Descargar ${doc.nombre} en PDF`}>
                  <FileDown size={18} /> {generando ? '…' : 'PDF'}
                </button>
                <button type="button" disabled={generando} onClick={doc.enviar} className={`${BTN_SECUNDARIO} min-h-[48px]`} aria-label={`Enviar ${doc.nombre} al cliente`}>
                  <Send size={18} /> Enviar
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <div role="tablist" className="grid grid-cols-3 gap-1 rounded-xl bg-white p-1 shadow-sm ring-1 ring-stone-200">
        {([['datos', 'Datos'], ['articulos', `Artículos${lineas.length ? ` (${lineas.length})` : ''}`], ['dinero', 'Dinero']] as const).map(([k, texto]) => (
          <button key={k} type="button" role="tab" aria-selected={pestana === k} onClick={() => setPestana(k)} className={`min-h-[48px] rounded-lg font-manrope text-sm font-semibold ${pestana === k ? 'bg-stone-900 text-white' : 'text-stone-700'}`}>
            {texto}
          </button>
        ))}
      </div>

      {cerrado && (
        <p className="flex items-center gap-2 rounded-lg border border-stone-300 bg-stone-100 p-3 font-manrope text-sm text-stone-700">
          <Lock size={16} /> Evento cerrado: precios y costos congelados.
          {esAdmin && <button type="button" className="ml-auto font-semibold underline" onClick={() => cerrarEvento(false)}>Reabrir</button>}
        </p>
      )}

      <div hidden={pestana !== 'datos'} className="space-y-5">
      {/* ------------------------------------------------ Cliente */}
      <section className={TARJETA}>
        {editandoCliente ? (
          <div className="space-y-4">
            <FormCliente valor={editandoCliente} onChange={setEditandoCliente} />
            <div className="flex gap-2">
              <button
                type="button"
                className={BTN_PRIMARIO}
                onClick={async () => {
                  const r = await guardarCliente(editandoCliente);
                  if (r.error) return setAviso({ tipo: 'error', texto: r.error });
                  setCliente(r.cliente!);
                  setEditandoCliente(null);
                }}
              >
                Guardar cliente
              </button>
              <button type="button" className={BTN_SECUNDARIO} onClick={() => setEditandoCliente(null)}>Cancelar</button>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1 font-manrope">
              <p className="font-manrope text-base font-bold text-stone-900 break-words">{cliente.nombre_apellido}</p>
              <p className="text-sm text-stone-600">
                {cliente.telefono || 'sin teléfono'}{cliente.dni ? ` · DNI ${cliente.dni}` : ' · sin DNI'} · <span className="capitalize">{cliente.canal_origen}</span>
              </p>
              <button type="button" className="min-h-[44px] text-sm font-semibold text-stone-900 underline" onClick={() => setEditandoCliente({ ...cliente })}>Editar datos del cliente</button>
            </div>
            {cliente.telefono && (
              <a href={linkWhatsappCliente(cliente.telefono)} target="_blank" rel="noopener noreferrer" className={BTN_PRIMARIO} aria-label="Abrir WhatsApp">
                <MessageCircle size={18} />
              </a>
            )}
          </div>
        )}
      </section>

      {/* ------------------------------------------------ Datos del evento */}
      <section className={`${TARJETA} space-y-4`}>
        <h2 className="font-playfair text-xl font-bold">Evento</h2>
        <fieldset disabled={bloqueado} className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-3">
            <p className={ETIQUETA}>Fechas del alquiler</p>
            <CampoRango desde={evento.fecha_evento} hasta={evento.fecha_devolucion} onChange={(a, b) => cambiarEvento({ fecha_evento: a, fecha_entrega: a, fecha_devolucion: b })} />
            <p className={AYUDA}>Tocá el día del evento y después el día que te lo devuelven. Para dos o más días seguidos, elegí el último día.</p>
            <details className="mt-2">
              <summary className="cursor-pointer font-manrope text-xs font-semibold text-stone-600">Entregar otro día (por ejemplo, el día anterior)</summary>
              <div className="mt-2 grid gap-3 sm:grid-cols-3">
                <div>
                  <label className={ETIQUETA} htmlFor="ed-fecha">Fecha del evento</label>
                  <CampoFecha id="ed-fecha" valor={evento.fecha_evento} onChange={(d) => cambiarEvento({ fecha_evento: d })} />
                </div>
                <div>
                  <label className={ETIQUETA} htmlFor="ed-entrega">Entrega</label>
                  <CampoFecha id="ed-entrega" valor={evento.fecha_entrega} max={evento.fecha_evento} onChange={(d) => cambiarEvento({ fecha_entrega: d })} />
                </div>
                <div>
                  <label className={ETIQUETA} htmlFor="ed-devolucion">Devolución</label>
                  <CampoFecha id="ed-devolucion" valor={evento.fecha_devolucion} min={evento.fecha_evento} onChange={(d) => cambiarEvento({ fecha_devolucion: d })} />
                </div>
              </div>
            </details>
          </div>
          <div className="sm:col-span-2">
            <label className={ETIQUETA} htmlFor="ed-lugar">Lugar</label>
            <input id="ed-lugar" className={CAMPO} value={evento.lugar ?? ''} onChange={(e) => cambiarEvento({ lugar: e.target.value })} />
          </div>
          <div>
            <label className={ETIQUETA} htmlFor="ed-personas">Personas</label>
            <input id="ed-personas" className={CAMPO} inputMode="numeric" value={evento.cantidad_personas ?? ''} onChange={(e) => cambiarEvento({ cantidad_personas: Number(e.target.value.replace(/\D/g, '')) || null })} />
          </div>
          <div>
            <label className={ETIQUETA} htmlFor="ed-tipo">Tipo de evento</label>
            <input id="ed-tipo" className={CAMPO} value={evento.tipo_evento ?? ''} onChange={(e) => cambiarEvento({ tipo_evento: e.target.value })} />
          </div>
          <div>
            <label className={ETIQUETA} htmlFor="ed-flete">Flete cobrado al cliente</label>
            <input id="ed-flete" className={CAMPO} inputMode="decimal" placeholder="$ 0" value={fleteTexto} onChange={(e) => { setFleteTexto(e.target.value); setCambios(true); }} />
          </div>
          <div>
            <label className={ETIQUETA} htmlFor="ed-estado">Estado</label>
            <select id="ed-estado" className={`${CAMPO} capitalize`} value={evento.estado} disabled={guardando || cerrado} onChange={(e) => cambiarEstado(e.target.value as EstadoEvento)}>
              {ESTADOS_EVENTO.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="sm:col-span-3">
            <label className={ETIQUETA} htmlFor="ed-notas">Notas</label>
            <textarea id="ed-notas" rows={2} className={CAMPO} value={evento.notas ?? ''} onChange={(e) => cambiarEvento({ notas: e.target.value })} />
          </div>
        </fieldset>
        <p className={AYUDA}>
          {ESTADOS_QUE_RESERVAN.includes(evento.estado)
            ? 'Este evento reserva stock desde la entrega hasta la devolución.'
            : 'En estado presupuesto todavía no reserva stock. Al confirmarlo se reserva.'}{' '}
          Nunca hay límite: si falta stock propio, se marca como subalquilado.
        </p>
      </section>

      </div>
      <div hidden={pestana !== 'articulos'} className="space-y-5">
      {/* ------------------------------------------------ Artículos */}
      <section className={`${TARJETA} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-playfair text-xl font-bold">Artículos</h2>
          {!bloqueado && (
            <button type="button" className={BTN_SECUNDARIO} onClick={abrirAsistente}><Sparkles size={16} /> Sugerir cantidades</button>
          )}
        </div>

        {asistente && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 font-manrope">
            <p className="mb-2 text-sm text-stone-800">Sugerencia para {evento.cantidad_personas} personas ({config.personas_por_mesa} por mesa). Revisá, cambiá y confirmá:</p>
            {asistente.length === 0 && <p className="text-sm text-stone-600">Ningún artículo tiene sugerencia activada (se configura en Inventario).</p>}
            <ul className="space-y-2">
              {asistente.map((p, i) => (
                <li key={p.item.id} className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    className="h-5 w-5"
                    checked={p.marcado}
                    onChange={(e) => setAsistente(asistente.map((a, j) => (j === i ? { ...a, marcado: e.target.checked } : a)))}
                    aria-label={`Usar ${p.item.nombre}`}
                  />
                  <span className="flex-1">{p.item.nombre}</span>
                  <input
                    className={`${CELDA} w-24`}
                    inputMode="numeric"
                    value={p.cantidad}
                    onChange={(e) => setAsistente(asistente.map((a, j) => (j === i ? { ...a, cantidad: Number(e.target.value.replace(/\D/g, '') || 0) } : a)))}
                    aria-label={`Cantidad de ${p.item.nombre}`}
                  />
                </li>
              ))}
            </ul>
            <div className="mt-3 flex gap-2">
              <button type="button" className={BTN_PRIMARIO} onClick={aplicarAsistente}>Usar estas cantidades</button>
              <button type="button" className={BTN_SECUNDARIO} onClick={() => setAsistente(null)}>Descartar</button>
            </div>
          </div>
        )}

        {lineas.length === 0 && <p className="font-manrope text-sm text-stone-600">Todavía no hay artículos.</p>}

        <div className="space-y-3">
          {lineas.map((l) => {
            const item = itemPorId[l.item_id];
            const d = disp[l.item_id];
            const libre = libreDe(l.item_id);
            const sugerido = ultimoPrecio[l.item_id];
            const choqueTentativo = d && d.tentativo > 0 && l.cantidad_total + d.tentativo > Math.max(0, libre);
            const subtotal = l.cantidad_total * (leerMonto(l.precioTexto) ?? 0);
            const faltaPrecio = l.cantidad_total > 0 && !l.precioTexto.trim() && !totalTexto.trim();
            return (
              <fieldset key={l.item_id} disabled={bloqueado} className="rounded-xl border border-stone-200 p-3">
                <div className="mb-2 flex items-center gap-2">
                  <span className="flex-1 font-manrope text-base font-semibold text-stone-900">{item?.nombre ?? 'Artículo'}</span>
                  <span className="font-manrope text-xs text-stone-500">libres: {mostrarStock(libre)}</span>
                  {!bloqueado && (
                    <button type="button" onClick={() => quitarLinea(l.item_id)} className="h-10 w-10 flex items-center justify-center text-stone-400 hover:text-red-600" aria-label={`Quitar ${item?.nombre}`}>
                      <X size={18} />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <label className="font-manrope text-xs text-stone-600">
                    Cantidad
                    <input className={CELDA} inputMode="numeric" value={l.cantidad_total || ''} placeholder="0" onChange={(e) => cambiarTotal(l.item_id, e.target.value)} />
                  </label>
                  <label className="font-manrope text-xs text-stone-600">
                    Precio unitario
                    <input
                      className={`${CELDA} ${faltaPrecio ? 'border-red-400 bg-red-50' : ''}`}
                      inputMode="decimal"
                      placeholder={sugerido !== undefined ? `último: ${mostrarMonto(sugerido)}` : '$'}
                      value={l.precioTexto}
                      onChange={(e) => cambiarLinea(l.item_id, { precioTexto: e.target.value })}
                    />
                    {sugerido !== undefined && !l.precioTexto && !bloqueado && (
                      <button type="button" className="mt-1 text-xs font-semibold text-stone-900 underline" onClick={() => cambiarLinea(l.item_id, { precioTexto: mostrarMonto(sugerido) })}>
                        Usar {pesos(Math.round(sugerido * 100))}
                      </button>
                    )}
                  </label>
                  <label className="font-manrope text-xs text-stone-600">
                    Subalquiladas
                    <input className={CELDA} inputMode="numeric" value={l.cantidad_subalquilada} onChange={(e) => cambiarSubalquiladas(l, e.target.value)} />
                  </label>
                  <label className="font-manrope text-xs text-stone-600">
                    Costo subalquiler c/u
                    <input className={CELDA} inputMode="decimal" placeholder={l.cantidad_subalquilada ? '$' : '—'} value={l.costoSubTexto} onChange={(e) => cambiarLinea(l.item_id, { costoSubTexto: e.target.value })} />
                  </label>
                </div>
                <p className="mt-2 font-manrope text-sm text-stone-700">
                  Propias <strong>{l.cantidad_propia}</strong> · subalquiladas <strong>{l.cantidad_subalquilada}</strong>
                  {subtotal > 0 && <> · subtotal <strong>{pesos(Math.round(subtotal * 100))}</strong></>}
                </p>
                {l.cantidad_subalquilada > 0 && (
                  <p className="mt-2 flex items-start gap-2 rounded-lg bg-amber-50 p-2 font-manrope text-sm font-semibold text-amber-900">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                    Faltan {l.cantidad_subalquilada} {item?.nombre.toLowerCase()}; se subalquilan.
                  </p>
                )}
                {d && l.cantidad_propia > Math.max(0, libre) && (
                  <p className="mt-2 font-manrope text-xs font-semibold text-red-700">
                    Ya no alcanza el stock propio para estas fechas (libres: {Math.max(0, libre)}). Volvé a escribir la cantidad o, al confirmar/guardar, se ajusta solo.
                  </p>
                )}
                {choqueTentativo && (
                  <p className="mt-2 font-manrope text-xs text-amber-800">
                    Ojo: otros presupuestos sin confirmar piden {d.tentativo} para esas fechas.
                  </p>
                )}
              </fieldset>
            );
          })}
        </div>

        <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
          <p className="font-manrope text-sm font-semibold text-stone-900">Total del evento</p>
          <p className="mb-3 font-manrope text-sm text-stone-600">
            Suma de los precios que cargaste: <strong>{pesos(Math.round(sumaPrecios * 100))}</strong>. Si no tenés el precio de cada cosa pero sí el total, escribilo acá y los precios que falten quedan incluidos en ese total.
          </p>
          <label className={ETIQUETA} htmlFor="ed-total-acordado">Total acordado (opcional)</label>
          <input
            id="ed-total-acordado"
            className={CAMPO}
            inputMode="numeric"
            placeholder="$ en pesos, ej: 1.120.000"
            disabled={bloqueado}
            value={totalTexto}
            onChange={(e) => {
              const d = e.target.value.replace(/\D/g, '').slice(0, 10);
              setTotalTexto(d ? Number(d).toLocaleString('es-AR') : '');
              setCambios(true);
            }}
          />
          {totalAcordado !== null && totalAcordado < sumaPrecios - 0.005 && (
            <p className="mt-2 font-manrope text-xs font-semibold text-red-700">El total es menor que la suma de los precios.</p>
          )}
          {ajusteTotal > 0 && (
            <p className="mt-2 font-manrope text-xs text-stone-600">Sin detalle de precios: {pesos(Math.round(ajusteTotal * 100))}.</p>
          )}
          {totalTexto && !bloqueado && (
            <button type="button" className="mt-1 min-h-[44px] font-manrope text-sm font-semibold text-stone-900 underline" onClick={() => { setTotalTexto(''); setCambios(true); }}>
              Calcular el total solo (con los precios de arriba)
            </button>
          )}
        </div>

        {!bloqueado && sinAgregar.length > 0 && (
          <div>
            <label className={ETIQUETA} htmlFor="ed-agregar">Agregar artículo</label>
            <select id="ed-agregar" className={CAMPO} value="" onChange={(e) => agregarItem(e.target.value)}>
              <option value="">Elegí un artículo…</option>
              {sinAgregar.map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}
            </select>
          </div>
        )}
      </section>

      </div>
      <div hidden={pestana !== 'dinero'} className="space-y-5">
      {/* ------------------------------------------------ Costos y pagos */}
      <Movimientos
        eventoId={id}
        costos={costos}
        pagos={pagos}
        bloqueado={bloqueado}
        onCambio={cargar}
        onError={(texto) => setAviso({ tipo: 'error', texto })}
      />

      {/* ------------------------------------------------ Resultado */}
      <section className={`${TARJETA} font-manrope`}>
        <h2 className="mb-3 font-playfair text-xl font-bold">Resultado del evento</h2>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
          <dt className="text-stone-600">Artículos</dt><dd className="text-right tabular-nums">{pesos(resultado.ingresoArticulos)}</dd>
          <dt className="text-stone-600">Flete cobrado</dt><dd className="text-right tabular-nums">{pesos(resultado.fleteCobrado)}</dd>
          <dt className="font-semibold">Ingresos</dt><dd className="text-right font-semibold tabular-nums">{pesos(resultado.ingresos)}</dd>
          <dt className="text-stone-600">Subalquiler</dt><dd className="text-right tabular-nums">− {pesos(resultado.costoSubalquiler)}</dd>
          <dt className="text-stone-600">Flete pagado</dt><dd className="text-right tabular-nums">− {pesos(resultado.fletePagado)}</dd>
          <dt className="text-stone-600">Otros costos</dt><dd className="text-right tabular-nums">− {pesos(resultado.otrosCostos)}</dd>
        </dl>
        <div className="mt-3 flex items-end justify-between border-t border-stone-200 pt-3">
          <span className="font-semibold">Ganancia neta</span>
          <span className={`text-2xl font-bold tabular-nums ${resultado.ganancia < 0 ? 'text-red-700' : 'text-emerald-700'}`}>
            {pesos(resultado.ganancia)}
            {resultado.margen !== null && <span className="ml-2 text-sm font-semibold text-stone-500">{Math.round(resultado.margen * 100)}%</span>}
          </span>
        </div>
        <p className="mt-2 text-sm text-stone-700">
          Cobrado {pesos(resultado.pagado)} · saldo <strong>{pesos(resultado.saldo)}</strong> · <span className="capitalize">{resultado.estadoCobro}</span>
        </p>
        {faltantes.length > 0 && (
          <div className="mt-3 rounded-lg bg-stone-50 p-3 text-xs text-stone-600">
            <p className="font-semibold text-stone-800">Para poder sacar presupuesto o contrato falta:</p>
            <ul className="list-disc pl-5">{faltantes.map((f) => <li key={f}>{f}</li>)}</ul>
          </div>
        )}
      </section>

      </div>
      <div className="flex flex-wrap gap-2">
        {(evento.estado === 'devuelto' || evento.estado === 'cancelado') && !cerrado && (
          <button type="button" className={BTN_OSCURO} onClick={() => cerrarEvento(true)}><Lock size={16} /> Cerrar evento</button>
        )}
        {cerrado && esAdmin && (
          <button type="button" className={BTN_SECUNDARIO} onClick={() => cerrarEvento(false)}><Unlock size={16} /> Reabrir</button>
        )}
        {(!cerrado || esAdmin) && (
          <button type="button" className={`${BTN_PELIGRO_SUAVE} ml-auto`} onClick={eliminarEvento}><Trash2 size={16} /> Eliminar evento</button>
        )}
      </div>

      {/* Barra fija para guardar, siempre a mano en el celular */}
      {!bloqueado && (
        <div className={`fixed inset-x-3 bottom-[88px] z-20 rounded-3xl border border-stone-200 bg-white/95 px-4 py-3 shadow-[0_8px_30px_rgba(26,26,26,0.10)] backdrop-blur md:inset-x-0 md:bottom-0 md:rounded-none md:border-x-0 md:border-b-0 ${cambios || aviso || guardando ? '' : 'max-md:hidden'}`}>
          <div className="mx-auto flex max-w-5xl items-center gap-3">
            <span className="flex-1 font-manrope text-sm text-stone-600">{cambios ? 'Hay cambios sin guardar' : 'Todo guardado'}</span>
            <button type="button" disabled={guardando || !cambios} onClick={guardar} className={`${BTN_PRIMARIO} min-h-[52px] px-8`}>
              {guardando ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
          {aviso && <div className="mx-auto mt-2 max-w-5xl"><Mensaje aviso={aviso} /></div>}
        </div>
      )}
      {bloqueado && <Mensaje aviso={aviso} />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Costos y pagos: se guardan al instante (no dependen del botón Guardar)
// ---------------------------------------------------------------------------
function Movimientos({
  eventoId,
  costos,
  pagos,
  bloqueado,
  onCambio,
  onError,
}: {
  eventoId: string;
  costos: Costo[];
  pagos: Pago[];
  bloqueado: boolean;
  onCambio: () => void;
  onError: (texto: string) => void;
}) {
  const [costo, setCosto] = useState<{ tipo: TipoCosto; monto: string; descripcion: string; fecha: string } | null>(null);
  const [pago, setPago] = useState<{ tipo: TipoPago; monto: string; medio: MedioPago; fecha: string } | null>(null);
  const [enviando, setEnviando] = useState(false);

  const agregarCosto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!costo) return;
    const monto = leerMonto(costo.monto);
    if (monto === null) return onError('Escribí el monto del costo.');
    setEnviando(true);
    const { error } = await supabase.from('evento_costos').insert({ evento_id: eventoId, tipo: costo.tipo, monto, descripcion: costo.descripcion.trim() || null, fecha: costo.fecha });
    setEnviando(false);
    if (error) return onError(mensajeError(error, 'No se pudo guardar el costo.'));
    setCosto(null);
    onCambio();
  };

  const agregarPago = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pago) return;
    const monto = leerMonto(pago.monto);
    if (!monto) return onError('Escribí el monto del pago.');
    setEnviando(true);
    const { error } = await supabase.from('pagos').insert({ evento_id: eventoId, tipo: pago.tipo, monto, medio: pago.medio, fecha: pago.fecha });
    setEnviando(false);
    if (error) return onError(mensajeError(error, 'No se pudo guardar el pago.'));
    setPago(null);
    onCambio();
  };

  const borrar = async (tabla: 'evento_costos' | 'pagos', fila: { id?: string }) => {
    if (!fila.id || !window.confirm('¿Borrar este movimiento?')) return;
    const { error } = await supabase.from(tabla).delete().eq('id', fila.id);
    if (error) return onError(mensajeError(error, 'No se pudo borrar.'));
    onCambio();
  };

  const fila = (key: string | undefined, texto: React.ReactNode, monto: number, alBorrar: () => void, puedeBorrar: boolean) => (
    <li key={key} className="flex min-h-[44px] items-center gap-2 py-1">
      <span className="flex-1 text-sm">{texto}</span>
      <span className="tabular-nums font-semibold">{pesos(Math.round(Number(monto) * 100))}</span>
      {puedeBorrar && (
        <button type="button" onClick={alBorrar} className="h-10 w-10 flex items-center justify-center text-stone-400 hover:text-red-600" aria-label="Borrar">
          <Trash2 size={16} />
        </button>
      )}
    </li>
  );

  return (
    <div className="grid gap-5 md:grid-cols-2">
      <section className={`${TARJETA} font-manrope`}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-playfair text-xl font-bold">Costos</h2>
          {!bloqueado && !costo && (
            <button type="button" className={BTN_SECUNDARIO} onClick={() => setCosto({ tipo: 'flete', monto: '', descripcion: '', fecha: hoyArgentina() })}><Plus size={16} /> Costo</button>
          )}
        </div>
        <p className={AYUDA}>El subalquiler se carga en cada artículo. Acá van flete pagado, lavado, roturas, ayudantes.</p>
        {costo && (
          <form onSubmit={agregarCosto} className="my-3 space-y-2 rounded-xl bg-stone-50 p-3">
            <div className="grid grid-cols-2 gap-2">
              <select className={`${CAMPO} capitalize`} value={costo.tipo} onChange={(e) => setCosto({ ...costo, tipo: e.target.value as TipoCosto })} aria-label="Tipo de costo">
                {TIPOS_COSTO.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <input className={CAMPO} inputMode="decimal" placeholder="$ monto" value={costo.monto} onChange={(e) => setCosto({ ...costo, monto: e.target.value })} aria-label="Monto" />
            </div>
            <input className={CAMPO} placeholder="Detalle (opcional): ida y vuelta, 2 copas rotas…" value={costo.descripcion} onChange={(e) => setCosto({ ...costo, descripcion: e.target.value })} aria-label="Detalle" />
            <CampoFecha valor={costo.fecha} onChange={(d) => setCosto({ ...costo, fecha: d })} etiquetaAccesible="Fecha" />
            <div className="flex gap-2">
              <button type="submit" disabled={enviando} className={BTN_PRIMARIO}>Agregar</button>
              <button type="button" className={BTN_SECUNDARIO} onClick={() => setCosto(null)}>Cancelar</button>
            </div>
          </form>
        )}
        <ul className="divide-y divide-stone-100">
          {costos.length === 0 && <li className="py-2 text-sm text-stone-500">Sin costos cargados.</li>}
          {costos.map((c) =>
            fila(c.id,
              <><span className="capitalize">{c.tipo}</span>{c.descripcion ? <span className="text-stone-500"> · {c.descripcion}</span> : null}</>,
              c.monto,
              () => borrar('evento_costos', c),
              !bloqueado,
            ),
          )}
        </ul>
      </section>

      <section className={`${TARJETA} font-manrope`}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-playfair text-xl font-bold">Pagos del cliente</h2>
          {!pago && (
            <button type="button" className={BTN_SECUNDARIO} onClick={() => setPago({ tipo: pagos.length ? 'saldo' : 'seña', monto: '', medio: 'efectivo', fecha: hoyArgentina() })}><Plus size={16} /> Pago</button>
          )}
        </div>
        {pago && (
          <form onSubmit={agregarPago} className="my-3 space-y-2 rounded-xl bg-stone-50 p-3">
            <div className="grid grid-cols-2 gap-2">
              <select className={`${CAMPO} capitalize`} value={pago.tipo} onChange={(e) => setPago({ ...pago, tipo: e.target.value as TipoPago })} aria-label="Tipo de pago">
                {TIPOS_PAGO.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <input className={CAMPO} inputMode="decimal" placeholder="$ monto" value={pago.monto} onChange={(e) => setPago({ ...pago, monto: e.target.value })} aria-label="Monto" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select className={`${CAMPO} capitalize`} value={pago.medio} onChange={(e) => setPago({ ...pago, medio: e.target.value as MedioPago })} aria-label="Medio de pago">
                {MEDIOS_PAGO.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
              <CampoFecha valor={pago.fecha} onChange={(d) => setPago({ ...pago, fecha: d })} etiquetaAccesible="Fecha" />
            </div>
            <div className="flex gap-2">
              <button type="submit" disabled={enviando} className={BTN_PRIMARIO}>Agregar</button>
              <button type="button" className={BTN_SECUNDARIO} onClick={() => setPago(null)}>Cancelar</button>
            </div>
          </form>
        )}
        <ul className="divide-y divide-stone-100">
          {pagos.length === 0 && <li className="py-2 text-sm text-stone-500">Sin pagos todavía.</li>}
          {pagos.map((p) =>
            fila(p.id,
              <><span className="capitalize">{p.tipo}</span> <span className="text-stone-500">· {p.medio}</span></>,
              p.monto,
              () => borrar('pagos', p),
              !bloqueado,
            ),
          )}
        </ul>
      </section>
    </div>
  );
}
