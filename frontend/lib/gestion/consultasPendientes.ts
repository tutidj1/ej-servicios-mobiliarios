// Consultas de la web que se muestran en rojo en el calendario mientras todavía no tienen presupuesto.
// Cuando la operadora arma el evento a mano (cliente nuevo, sin vínculo con la consulta), la consulta
// tiene que dejar de figurar: se reconoce por la misma fecha y el mismo teléfono o nombre.

export interface ConsultaCalendario {
  id: string;
  nombre: string;
  telefono: string | null;
  whatsapp: string | null;
  fecha_evento: string;
}

export interface EventoParaComparar {
  fecha_evento: string;
  estado?: string;
  clientes: { nombre_apellido: string; telefono: string | null } | null;
}

function normalizarNombre(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Últimos 7 dígitos del teléfono (sin código de país, 0 ni 15): alcanza para reconocer a la misma persona. */
function finalTelefono(telefono: string | null | undefined): string {
  const digitos = (telefono ?? '').replace(/\D/g, '');
  return digitos.length >= 7 ? digitos.slice(-7) : '';
}

/** ¿Es la misma persona? Mismo teléfono, o un nombre que incluye al otro ("Morena" y "Morena Gómez"). */
export function mismaPersona(consulta: ConsultaCalendario, cliente: { nombre_apellido: string; telefono: string | null }): boolean {
  const tel = finalTelefono(cliente.telefono);
  if (tel && (tel === finalTelefono(consulta.telefono) || tel === finalTelefono(consulta.whatsapp))) return true;

  const a = normalizarNombre(consulta.nombre);
  const b = normalizarNombre(cliente.nombre_apellido);
  if (!a || !b) return false;
  // Todas las palabras del nombre más corto están en el otro ("Morena" en "Gómez, Morena Belén")
  const ta = a.split(' ');
  const tb = b.split(' ');
  const [corto, largo] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  return corto.every((t) => largo.includes(t));
}

/** Una consulta ya tiene presupuesto si hay un evento (no cancelado) de la misma persona para la misma fecha. */
export function consultaYaTienePresupuesto(consulta: ConsultaCalendario, eventos: EventoParaComparar[]): boolean {
  return eventos.some(
    (e) => e.estado !== 'cancelado' && e.fecha_evento === consulta.fecha_evento && e.clientes !== null && mismaPersona(consulta, e.clientes),
  );
}
