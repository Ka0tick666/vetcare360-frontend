import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { UserRound } from 'lucide-react';
import { obtenerPerfil, actualizarPerfil } from './services/api';
import type { PerfilAPI } from './services/api';
import type { UserRole } from './App';

export default function Perfil({ token, role, onNombre }: { token: string; role: UserRole; onNombre: (nombre: string) => void }) {
  const [perfil, setPerfil] = useState<PerfilAPI | null>(null);
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [pendiente, setPendiente] = useState(false);
  const cargar = (p: PerfilAPI) => { setPerfil(p); setNombre(p.nombre); setTelefono(p.telefono); };
  useEffect(() => {
    let activo = true;
    obtenerPerfil(token).then(p => { if (activo) cargar(p); }).catch(() => { if (activo) setError('No se pudo cargar el perfil. Vuelve a iniciar sesión.'); });
    return () => { activo = false; };
  }, [token]);
  async function guardar(e: FormEvent) {
    e.preventDefault(); if (ocupado) return;
    setOcupado(true); setError(''); setMensaje('');
    try {
      const p = await actualizarPerfil({ nombre: nombre.trim(), telefono: telefono.trim() }, token);
      cargar(p); onNombre(p.nombre); setPendiente(p.verificacionPendiente);
      setMensaje(p.verificacionPendiente ? 'Nombre actualizado. Confirma el teléfono con el código enviado por Cognito.' : 'Datos actualizados.');
    } catch { setError('No se pudieron guardar los datos. Revisa el teléfono y tu sesión.'); }
    finally { setOcupado(false); }
  }
  async function verificar(e: FormEvent) {
    e.preventDefault(); if (ocupado) return;
    setOcupado(true); setError(''); setMensaje('');
    try {
      const region = new URL(import.meta.env.VITE_COGNITO_AUTHORITY).hostname.split('.')[1];
      const r = await fetch(`https://cognito-idp.${region}.amazonaws.com/`, { method: 'POST', headers: { 'Content-Type': 'application/x-amz-json-1.1', 'X-Amz-Target': 'AWSCognitoIdentityProviderService.VerifyUserAttribute' }, body: JSON.stringify({ AccessToken: token, AttributeName: 'phone_number', Code: codigo.trim() }) });
      if (!r.ok) throw new Error();
      cargar(await obtenerPerfil(token)); setPendiente(false); setCodigo(''); setMensaje('Teléfono verificado.');
    } catch { setError('No se pudo verificar el teléfono. Revisa el código.'); }
    finally { setOcupado(false); }
  }
  const campo = 'w-full border border-slate-200 rounded-lg px-3 py-2 bg-white';
  return <section className="vet-profile bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
    <div className="flex items-center gap-4"><div className="vet-product-icon"><UserRound /></div><div><h3 className="font-bold text-lg">{perfil?.nombre || perfil?.email || 'Mis datos'}</h3><p className="text-sm text-teal-700">{role === 'editor' ? 'Administrador' : role === 'veterinario' ? 'Veterinario' : 'Cliente'}</p></div></div>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {mensaje && <p role="status" className="text-teal-700">{mensaje}</p>}
    {!perfil ? <p>{error ? 'Vuelve a abrir Mi perfil para reintentar.' : 'Cargando datos...'}</p> : <form onSubmit={guardar} className="space-y-4">
      <label className="block text-sm">Nombre completo<input className={campo} value={nombre} onChange={e => setNombre(e.target.value)} required maxLength={100} disabled={ocupado}/></label>
      <label className="block text-sm">Correo electrónico<input className={campo} value={perfil.email} readOnly /></label>
      <label className="block text-sm">Teléfono<input className={campo} type="tel" placeholder="+56912345678" value={telefono} onChange={e => setTelefono(e.target.value)} disabled={ocupado}/></label>
      <p className="text-xs text-slate-600">{perfil.telefonoVerificado ? 'Teléfono verificado' : 'Teléfono sin verificar'} · Usa formato internacional.</p>
      <button className="vet-buy" disabled={ocupado}>{ocupado ? 'Guardando...' : 'Guardar cambios'}</button>
    </form>}
    {(pendiente || (perfil?.telefono && !perfil.telefonoVerificado)) && <form onSubmit={verificar} className="space-y-3"><label className="block text-sm">Código de verificación<input className={campo} value={codigo} onChange={e => setCodigo(e.target.value)} required autoComplete="one-time-code" /></label><button className="vet-buy" disabled={ocupado}>Verificar teléfono</button></form>}
    <CambioPassword token={token} />
  </section>;
}

function CambioPassword({ token }: { token: string }) {
  const [actual, setActual] = useState(''); const [nueva, setNueva] = useState(''); const [confirmacion, setConfirmacion] = useState('');
  const [mensaje, setMensaje] = useState(''); const [ocupado, setOcupado] = useState(false);
  async function cambiar(e: FormEvent) {
    e.preventDefault(); if (ocupado) return;
    if (nueva !== confirmacion) { setMensaje('Las contraseñas no coinciden.'); return; }
    setOcupado(true); setMensaje('');
    try {
      const region = new URL(import.meta.env.VITE_COGNITO_AUTHORITY).hostname.split('.')[1];
      const r = await fetch(`https://cognito-idp.${region}.amazonaws.com/`, { method: 'POST', headers: { 'Content-Type': 'application/x-amz-json-1.1', 'X-Amz-Target': 'AWSCognitoIdentityProviderService.ChangePassword' }, body: JSON.stringify({ AccessToken: token, PreviousPassword: actual, ProposedPassword: nueva }) });
      if (!r.ok) throw new Error();
      setMensaje('Contraseña actualizada.');
    } catch { setMensaje('No se pudo cambiar la contraseña. Revisa la contraseña actual y los requisitos de Cognito.'); }
    finally { setActual(''); setNueva(''); setConfirmacion(''); setOcupado(false); }
  }
  const campo = 'w-full border border-slate-200 rounded-lg px-3 py-2';
  return <details className="border-t border-slate-200 pt-4"><summary className="cursor-pointer font-semibold">Cambiar contraseña</summary><form onSubmit={cambiar} className="space-y-3 mt-4">
    <label className="block text-sm">Contraseña actual<input className={campo} type="password" autoComplete="current-password" value={actual} onChange={e => setActual(e.target.value)} required /></label>
    <label className="block text-sm">Nueva contraseña<input className={campo} type="password" autoComplete="new-password" value={nueva} onChange={e => setNueva(e.target.value)} required /></label>
    <label className="block text-sm">Confirmar contraseña<input className={campo} type="password" autoComplete="new-password" value={confirmacion} onChange={e => setConfirmacion(e.target.value)} required /></label>
    <button className="vet-buy" disabled={ocupado}>Cambiar contraseña</button>{mensaje && <p role="status" className="text-sm">{mensaje}</p>}
  </form></details>;
}