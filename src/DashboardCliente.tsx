import { useEffect, useState } from 'react';
import { Dog, Calendar, Receipt, RefreshCw } from 'lucide-react';
import { obtenerDashboardCliente } from './services/api';
import type { ClienteDashboardResponse } from './services/api';

export default function DashboardCliente({ token }: { token: string }) {
  const [datos, setDatos] = useState<ClienteDashboardResponse | null>(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    let activo = true;

    setCargando(true);
    setError('');
    setDatos(null);

    obtenerDashboardCliente(token)
      .then(data => {
        if (activo) setDatos(data);
      })
      .catch(e => {
        if (activo) setError(String(e));
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => { activo = false; };
  }, [token, recarga]);

  const indicadores = datos ? [
    {
      titulo: 'Mis mascotas',
      total: datos.mascotas.length,
      detalle: 'Mascotas registradas',
      Icono: Dog
    },
    {
      titulo: 'Mis citas',
      total: datos.citas.length,
      detalle: `${datos.citas.filter(c => c.estado === 'Pendiente').length} pendientes`,
      Icono: Calendar
    },
    {
      titulo: 'Mis compras',
      total: datos.compras.length,
      detalle: `${datos.compras.filter(c => c.estado === 'PAGADA').length} pagadas`,
      Icono: Receipt
    }
  ] : [];

  return (
    <section className="space-y-6">
      <div className="flex justify-between items-center gap-4">
        <div>
          <h3 className="text-xl font-bold text-slate-900">
            Resumen de mi cuenta
          </h3>
          <p className="text-sm text-slate-600">
            Toda tu actividad en un solo lugar.
          </p>
        </div>

        <button
          disabled={cargando}
          onClick={() => setRecarga(x => x + 1)}
          className="flex items-center gap-2 bg-teal-700 text-white rounded-lg px-4 py-2 disabled:opacity-50"
        >
          <RefreshCw className="w-4 h-4" />
          Actualizar
        </button>
      </div>

      {cargando && <p>Cargando resumen...</p>}
      {error && <p role="alert" className="text-red-700">{error}</p>}

      {datos && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {indicadores.map(({ titulo, total, detalle, Icono }) => (
              <article key={titulo} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <Icono className="w-7 h-7 text-teal-700" />
                <h4 className="text-sm text-slate-600">{titulo}</h4>
                <p className="text-3xl font-bold text-slate-900">{total}</p>
                <p className="text-xs text-slate-600">{detalle}</p>
              </article>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="font-bold text-slate-900">Mis mascotas</h3>

            {datos.mascotas.length === 0 && <p>No hay mascotas registradas.</p>}

            {datos.mascotas.map(m => (
              <div key={m.id} className="flex justify-between border-b border-slate-100 py-2">
                <span className="font-medium">{m.nombre}</span>
                <span className="text-slate-600">{m.especie}</span>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="font-bold text-slate-900">Citas medicas</h3>

            {datos.citas.length === 0 && <p>No hay citas registradas.</p>}

            {datos.citas.slice(0, 5).map(c => (
              <div key={c.id} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 py-2">
                <span>{c.mascota} - {c.fecha} {c.hora}</span>
                <span className="text-teal-700">{c.estado}</span>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="font-bold text-slate-900">Ultimas compras</h3>

            {datos.compras.length === 0 && <p>No hay compras registradas.</p>}

            {datos.compras.slice(0, 5).map(c => (
              <div key={c.id} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 py-2">
                <span>${c.total.toLocaleString('es-CL')}</span>
                <span className="text-teal-700">{c.estado}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
