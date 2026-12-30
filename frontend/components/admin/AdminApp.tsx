'use client';

import React, { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  BarChart3,
  Boxes,
  CalendarDays,
  ClipboardList,
  ExternalLink,
  House,
  Image as IconoImagen,
  LogOut,
  Menu,
  Mic,
  Package,
  PartyPopper,
  Percent,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useBloqueoScroll } from '@/lib/useMovil';
import CotizacionesAdmin from './CotizacionesAdmin';
import ProductosAdmin from './ProductosAdmin';
import PromoAdmin from './PromoAdmin';
import BannersAdmin from './BannersAdmin';
import EventosAdmin from './gestion/EventosAdmin';
import CalendarioAdmin from './gestion/CalendarioAdmin';
import ClientesAdmin from './gestion/ClientesAdmin';
import InventarioAdmin from './gestion/InventarioAdmin';
import EstadisticasAdmin from './gestion/EstadisticasAdmin';
import InicioAdmin from './gestion/InicioAdmin';
import PreciosAdmin from './gestion/PreciosAdmin';
import AsistenteVoz from './gestion/AsistenteVoz';
import { BTN_OSCURO, BTN_PRIMARIO, BTN_SECUNDARIO, CAMPO, ETIQUETA } from './estilos';

type Seccion =
  | 'inicio'
  | 'eventos'
  | 'calendario'
  | 'clientes'
  | 'inventario'
  | 'precios'
  | 'estadisticas'
  | 'cotizaciones'
  | 'productos'
  | 'banners'
  | 'promo';

type Rol = 'admin' | 'operadora' | 'ninguno';

// "soloAdmin": lo que se publica en la web pública. La operadora no lo ve.
const SECCIONES: { id: Seccion; nombre: string; icono: React.ReactNode; soloAdmin?: boolean; grupo: 'gestion' | 'web' }[] = [
  { id: 'inicio', nombre: 'Inicio', icono: <House size={20} />, grupo: 'gestion' },
  { id: 'eventos', nombre: 'Eventos', icono: <PartyPopper size={20} />, grupo: 'gestion' },
  { id: 'calendario', nombre: 'Calendario', icono: <CalendarDays size={20} />, grupo: 'gestion' },
  { id: 'clientes', nombre: 'Clientes', icono: <Users size={20} />, grupo: 'gestion' },
  { id: 'inventario', nombre: 'Stock', icono: <Boxes size={20} />, grupo: 'gestion' },
  { id: 'precios', nombre: 'Precios', icono: <TrendingUp size={20} />, grupo: 'gestion' },
  { id: 'estadisticas', nombre: 'Estadísticas', icono: <BarChart3 size={20} />, grupo: 'gestion' },
  { id: 'cotizaciones', nombre: 'Cotizaciones web', icono: <ClipboardList size={20} />, grupo: 'web' },
  { id: 'productos', nombre: 'Productos', icono: <Package size={20} />, soloAdmin: true, grupo: 'web' },
  { id: 'banners', nombre: 'Banners', icono: <IconoImagen size={20} />, soloAdmin: true, grupo: 'web' },
  { id: 'promo', nombre: 'Promo', icono: <Percent size={20} />, soloAdmin: true, grupo: 'web' },
];

/**
 * Rol de la cuenta. Si todavía no se aplicó la migración 0007 (no existe mi_rol),
 * se usa la verificación anterior (es_admin) y el panel sigue funcionando como antes.
 */
async function consultarRol(): Promise<{ rol: Rol; gestionDisponible: boolean } | { error: true }> {
  const r = await supabase.rpc('mi_rol');
  if (!r.error) {
    const rol = r.data === 'admin' || r.data === 'operadora' ? r.data : 'ninguno';
    return { rol, gestionDisponible: true };
  }
  const a = await supabase.rpc('es_admin');
  if (a.error) return { error: true };
  return { rol: a.data === true ? 'admin' : 'ninguno', gestionDisponible: false };
}

