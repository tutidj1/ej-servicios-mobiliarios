'use client';

import React from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import type { Aviso } from './estilos';

export function Encabezado({
  titulo,
  acento,
  sobretitulo,
  descripcion,
  accion,
}: {
  titulo: string;
  /** Segunda parte del título, en cursiva. */
  acento?: string;
  /** Línea chica en mayúsculas arriba del título. */
  sobretitulo?: string;
  descripcion?: string;
  accion?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-6">
      <div>
        {sobretitulo && <p className="mb-1 font-manrope text-[11px] font-bold uppercase tracking-[0.18em] text-stone-500">{sobretitulo}</p>}
        <h1 className="text-3xl sm:text-4xl text-stone-900">
          {titulo}
          {acento && <span className="titulo-acento"> {acento}</span>}
        </h1>
        {descripcion && <p className="font-manrope text-sm text-stone-600 mt-1 max-w-xl leading-relaxed">{descripcion}</p>}
      </div>
      {accion}
    </div>
  );
}

/** Tarjeta con un número grande. Si tiene onClick se puede tocar (por ejemplo, para filtrar). */
export function Indicador({
  icono,
  titulo,
  valor,
  destacado = false,
  activo = false,
  tono,
  onClick,
  children,
}: {
  icono: React.ReactNode;
  titulo: string;
  valor: string;
  destacado?: boolean;
  activo?: boolean;
  tono?: string;
  onClick?: () => void;
  children?: React.ReactNode;
}) {
  const Caja = onClick ? 'button' : 'div';
  return (
    <Caja
      {...(onClick ? { type: 'button' as const, onClick, 'aria-pressed': activo } : {})}
      className={`block w-full rounded-3xl p-4 text-left font-manrope shadow-[0_2px_16px_rgba(26,26,26,0.05)] sm:p-5 ${
        destacado ? 'bg-acento-amarillo' : 'bg-white border border-stone-200/70'
      } ${activo ? 'ring-2 ring-stone-900' : ''}`}
    >
      <span className="flex items-center gap-2 text-xs font-semibold text-stone-700">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${destacado ? 'bg-stone-900 text-acento-amarillo' : 'bg-stone-100 text-stone-700'}`}>{icono}</span>
        {titulo}
      </span>
      <span className={`mt-3 block break-words text-lg font-bold tracking-tight tabular-nums lg:text-2xl xl:text-3xl ${tono ?? 'text-stone-900'}`}>{valor}</span>
      {children}
    </Caja>
  );
}

export function Mensaje({ aviso }: { aviso: Aviso | null }) {
  if (!aviso) return null;
  const ok = aviso.tipo === 'ok';
  return (
    <p
      role={ok ? 'status' : 'alert'}
      className={`flex items-start gap-2 rounded-lg border p-3 text-sm font-medium font-manrope ${
        ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'
      }`}
    >
      {ok ? <CheckCircle2 size={18} className="shrink-0 mt-0.5" /> : <AlertCircle size={18} className="shrink-0 mt-0.5" />}
      {aviso.texto}
    </p>
  );
}

// Interruptor verde (encendido) / gris (apagado)
export function Interruptor({
  activo,
  onChange,
  etiqueta,
  descripcion,
}: {
  activo: boolean;
  onChange: (valor: boolean) => void;
  etiqueta: string;
  descripcion?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      onClick={() => onChange(!activo)}
      className="flex w-full items-start gap-3 text-left min-h-[48px] rounded-lg border border-stone-200 bg-stone-50 p-3"
    >
      <span className={`mt-0.5 relative h-6 w-11 shrink-0 rounded-full transition-colors ${activo ? 'bg-emerald-600' : 'bg-stone-300'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${activo ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
      <span className="font-manrope">
        <span className="block text-sm font-semibold text-stone-900">{etiqueta}</span>
        {descripcion && <span className="block text-xs text-stone-500 mt-0.5 leading-relaxed">{descripcion}</span>}
      </span>
    </button>
  );
}
