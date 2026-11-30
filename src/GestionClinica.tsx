import { useEffect, useState, useRef } from 'react';
import type { FormEvent } from 'react';
import type { UserRole } from './App';
import type { MascotaAPI, CitaAPI, UsuarioAPI, EstadoCita } from './services/api';
import { obtenerMascotas, crearMascota, actualizarMascota, eliminarMascota, obtenerCitas, crearCita, actualizarCita, cambiarEstadoCita, obtenerUsuarios, obtenerClientes } from './services/api';

const campo = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm';
const boton = 'rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50';
const secundario = 'rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-50';
const vaciaMascota = { nombre: '', especie: '', raza: '', edad: '', propietarioId: '' };
const vaciaCita = { mascotaId: '', fecha: '', hora: '', motivo: '' };
function hora24(hora: string) {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(hora);
  return m ? `${String(Number(m[1]) % 12 + (m[3].toUpperCase() === 'PM' ? 12 : 0)).padStart(2, '0')}:${m[2]}` : hora.slice(0, 5);
}
export default function GestionClinica({ vista, role, token }: { vista: 'mascotas' | 'citas' | 'usuarios'; role: UserRole; token: string }) {
  const personal = role !== 'cliente';
  const [mascotas, setMascotas] = useState<MascotaAPI[]>([]);
  const [citas, setCitas] = useState<CitaAPI[]>([]);
  const [usuarios, setUsuarios] = useState<UsuarioAPI[]>([]);
  const [clientes, setClientes] = useState<UsuarioAPI[]>([]);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [recarga, setRecarga] = useState(0);
  const [form, setForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [m, setM] = useState(vaciaMascota);
  const [c, setC] = useState(vaciaCita);
  const bloqueo = useRef(false);
  useEffect(() => {
    let activo = true;
    setCargando(true); setError('');
    async function cargar() {
      try {
        if (vista === 'usuarios') {
          if (role !== 'editor') return;
          const data = await obtenerUsuarios(token); if (activo) setUsuarios(data);
        } else if (vista === 'mascotas') {
          const data = await obtenerMascotas(token); if (activo) setMascotas(data);
        } else {
          const [lista, pets] = await Promise.all([obtenerCitas(token), obtenerMascotas(token)]);
          if (activo) { setCitas(lista); setMascotas(pets); }
        }
      } catch (e) { if (activo) setError(String(e)); }
      finally { if (activo) setCargando(false); }
    }
    void cargar(); return () => { activo = false; };
  }, [vista, role, token, recarga]);
  async function ejecutar(accion: () => Promise<void>, texto: string) {
    if (bloqueo.current) return;
    bloqueo.current = true; setOcupado(true); setError(''); setMensaje('');
    try { await accion(); setMensaje(texto); setForm(false); setRecarga(x => x + 1); }
    catch (e) { setError(String(e)); }
    finally { bloqueo.current = false; setOcupado(false); }
  }
  async function nuevaMascota() {
    if (bloqueo.current) return;
    setError(''); setEditId(null); setM(vaciaMascota);
    if (personal) {
      bloqueo.current = true; setOcupado(true);
      try { setClientes(await obtenerClientes(token)); }
      catch (e) { setError(String(e)); return; }
      finally { bloqueo.current = false; setOcupado(false); }
    }
    setForm(true);
  }
  function editarMascota(p: MascotaAPI) {
    setEditId(p.id); setM({ nombre: p.nombre, especie: p.especie, raza: p.raza ?? '', edad: p.edad == null ? '' : String(p.edad), propietarioId: p.propietarioId }); setForm(true);
  }
  function guardarMascota(e: FormEvent) {
    e.preventDefault();
    const datos = { nombre: m.nombre.trim(), especie: m.especie.trim(), raza: m.raza.trim() || null, edad: m.edad === '' ? null : Number(m.edad), ...(personal && editId === null ? { propietarioId: m.propietarioId } : {}) };
    void ejecutar(async () => { if (editId === null) await crearMascota(datos, token); else await actualizarMascota(editId, datos, token); }, 'Mascota guardada');
  }
  function abrirCita(p?: CitaAPI) {
    setEditId(p?.id ?? null); setC(p ? { mascotaId: String(p.mascotaId), fecha: p.fecha, hora: hora24(p.hora), motivo: p.motivo ?? '' } : vaciaCita); setForm(true);
  }
  function guardarCita(e: FormEvent) {
    e.preventDefault(); const datos = { mascotaId: Number(c.mascotaId), fecha: c.fecha, hora: c.hora, motivo: c.motivo.trim() };
    void ejecutar(async () => { if (editId === null) await crearCita(datos, token); else await actualizarCita(editId, datos, token); }, 'Cita guardada');
  }
  function estado(id: number, valor: EstadoCita) {
    if (valor === 'Cancelada' && !confirm('¿Cancelar esta cita?')) return;
    void ejecutar(async () => { await cambiarEstadoCita(id, valor, token); }, `Cita: ${valor}`);
  }
  if (vista === 'usuarios' && role !== 'editor') return null;
  return <section className="space-y-4">
    <div className="flex flex-wrap gap-2 justify-between items-center">
      <p className="text-sm text-slate-600">{vista === 'mascotas' ? `${mascotas.length} mascotas` : vista === 'citas' ? `${citas.length} citas` : `${usuarios.length} cuentas registradas`}</p>
      <div className="flex gap-2"><button className={secundario} disabled={ocupado || cargando} onClick={() => setRecarga(x => x + 1)}>Actualizar</button>
      {vista === 'mascotas' && <button className={boton} disabled={ocupado || cargando} onClick={() => void nuevaMascota()}>Registrar Mascota</button>}
      {vista === 'citas' && <button className={boton} disabled={ocupado || cargando || !mascotas.length} onClick={() => abrirCita()}>Agendar cita</button>}</div>
    </div>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
    {mensaje && <p role="status" className="rounded-lg bg-teal-50 p-3 text-teal-800">{mensaje}</p>}
    {cargando ? <p>Cargando información...</p> : <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      {vista === 'mascotas' && <table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{['Nombre','Especie','Raza','Edad','Propietario','Acciones'].map(t => <th className="p-4" key={t}>{t}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{mascotas.map(p => <tr key={p.id}><td className="p-4 font-semibold">{p.nombre}</td><td className="p-4">{p.especie}</td><td className="p-4">{p.raza ?? '—'}</td><td className="p-4">{p.edad ?? '—'}</td><td className="p-4">{p.propietario}</td><td className="p-4"><div className="flex gap-2"><button className={secundario} disabled={ocupado} onClick={() => editarMascota(p)}>Editar</button>{role === 'editor' && <button className={secundario + ' text-red-700'} disabled={ocupado} onClick={() => { if (confirm('¿Eliminar mascota?')) void ejecutar(async () => { await eliminarMascota(p.id, token); }, 'Mascota eliminada'); }}>Eliminar</button>}</div></td></tr>)}{!mascotas.length && <tr><td colSpan={6} className="p-4">No hay mascotas registradas.</td></tr>}</tbody></table>}
      {vista === 'citas' && <table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{['Mascota','Propietario','Fecha','Hora','Motivo','Estado','Acciones'].map(t => <th className="p-4" key={t}>{t}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{citas.map(p => <tr key={p.id}><td className="p-4 font-semibold">{p.mascota}</td><td className="p-4">{p.propietario}</td><td className="p-4">{p.fecha}</td><td className="p-4">{p.hora}</td><td className="p-4">{p.motivo}</td><td className="p-4"><span className="vet-stock">{p.estado}</span></td><td className="p-4"><div className="flex flex-wrap gap-2">{personal && ['Pendiente','Confirmada'].includes(p.estado) && <button className={secundario} disabled={ocupado} onClick={() => abrirCita(p)}>Editar</button>}{personal && p.estado === 'Pendiente' && <button className={boton} disabled={ocupado} onClick={() => estado(p.id,'Confirmada')}>Confirmar</button>}{personal && p.estado === 'Confirmada' && <button className={boton} disabled={ocupado} onClick={() => estado(p.id,'Finalizada')}>Finalizar</button>}{['Pendiente','Confirmada'].includes(p.estado) && <button className={secundario + ' text-red-700'} disabled={ocupado} onClick={() => estado(p.id,'Cancelada')}>Cancelar</button>}</div></td></tr>)}{!citas.length && <tr><td colSpan={7} className="p-4">No hay citas registradas.</td></tr>}</tbody></table>}
      {vista === 'usuarios' && <table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{['Nombre','Correo','Rol','Estado Cognito','Habilitada'].map(t => <th className="p-4" key={t}>{t}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{usuarios.map(u => <tr key={`${u.id}:${u.rol}`}><td className="p-4 font-semibold">{u.nombre}</td><td className="p-4">{u.email}</td><td className="p-4">{u.rol}</td><td className="p-4">{u.estado === 'FORCE_CHANGE_PASSWORD' ? 'Cambio de contraseña pendiente' : u.estado === 'CONFIRMED' ? 'Confirmada' : u.estado}</td><td className="p-4">{u.habilitado ? 'Sí' : 'No'}</td></tr>)}{!usuarios.length && <tr><td colSpan={5} className="p-4">No hay cuentas disponibles.</td></tr>}</tbody></table>}
    </div>}
    {vista === 'citas' && !cargando && !mascotas.length && <p className="text-sm text-slate-600">Registra una mascota antes de agendar una cita.</p>}
    {form && <div className="vet-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"><div role="dialog" aria-modal="true" aria-label={vista === 'mascotas' ? 'Formulario mascota' : 'Formulario cita'} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4"><h3 className="text-lg font-bold">{editId === null ? 'Registrar' : 'Editar'} {vista === 'mascotas' ? 'mascota' : 'cita'}</h3>{error && <p role="alert" className="text-red-700">{error}</p>}
      {vista === 'mascotas' ? <form onSubmit={guardarMascota} className="space-y-3"><label className="block">Nombre<input className={campo} required maxLength={255} value={m.nombre} onChange={e => setM({...m,nombre:e.target.value})}/></label><label className="block">Especie<input className={campo} required maxLength={255} value={m.especie} onChange={e => setM({...m,especie:e.target.value})}/></label><label className="block">Raza<input className={campo} maxLength={255} value={m.raza} onChange={e => setM({...m,raza:e.target.value})}/></label><label className="block">Edad (años)<input className={campo} type="number" min="0" step="1" max="2147483647" value={m.edad} onChange={e => setM({...m,edad:e.target.value})}/></label>{personal && editId === null && <label className="block">Propietario<select className={campo} required value={m.propietarioId} onChange={e => setM({...m,propietarioId:e.target.value})}><option value="">Seleccionar cliente</option>{clientes.map(u => <option key={u.id} value={u.id}>{u.email}</option>)}</select></label>}<div className="flex justify-end gap-2"><button type="button" className={secundario} disabled={ocupado} onClick={() => setForm(false)}>Cerrar</button><button className={boton} disabled={ocupado}>Guardar</button></div></form> : <form onSubmit={guardarCita} className="space-y-3"><label className="block">Mascota<select className={campo} required value={c.mascotaId} onChange={e => setC({...c,mascotaId:e.target.value})}><option value="">Seleccionar mascota</option>{mascotas.map(p => <option key={p.id} value={p.id}>{p.nombre} — {p.propietario}</option>)}</select></label><label className="block">Fecha<input className={campo} type="date" required value={c.fecha} onChange={e => setC({...c,fecha:e.target.value})}/></label><label className="block">Hora (Chile)<input className={campo} type="time" required value={c.hora} onChange={e => setC({...c,hora:e.target.value})}/></label><label className="block">Motivo<textarea className={campo} required maxLength={255} value={c.motivo} onChange={e => setC({...c,motivo:e.target.value})}/></label><div className="flex justify-end gap-2"><button type="button" className={secundario} disabled={ocupado} onClick={() => setForm(false)}>Cerrar</button><button className={boton} disabled={ocupado}>Guardar</button></div></form>}
    </div></div>}
  </section>;
}