function Marca({ oscuro = false }: { oscuro?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <img src="/logo/isotipo.png" alt="EJ" className="h-12 w-auto shrink-0" />
      <div className="leading-tight">
        <p className={`font-playfair font-bold text-base ${oscuro ? 'text-white' : 'text-stone-900'}`}>Panel Administrador</p>
        <p className={`font-manrope text-xs ${oscuro ? 'text-stone-400' : 'text-stone-500'}`}>EJ Servicios Mobiliarios</p>
      </div>
    </div>
  );
}

export default function AdminApp() {
  const [sesion, setSesion] = useState<Session | null>(null);
  const [cargando, setCargando] = useState(true);
  const [rol, setRol] = useState<Rol | null>(null);
  const [gestionDisponible, setGestionDisponible] = useState(false);
  const [errorAdmin, setErrorAdmin] = useState('');
  const [seccion, setSeccion] = useState<Seccion>('inicio');
  const [eventoAbierto, setEventoAbierto] = useState<string | null>(null);
  const [vozAbierta, setVozAbierta] = useState(false);
  // Cambia cada vez que se toca "Nuevo evento", para abrir el formulario de alta
  const [altaClave, setAltaClave] = useState(0);
  const [menuAbierto, setMenuAbierto] = useState(false);
  useBloqueoScroll(menuAbierto);

  const [email, setEmail] = useState('');
  const [clave, setClave] = useState('');
  const [errorLogin, setErrorLogin] = useState('');
  const [entrando, setEntrando] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSesion(data.session);
      setCargando(false);
    });
    const { data: suscripcion } = supabase.auth.onAuthStateChange((_evento, nuevaSesion) => {
      setSesion(nuevaSesion);
    });
    return () => suscripcion.subscription.unsubscribe();
  }, []);

  // Verifica en la base de datos qué rol tiene la cuenta (admin u operadora)
  const usuarioId = sesion?.user.id;
  useEffect(() => {
    if (!usuarioId) {
      setRol(null);
      return;
    }
    consultarRol().then((r) => {
      if ('error' in r) {
        setErrorAdmin('No se pudo verificar la cuenta. Intentá de nuevo en un momento.');
        setRol('ninguno');
        return;
      }
      setRol(r.rol);
      setGestionDisponible(r.gestionDisponible);
      // Sin la migración de gestión aplicada, se abre en Cotizaciones como antes
      if (!r.gestionDisponible) setSeccion('cotizaciones');
    });
  }, [usuarioId]);

  const abrirEvento = (id: string | null) => {
    setEventoAbierto(id);
    if (id) setSeccion('eventos');
    window.scrollTo({ top: 0 });
  };

  const irA = (s: Seccion) => {
    setSeccion(s);
    if (s === 'eventos') setEventoAbierto(null);
    setMenuAbierto(false);
    window.scrollTo({ top: 0 });
  };

  const nuevoEvento = () => {
    setEventoAbierto(null);
    setSeccion('eventos');
    setAltaClave((k) => k + 1);
    setMenuAbierto(false);
  };

  const iniciarSesion = async (e: React.FormEvent) => {
    e.preventDefault();
    setEntrando(true);
    setErrorLogin('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: clave });
    if (error) setErrorLogin('Email o contraseña incorrectos.');
    setClave('');
    setEntrando(false);
  };

  const cerrarSesion = async () => {
    await supabase.auth.signOut();
    setRol(null);
    setEventoAbierto(null);
    setMenuAbierto(false);
  };

  const pantallaCentrada = (contenido: React.ReactNode) => (
    <main className="panel-ej min-h-dvh flex items-center justify-center px-5 py-10 bg-stone-900">{contenido}</main>
  );

  if (cargando) {
    return pantallaCentrada(<p className="font-manrope text-sm text-stone-300">Cargando…</p>);
  }

  // Sin sesión: pantalla de ingreso (el formulario está vacío; las credenciales no están en el código)
  if (!sesion) {
    return pantallaCentrada(
      <div className="w-full max-w-sm rounded-3xl bg-white p-7 shadow-2xl">
        <img src="/logo/logo-completo.png" alt="EJ, exclusivo para vos" className="mx-auto mb-6 h-36 w-auto" />
        <h1 className="font-playfair text-2xl font-bold text-stone-900 mb-1">Ingresar</h1>
        <p className="font-manrope text-sm text-stone-600 mb-6">Acceso solo para el equipo de EJ.</p>

        <form onSubmit={iniciarSesion} autoComplete="on">
          <label htmlFor="admin-email" className={ETIQUETA}>Email</label>
          <input
            id="admin-email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`${CAMPO} mb-4`}
          />
          <label htmlFor="admin-clave" className={ETIQUETA}>Contraseña</label>
          <input
            id="admin-clave"
            type="password"
            autoComplete="current-password"
            required
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            className={`${CAMPO} mb-4`}
          />
          {errorLogin && <p role="alert" className="text-sm font-medium text-red-700 mb-4">{errorLogin}</p>}
          <button type="submit" disabled={entrando} className={`${BTN_PRIMARIO} w-full min-h-[48px]`}>
            {entrando ? 'Ingresando…' : 'Ingresar'}
          </button>
        </form>
      </div>
    );
  }

  if (rol === null) {
    return pantallaCentrada(<p className="font-manrope text-sm text-stone-300">Verificando cuenta…</p>);
  }

  // Sesión válida pero la cuenta no tiene rol asignado
  if (rol === 'ninguno') {
    return pantallaCentrada(
      <div className="w-full max-w-sm rounded-2xl bg-white p-7 text-center shadow-2xl">
        <h1 className="font-playfair text-xl font-bold text-stone-900 mb-2">Sin acceso</h1>
        <p className="font-manrope text-sm text-stone-600 mb-6">
          {errorAdmin || 'Esta cuenta no tiene permisos de administrador.'}
        </p>
        <button type="button" onClick={cerrarSesion} className={`${BTN_SECUNDARIO} w-full`}>
          Cerrar sesión
        </button>
      </div>
    );
  }

  const esAdmin = rol === 'admin';
  const visibles = SECCIONES.filter((s) => (esAdmin || !s.soloAdmin) && (gestionDisponible || s.grupo === 'web'));
  const actual = visibles.find((s) => s.id === seccion) ?? visibles[0];

  const pildora = 'flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 font-manrope text-[13px] font-semibold transition-colors';
  const redondo = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-700 hover:bg-stone-50';

  return (
    <div className="panel-ej min-h-dvh bg-stone-50">
      {/* Fondo oscuro detrás del menú en celular */}
      {menuAbierto && (
        <div className="fixed inset-0 z-30 bg-black/50 md:hidden" onClick={() => setMenuAbierto(false)} aria-hidden="true" />
      )}

      {/* Encabezado flotante (computadora y tablet): marca, acciones y secciones en píldoras */}
      <header className="hidden px-4 pt-4 sm:px-8 md:block">
        <div className="mx-auto max-w-6xl rounded-[28px] border border-stone-200/70 bg-white p-3 shadow-[0_8px_30px_rgba(26,26,26,0.06)]">
          <div className="flex items-center gap-3">
            <Marca />
            <span className="ml-2 hidden rounded-full border border-stone-200 px-3 py-1 font-manrope text-xs font-semibold text-stone-600 lg:block">
              {esAdmin ? 'Administrador' : 'Operadora'}
            </span>
            <div className="ml-auto flex items-center gap-2">
              {gestionDisponible && (
                <button type="button" onClick={() => setVozAbierta(true)} className={BTN_OSCURO}>
                  <Mic size={18} className="text-acento-amarillo" /> Hablar
                </button>
              )}
              <a href="/" target="_blank" rel="noopener noreferrer" className={redondo} aria-label="Ver la web" title="Ver la web">
                <ExternalLink size={18} />
              </a>
              <button type="button" onClick={cerrarSesion} className={redondo} aria-label="Cerrar sesión de trabajo" title="Cerrar sesión de trabajo">
                <LogOut size={18} />
              </button>
            </div>
          </div>
          <nav className="mt-3 flex flex-wrap items-center gap-1 border-t border-stone-100 pt-3" aria-label="Secciones">
            {visibles.map((s, i) => {
              const activa = s.id === actual.id;
              return (
                <React.Fragment key={s.id}>
                  {i > 0 && visibles[i - 1].grupo !== s.grupo && (
                    <span className="mx-1 h-5 w-px bg-stone-300" title="Página web" aria-hidden />
                  )}
                  <button
                    type="button"
                    onClick={() => irA(s.id)}
                    aria-current={activa ? 'page' : undefined}
                    className={`${pildora} ${activa ? 'bg-stone-900 text-white' : 'text-stone-600 hover:bg-stone-100'}`}
                  >
                    <span className="[&>svg]:h-[15px] [&>svg]:w-[15px]">{s.icono}</span>
                    {s.nombre}
                  </button>
                </React.Fragment>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Menú que se abre en celular */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col rounded-r-[28px] bg-white shadow-2xl transition-transform duration-200 md:hidden ${
          menuAbierto ? 'translate-x-0' : 'invisible -translate-x-full'
        }`}
        aria-label="Menú del panel"
      >
        <div className="flex items-start justify-between px-5 pt-6 pb-5 border-b border-stone-100">
          <Marca />
          <button
            type="button"
            onClick={() => setMenuAbierto(false)}
            className="-mr-2 -mt-1 h-11 w-11 flex items-center justify-center text-stone-500"
            aria-label="Cerrar menú"
          >
            <X size={22} />
          </button>
        </div>

        {gestionDisponible && (
          <div className="px-3 pt-4">
            <button
              type="button"
              onClick={() => { setVozAbierta(true); setMenuAbierto(false); }}
              className={`${BTN_PRIMARIO} w-full min-h-[52px]`}
            >
              <Mic size={20} /> Hablar
            </button>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Secciones">
          {visibles.map((s, i) => {
            const activa = s.id === actual.id;
            const titulo = i === 0 || visibles[i - 1].grupo !== s.grupo;
            return (
              <React.Fragment key={s.id}>
              {titulo && gestionDisponible && (
                <p className={`px-4 pb-1 font-manrope text-[11px] font-bold uppercase tracking-wider text-stone-500 ${i > 0 ? 'pt-4' : ''}`}>
                  {s.grupo === 'gestion' ? 'Alquileres' : 'Página web'}
                </p>
              )}
              <button
                type="button"
                onClick={() => irA(s.id)}
                aria-current={activa ? 'page' : undefined}
                className={`flex w-full items-center gap-3 min-h-[48px] rounded-full px-4 font-manrope text-sm font-semibold transition-colors ${
                  activa ? 'bg-stone-900 text-white' : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                {s.icono}
                {s.nombre}
              </button>
              </React.Fragment>
            );
          })}
        </nav>

        <div className="px-3 pb-5 pt-3 border-t border-stone-100 space-y-1">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center gap-3 min-h-[44px] rounded-full px-4 font-manrope text-sm text-stone-600 hover:bg-stone-100"
          >
            <ExternalLink size={18} /> Ver la web
          </a>
          <button
            type="button"
            onClick={cerrarSesion}
            className="flex w-full items-center gap-3 min-h-[44px] rounded-full px-4 font-manrope text-sm font-semibold text-red-700 hover:bg-red-50"
          >
            <LogOut size={18} /> Cerrar sesión de trabajo
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Barra superior (solo celular) */}
        <header className="sticky top-0 z-20 bg-stone-50 px-3 py-2 md:hidden">
          <div className="flex items-center gap-3 rounded-full border border-stone-200/70 bg-white py-1.5 pl-1.5 pr-4 shadow-md">
            <img src="/logo/isotipo.png" alt="EJ" className="ml-2 h-9 w-auto" />
            <span className="flex items-center gap-2 font-manrope text-sm font-semibold text-stone-900">
              {actual.icono} {actual.nombre}
            </span>
          </div>
        </header>

        <main className={`mx-auto max-w-6xl px-4 py-6 sm:px-8 md:py-8 ${gestionDisponible ? 'pb-28 md:pb-10' : ''}`}>
          {actual.id === 'inicio' && (
            <InicioAdmin
              onNuevoEvento={nuevoEvento}
              onHablar={() => setVozAbierta(true)}
              onIrA={irA}
              onAbrirEvento={abrirEvento}
            />
          )}
          {actual.id === 'eventos' && <EventosAdmin key={altaClave} altaInicial={altaClave > 0} abierto={eventoAbierto} onAbrir={abrirEvento} esAdmin={esAdmin} />}
          {actual.id === 'calendario' && <CalendarioAdmin onAbrirEvento={abrirEvento} />}
          {actual.id === 'clientes' && <ClientesAdmin />}
          {actual.id === 'inventario' && <InventarioAdmin />}
          {actual.id === 'precios' && <PreciosAdmin />}
          {actual.id === 'estadisticas' && <EstadisticasAdmin onIrAPrecios={() => irA('precios')} />}
          {actual.id === 'cotizaciones' && (
            <CotizacionesAdmin puedeConvertir={gestionDisponible} puedeEliminar={esAdmin} onEventoCreado={abrirEvento} />
          )}
          {esAdmin && actual.id === 'productos' && <ProductosAdmin />}
          {esAdmin && actual.id === 'banners' && <BannersAdmin />}
          {esAdmin && actual.id === 'promo' && <PromoAdmin />}
        </main>
      </div>

      {gestionDisponible && (
        <>
          {/* Barra de abajo (celular): lo más usado, con el micrófono en el centro */}
          <nav className="fixed inset-x-3 bottom-2 z-20 grid h-16 grid-cols-5 items-center rounded-full border border-stone-200/70 bg-white px-1.5 shadow-[0_8px_30px_rgba(26,26,26,0.14)] md:hidden" aria-label="Atajos">
            {([
              ['inicio', 'Inicio', <House key="i" size={20} />],
              ['eventos', 'Eventos', <PartyPopper key="e" size={20} />],
            ] as const).map(([id, texto, icono]) => (
              <button key={id} type="button" onClick={() => irA(id)} aria-current={actual.id === id ? 'page' : undefined} className={`flex h-[52px] flex-col items-center justify-center gap-0.5 rounded-full font-manrope text-[11px] font-semibold ${actual.id === id ? 'bg-stone-900 text-white' : 'text-stone-500'}`}>
                {icono}
                {texto}
              </button>
            ))}
            <div className="flex justify-center">
              <button type="button" onClick={() => setVozAbierta(true)} className="-mt-7 flex h-16 w-16 items-center justify-center rounded-full bg-stone-900 text-stone-50 shadow-lg ring-4 ring-white active:scale-95" aria-label="Hablar">
                <Mic size={28} />
              </button>
            </div>
            <button type="button" onClick={() => irA('calendario')} aria-current={actual.id === 'calendario' ? 'page' : undefined} className={`flex h-[52px] flex-col items-center justify-center gap-0.5 rounded-full font-manrope text-[11px] font-semibold ${actual.id === 'calendario' ? 'bg-stone-900 text-white' : 'text-stone-500'}`}>
              <CalendarDays size={20} />
              Calendario
            </button>
            <button type="button" onClick={() => setMenuAbierto(true)} className="flex h-[52px] flex-col items-center justify-center gap-0.5 rounded-full font-manrope text-[11px] font-semibold text-stone-500">
              <Menu size={20} />
              Más
            </button>
          </nav>

          <AsistenteVoz
            abierto={vozAbierta}
            onCerrar={() => setVozAbierta(false)}
            eventoActual={actual.id === 'eventos' ? eventoAbierto : null}
            onAbrirEvento={abrirEvento}
          />
        </>
      )}
    </div>
  );
}
