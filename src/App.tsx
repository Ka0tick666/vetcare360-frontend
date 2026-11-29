import './App.css';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useAuth } from 'react-oidc-context';
import { 
  PawPrint, 
  LogOut, 
  Plus, 
  Trash2, 
  UserCheck, 
  Edit3, 
  ShoppingCart, 
  CheckCircle2, 
  Loader2,
  Dog,
  Calendar,
  Package,
  Users,
  X,
  Receipt,
  FileCheck
} from 'lucide-react';
import type { CompraResponse, CompraRequest } from './services/api';
import { crearCompra, obtenerHistorialCompras, obtenerProductos, crearProducto, actualizarProducto, eliminarProducto } from './services/api';

export type UserRole = 'editor' | 'veterinario' | 'cliente';

interface User {
  email: string;
  nombre: string;
  role: UserRole;
}

interface Producto {
  id: number;
  name: string;
  description: string;
  price: number;
  stock: number;
}

interface Mascota {
  id: number;
  nombre: string;
  especie: string;
  raza: string;
  edad: number;
  propietario: string;
}

interface Cita {
  id: number;
  mascota: string;
  propietario: string;
  fecha: string;
  hora: string;
  motivo: string;
}

interface UsuarioBD {
  id: number;
  nombre: string;
  email: string;
  rol: string;
}

interface CartItem {
  producto: Producto;
  cantidad: number;
}

interface Boleta {
  id: string;
  fecha: string;
  cliente: string;
  items: { nombre: string; cantidad: number; precioUnitario: number; subtotal: number }[];
  total: number;
}

export default function App() {
  const auth = useAuth();
  const token = auth.user?.access_token ?? '';
  const user = useMemo<User | null>(() => {
    if (!auth.isAuthenticated || !auth.user || auth.user.expired) return null;
    const profile = auth.user.profile;
    const raw = profile['cognito:groups'];
    const groups = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : [];
    const role: UserRole | null = groups.includes('Admin') ? 'editor' :
      groups.includes('Veterinario') ? 'veterinario' : groups.includes('Cliente') ? 'cliente' : null;
    if (!role) return null;
    return { email: profile.email ?? '', nombre: profile.name ?? profile.email ?? profile.sub, role };
  }, [auth.isAuthenticated, auth.user]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'mascotas' | 'citas' | 'productos' | 'usuarios' | 'boletas'>('productos');

  // Listas de datos
  const [productos, setProductos] = useState<Producto[]>([]);
  const [mascotas] = useState<Mascota[]>([]);
  const [citas] = useState<Cita[]>([]);
  const [usuariosBD] = useState<UsuarioBD[]>([]);
  const [compras, setCompras] = useState<CompraResponse[]>([]);
  const [comprando, setComprando] = useState(false);
  const [errorCompra, setErrorCompra] = useState<string | null>(null);
  const [errorHistorial, setErrorHistorial] = useState<string | null>(null);
  const intento = useRef<{ id: string; request: CompraRequest } | null>(null);
  const enviando = useRef(false);
  const sujeto = auth.user?.profile.sub;
  const sesion = useRef(sujeto);
  sesion.current = sujeto;

  // Carrito y boletas
  const [carrito, setCarrito] = useState<CartItem[]>([]);
  const [boletaActual, setBoletaActual] = useState<Boleta | null>(null);
  const [showCarritoModal, setShowCarritoModal] = useState(false);

  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Modales
  const [showModal, setShowModal] = useState(false);

  // Formulario Mascotas
  const [mNombre, setMNombre] = useState('');
  const [mEspecie, setMEspecie] = useState('');
  const [mRaza, setMRaza] = useState('');
  const [mEdad, setMEdad] = useState('');
  const [mPropietario, setMPropietario] = useState('');

  // Formulario Productos
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newStock, setNewStock] = useState('');

  const [editingProduct, setEditingProduct] = useState<Producto | null>(null);
  const [editPrice, setEditPrice] = useState<number>(0);
  const [editStock, setEditStock] = useState<number>(0);

  useEffect(() => {
    let cancelled = false;
    setProductos([]);
    setBoletaActual(null);
    setShowCarritoModal(false);
    setEditingProduct(null);
    setShowModal(false);
    if (!user || !token) return;
    setLoading(true);
    setErrorMessage(null);
    obtenerProductos(token).then(data => {
      if (!cancelled) setProductos(data);
    }).catch(error => {
      if (!cancelled) setErrorMessage(String(error));
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [user, token]);

  useEffect(() => {
    setCarrito([]);
    setCompras([]);
    setErrorCompra(null);
    setErrorHistorial(null);
    intento.current = null;
    enviando.current = false;
    setComprando(false);
    setActiveTab('productos');
  }, [sujeto]);

  useEffect(() => {
    if (user?.role !== 'cliente' || !token) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      try {
        const data = await obtenerHistorialCompras(token);
        if (!cancelled) {
          setCompras(data);
          setErrorHistorial(null);
          if (data.some(c => c.estado === 'PAGADA')) {
            const catalogo = await obtenerProductos(token);
            if (!cancelled) setProductos(catalogo);
          }
        }
      } catch (error) {
        if (!cancelled) setErrorHistorial(String(error));
      } finally {
        if (!cancelled) timer = setTimeout(refresh, 5000);
      }
    };
    void refresh();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [user?.role, sujeto, token, activeTab]);

  const showNotification = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(null), 3500);
  };

  const handleLogin = () => { void auth.signinRedirect().catch(error => setErrorMessage(String(error))); };
  const handleLogout = async () => {
    localStorage.removeItem('vetcare_user');
    localStorage.removeItem('idToken');
    await auth.removeUser();
    const domain = import.meta.env.VITE_COGNITO_DOMAIN;
    const clientId = import.meta.env.VITE_COGNITO_CLIENT_ID;
    window.location.href = `${domain}/logout?client_id=${encodeURIComponent(clientId)}&logout_uri=${encodeURIComponent(window.location.origin + '/')}`;
  };

  // --- CARRITO Y COMPRAS ---
  const handleAddToCart = (p: Producto) => {
    if (intento.current || enviando.current) return;
    if (p.stock <= 0) {
      alert('Producto agotado');
      return;
    }

    setCarrito(prev => {
      const existing = prev.find(item => item.producto.id === p.id);
      if (existing) {
        if (existing.cantidad >= p.stock) {
          alert(`Límite de stock disponible alcanzado (${p.stock}).`);
          return prev;
        }
        return prev.map(item => item.producto.id === p.id ? { ...item, cantidad: item.cantidad + 1 } : item);
      }
      return [...prev, { producto: p, cantidad: 1 }];
    });

    showNotification(`Añadido al carrito: ${p.name}`);
  };

  const handleUpdateCartQuantity = (prodId: number, delta: number) => {
    if (intento.current || enviando.current) return;
    setCarrito(prev => {
      return prev.map(item => {
        if (item.producto.id === prodId) {
          const newQty = item.cantidad + delta;
          if (newQty > item.producto.stock) {
            alert('Límite de stock alcanzado');
            return item;
          }
          return newQty > 0 ? { ...item, cantidad: newQty } : null;
        }
        return item;
      }).filter(Boolean) as CartItem[];
    });
  };

  const handleRemoveFromCart = (prodId: number) => {
    if (intento.current || enviando.current) return;
    setCarrito(prev => prev.filter(item => item.producto.id !== prodId));
  };

  const handleCheckout = async () => {
    if (user?.role !== 'cliente' || !token || !carrito.length || enviando.current) return;
    const owner = sujeto;
    enviando.current = true;
    setComprando(true);
    setErrorCompra(null);
    try {
      if (!intento.current) {
        intento.current = { id: crypto.randomUUID(), request: { items: carrito.map(i => ({ productoId: i.producto.id, cantidad: i.cantidad })) } };
      }
      const compra = await crearCompra(intento.current.request, intento.current.id, token);
      if (sesion.current !== owner) return;
      setCompras(prev => [compra, ...prev.filter(c => c.id !== compra.id)]);
      intento.current = null;
      setCarrito([]);
      setShowCarritoModal(false);
      setActiveTab('boletas');
      showNotification('Compra registrada. Consulta su estado en Mis compras.');
    } catch (error) {
      if (sesion.current === owner) setErrorCompra(`${String(error)}. Reintenta la misma compra para evitar duplicados.`);
    } finally {
      if (sesion.current === owner) { enviando.current = false; setComprando(false); }
    }
  };

  const handleAddMascota = (e: React.FormEvent) => {
    e.preventDefault();
    alert('Registro de mascotas pendiente de integración.');
  };

  const handleDeleteMascota = (_id: number) => {
    alert('Eliminación de mascotas pendiente de integración.');
  };

  const handleSaveEditProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !user || user.role === 'cliente') return;
    setErrorMessage(null);
    try {
      const { id, name, description } = editingProduct;
      const updated = await actualizarProducto(id, { name, description, price: editPrice, stock: editStock }, token);
      setProductos(prev => prev.map(p => p.id === id ? updated : p));
      setEditingProduct(null);
      showNotification('Producto actualizado');
    } catch (error) { setErrorMessage(String(error)); alert(String(error)); }
  };

  const handleAddProducto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || user.role === 'cliente') return;
    setErrorMessage(null);
    try {
      const saved = await crearProducto({ name: newName, description: newDesc || 'Sin descripción', price: Number(newPrice), stock: Number(newStock) }, token);
      setProductos(prev => [...prev, saved]);
      setShowModal(false);
      setNewName(''); setNewDesc(''); setNewPrice(''); setNewStock('');
      showNotification('Producto guardado');
    } catch (error) { setErrorMessage(String(error)); alert(String(error)); }
  };

  const handleDeleteProducto = async (id: number) => {
    if (user?.role !== 'editor' || !confirm('¿Eliminar producto?')) return;
    setErrorMessage(null);
    try {
      await eliminarProducto(id, token);
      setProductos(prev => prev.filter(p => p.id !== id));
      showNotification('Producto eliminado');
    } catch (error) { setErrorMessage(String(error)); }
  };

  if (auth.isLoading) return <div className="p-8 text-slate-900">Cargando sesión...</div>;

  if (!user) {
    return (
      <div className="vet-login min-h-screen flex items-center justify-center p-4">
        <div className="vet-login-card max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8">
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 bg-emerald-500/10 rounded-2xl flex items-center justify-center text-teal-700 mb-3 border border-emerald-500/20">
              <PawPrint className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">VetCare 360</h1>
            <p className="text-slate-600 text-sm mt-1">Plataforma de Gestión Veterinaria</p>
          </div>

          {(auth.error || errorMessage) && <p className="text-red-700 mb-4">{auth.error?.message || errorMessage}</p>}
          {auth.isAuthenticated ? (
            <><p className="text-red-700 mb-4">Cuenta sin rol autorizado o sesión expirada.</p><button onClick={handleLogout} className="w-full bg-slate-100 text-slate-900 py-3 rounded-lg">Cerrar sesión</button></>
          ) : (
            <button onClick={handleLogin} className="w-full bg-teal-700 hover:bg-teal-800 text-white py-3 rounded-lg">Iniciar sesión con Cognito</button>
          )}

          <div className="mt-8 pt-6 border-t border-slate-200 text-xs text-slate-600">
            <p className="font-semibold text-slate-700 mb-2">Cuentas disponibles:</p>
            <ul className="space-y-1 font-mono text-[11px]">
              <li><strong className="text-purple-700">Admin:</strong> admin@test.com</li>
              <li><strong className="text-blue-700">Veterinario:</strong> veterinario@test.com</li>
              <li><strong className="text-teal-700">Cliente:</strong> cliente@test.com</li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  const totalCarrito = carrito.reduce((sum, item) => sum + (item.producto.price * item.cantidad), 0);
  const totalCantidadCarrito = carrito.reduce((sum, item) => sum + item.cantidad, 0);

  return (
    <div className="vet-shell min-h-screen bg-slate-50 text-slate-800">
      <header className="vet-header bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-500/10 rounded-xl flex items-center justify-center text-teal-700 border border-emerald-500/20">
            <PawPrint className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-lg leading-none text-slate-900">VetCare 360</h1>
            <span className="text-xs text-teal-700 font-medium">Gestión y bienestar animal</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {user.role === 'cliente' && (
            <button
              onClick={() => setShowCarritoModal(true)}
              className="relative p-2.5 bg-teal-50 hover:bg-teal-100 text-teal-700 hover:text-slate-900 border border-emerald-500/30 rounded-xl transition-all flex items-center gap-2 text-xs font-bold"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>Carrito (${totalCarrito.toLocaleString('es-CL')})</span>
              {totalCantidadCarrito > 0 && (
                <span className="absolute -top-2 -right-2 bg-teal-600 text-white text-[10px] font-extrabold w-5 h-5 rounded-full flex items-center justify-center shadow">
                  {totalCantidadCarrito}
                </span>
              )}
            </button>
          )}

          <div className="text-right hidden sm:block">
            <p className="text-sm font-medium text-slate-900">{user.nombre}</p>
            <span className="inline-block px-2 py-0.5 text-[10px] font-bold rounded-full uppercase bg-emerald-500/20 text-teal-800 border border-emerald-500/30">
              Rol: {user.role === 'editor' ? 'Admin' : user.role}
            </span>
          </div>
          <button onClick={handleLogout} title="Cerrar Sesión" className="p-2 text-slate-600 hover:text-slate-900 rounded-lg">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Navegación por Pestañas */}
      <nav aria-label="Navegación principal" className="vet-nav bg-white border-b border-slate-200 px-6 flex gap-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('mascotas')}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'mascotas' ? 'border-emerald-500 text-teal-700 bg-emerald-500/5' : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Dog className="w-4 h-4" /> Mascotas
        </button>

        <button
          onClick={() => setActiveTab('citas')}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'citas' ? 'border-emerald-500 text-teal-700 bg-emerald-500/5' : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Calendar className="w-4 h-4" /> Citas Médicas
        </button>

        <button
          onClick={() => setActiveTab('productos')}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'productos' ? 'border-emerald-500 text-teal-700 bg-emerald-500/5' : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Package className="w-4 h-4" /> Productos e Inventario
        </button>

        {user.role === 'cliente' && (
          <button
            onClick={() => setActiveTab('boletas')}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'boletas' ? 'border-emerald-500 text-teal-700 bg-emerald-500/5' : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Receipt className="w-4 h-4" /> Mis compras
          </button>
        )}

        {user.role === 'editor' && (
          <button
            onClick={() => setActiveTab('usuarios')}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'usuarios' ? 'border-purple-500 text-purple-700 bg-purple-500/5' : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-4 h-4" /> Cuentas Registradas (Admin)
          </button>
        )}
      </nav>

      <main className="vet-main flex-1 p-6 max-w-7xl w-full mx-auto">
        {errorMessage && <p role="alert" className="mb-4 p-4 text-red-700 bg-red-500/10 rounded-xl">{errorMessage}</p>}
        {activeTab !== 'productos' && activeTab !== 'boletas' && <p className="mb-4 text-amber-800">Módulo pendiente de integración con el backend. Datos aún no disponibles.</p>}
        {successMessage && (
          <div className="mb-4 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-3 text-teal-700">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm font-semibold">{successMessage}</p>
          </div>
        )}

        <div className="mb-6 p-4 rounded-xl bg-white border border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <UserCheck className="w-5 h-5 text-teal-700" />
            <p className="text-sm text-slate-700">
              Conectado como <strong className="text-slate-900">{user.email}</strong> ({user.role}).
            </p>
          </div>

          {user.role !== 'cliente' && activeTab !== 'citas' && activeTab !== 'usuarios' && (
            <button 
              onClick={() => setShowModal(true)}
              className="flex items-center gap-1.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold px-3 py-2 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" /> 
              {activeTab === 'mascotas' && 'Registrar Mascota'}
              {activeTab === 'productos' && 'Nuevo Producto'}
            </button>
          )}
        </div>

        <section className="vet-intro">
          <div><p className="vet-eyebrow">VETCARE 360 / {user.role === 'cliente' ? 'MI ESPACIO' : 'GESTIÓN CLÍNICA'}</p>
          <h2>{activeTab === 'productos' ? (user.role === 'cliente' ? 'Todo para tu mascota' : 'Inventario de productos') : activeTab === 'boletas' ? 'Mis compras' : activeTab === 'mascotas' ? 'Mascotas' : activeTab === 'citas' ? 'Citas médicas' : 'Usuarios'}</h2>
          <p>{activeTab === 'productos' ? (user.role === 'cliente' ? 'Encuentra productos para el cuidado y bienestar de tu mascota.' : 'Administra el catálogo, los precios y las existencias.') : 'Consulta la información disponible en tu cuenta.'}</p></div>
          <PawPrint aria-hidden="true" className="vet-intro-icon" />
        </section>

        {loading ? (
          <div className="flex flex-col items-center justify-center p-12 text-slate-600">
            <Loader2 className="w-8 h-8 animate-spin text-teal-700 mb-2" />
            <p className="text-sm">Sincronizando datos...</p>
          </div>
        ) : (
          <>
            {/* VISTA 1: MASCOTAS */}
            {activeTab === 'mascotas' && (
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-sm">
                <table className="w-full text-left text-sm text-slate-700">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                    <tr>
                      <th className="p-4">ID</th>
                      <th className="p-4">Nombre</th>
                      <th className="p-4">Especie</th>
                      <th className="p-4">Raza</th>
                      <th className="p-4">Edad</th>
                      <th className="p-4">Propietario</th>
                      {user.role !== 'cliente' && <th className="p-4 text-right">Acciones</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {mascotas.map((m) => (
                      <tr key={m.id} className="hover:bg-teal-50/40">
                        <td className="p-4 font-mono text-xs text-slate-500">#{m.id}</td>
                        <td className="p-4 font-bold text-slate-900 capitalize">{m.nombre}</td>
                        <td className="p-4">{m.especie}</td>
                        <td className="p-4 text-slate-600">{m.raza}</td>
                        <td className="p-4">{m.edad} años</td>
                        <td className="p-4 text-teal-700 font-medium">{m.propietario}</td>
                        {user.role !== 'cliente' && (
                          <td className="p-4 text-right">
                            <button 
                              onClick={() => handleDeleteMascota(m.id)}
                              className="p-1.5 bg-slate-50 hover:bg-red-600/20 text-slate-600 hover:text-red-700 border border-slate-200 rounded-lg"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* VISTA 2: CITAS MÉDICAS */}
            {activeTab === 'citas' && (
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-sm">
                <table className="w-full text-left text-sm text-slate-700">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                    <tr>
                      <th className="p-4">ID</th>
                      <th className="p-4">Mascota</th>
                      <th className="p-4">Propietario</th>
                      <th className="p-4">Fecha</th>
                      <th className="p-4">Hora</th>
                      <th className="p-4">Motivo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {citas.map((c) => (
                      <tr key={c.id} className="hover:bg-teal-50/40">
                        <td className="p-4 font-mono text-xs text-slate-500">#{c.id}</td>
                        <td className="p-4 font-bold text-slate-900 capitalize">{c.mascota}</td>
                        <td className="p-4">{c.propietario}</td>
                        <td className="p-4 text-teal-700">{c.fecha}</td>
                        <td className="p-4">{c.hora}</td>
                        <td className="p-4 text-slate-600">{c.motivo}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* VISTA 3: PRODUCTOS */}
            {activeTab === 'productos' && user.role === 'cliente' && (
              <section className="vet-catalog" aria-label="Catálogo de productos">
                {productos.length === 0 && <p>No hay productos disponibles.</p>}
                {productos.map(p => (
                  <article key={p.id} className="vet-product">
                    <div className="vet-product-top"><div className="vet-product-icon"><Package aria-hidden="true" /></div><span className={p.stock > 0 ? 'vet-stock' : 'vet-stock vet-stock-out'}>{p.stock > 0 ? `${p.stock} un.` : 'Agotado'}</span></div>
                    <h3>{p.name}</h3><p className="vet-description">{p.description}</p>
                    <div className="vet-product-bottom"><strong>${p.price.toLocaleString('es-CL')}</strong><button onClick={() => handleAddToCart(p)} disabled={p.stock === 0 || comprando || !!errorCompra} className="vet-buy"><ShoppingCart className="w-4 h-4" /> Agregar al Carrito</button></div>
                  </article>
                ))}
              </section>
            )}
            {activeTab === 'productos' && user.role !== 'cliente' && (
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-sm">
                <table className="w-full text-left text-sm text-slate-700">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                    <tr>
                      <th className="p-4">ID</th>
                      <th className="p-4">Nombre Producto</th>
                      <th className="p-4">Descripción</th>
                      <th className="p-4">Precio</th>
                      <th className="p-4">Stock</th>
                      <th className="p-4 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {productos.map((p) => (
                      <tr key={p.id} className="hover:bg-teal-50/40">
                        <td className="p-4 font-mono text-xs text-slate-500">#{p.id}</td>
                        <td className="p-4 font-bold text-slate-900 capitalize">{p.name}</td>
                        <td className="p-4 text-slate-600">{p.description}</td>
                        <td className="p-4 text-teal-700 font-medium">${p.price.toLocaleString('es-CL')}</td>
                        <td className="p-4">
                          <span className={`px-2 py-0.5 text-xs font-semibold rounded-full ${
                            p.stock === 0 ? 'bg-red-500/20 text-red-700 border border-red-500/30' :
                            p.stock <= 5 ? 'bg-amber-500/20 text-amber-800 border border-amber-500/30' :
                            'bg-slate-50 text-slate-700 border border-slate-200'
                          }`}>
                            {p.stock === 0 ? 'Agotado' : `${p.stock} un.`}
                          </span>
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <>
                                <button
                                  aria-label="Editar producto" onClick={() => { setEditingProduct(p); setEditStock(p.stock); setEditPrice(p.price); }}
                                  className="p-1.5 bg-slate-50 hover:bg-blue-600/20 text-slate-600 hover:text-blue-700 border border-slate-200 rounded-lg"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                {user.role === 'editor' && (
                                  <button 
                                    aria-label="Eliminar producto" onClick={() => handleDeleteProducto(p.id)}
                                    className="p-1.5 bg-slate-50 hover:bg-red-600/20 text-slate-600 hover:text-red-700 border border-slate-200 rounded-lg"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* VISTA 4: MIS BOLETAS */}
            {activeTab === 'boletas' && user.role === 'cliente' && (
              <div className="space-y-4">
                {errorHistorial && <p role="alert" className="text-red-700">No se pudo actualizar el historial: {errorHistorial}</p>}
                <p className="text-xs text-slate-600">Actualización automática cada 5 segundos. Pagos simulados.</p>
                {compras.length === 0 && !errorHistorial && <p className="text-slate-600">No hay compras registradas o el historial está cargando.</p>}
                {compras.map(c => (
                  <div key={c.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="font-mono text-xs">{c.id}</span>
                      <span className={c.estado === 'PAGADA' ? 'text-teal-700' : c.estado === 'RECHAZADA' ? 'text-red-700' : 'text-amber-800'}>{c.estado}</span>
                    </div>
                    <p className="text-xs text-slate-600">{new Date(c.createdAt).toLocaleString('es-CL')}</p>
                    <p>{c.items.map(i => `${i.cantidad}x ${i.nombreProducto}`).join(', ')}</p>
                    {c.motivoRechazo && <p className="text-red-700">{c.motivoRechazo}</p>}
                    <p className="font-bold">Total: ${c.total.toLocaleString('es-CL')}</p>
                    {c.estado === 'PAGADA' && <button className="text-teal-700 flex gap-2" onClick={() => setBoletaActual({ id: c.id, fecha: new Date(c.updatedAt).toLocaleString('es-CL'), cliente: user.email, total: c.total, items: c.items.map(i => ({ nombre: i.nombreProducto, cantidad: i.cantidad, precioUnitario: i.precioUnitario, subtotal: i.subtotal })) })}><FileCheck className="w-4 h-4" /> Ver comprobante simulado</button>}
                  </div>
                ))}
              </div>
            )}

            {/* VISTA 5: USUARIOS */}
            {activeTab === 'usuarios' && user.role === 'editor' && (
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-sm">
                <table className="w-full text-left text-sm text-slate-700">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                    <tr>
                      <th className="p-4">ID</th>
                      <th className="p-4">Nombre Usuario</th>
                      <th className="p-4">Correo</th>
                      <th className="p-4">Rol Asignado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {usuariosBD.map((u) => (
                      <tr key={u.id} className="hover:bg-teal-50/40">
                        <td className="p-4 font-mono text-xs text-slate-500">#{u.id}</td>
                        <td className="p-4 font-bold text-slate-900">{u.nombre}</td>
                        <td className="p-4 text-teal-700">{u.email}</td>
                        <td className="p-4">
                          <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-purple-500/20 text-purple-800 border border-purple-500/30 uppercase">
                            {u.rol}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </main>

      {/* MODAL REGISTRAR MASCOTA / PRODUCTO */}
      {showModal && (
        <div className="vet-overlay fixed inset-0 bg-slate-900/40 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 max-w-md w-full shadow-2xl">
            <div className="flex justify-between items-center mb-4 border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {activeTab === 'mascotas' ? 'Registrar nueva mascota' : 'Nuevo Producto'}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-slate-600 hover:text-slate-900">
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeTab === 'mascotas' ? (
              <form onSubmit={handleAddMascota} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nombre</label>
                  <input
                    type="text"
                    required
                    value={mNombre}
                    onChange={(e) => setMNombre(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Especie</label>
                  <input
                    type="text"
                    required
                    value={mEspecie}
                    onChange={(e) => setMEspecie(e.target.value)}
                    placeholder="Perro, Gato..."
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Raza</label>
                  <input
                    type="text"
                    required
                    value={mRaza}
                    onChange={(e) => setMRaza(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Edad (años)</label>
                  <input
                    type="number"
                    required
                    value={mEdad}
                    onChange={(e) => setMEdad(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Propietario</label>
                  <input
                    type="text"
                    required
                    value={mPropietario}
                    onChange={(e) => setMPropietario(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                  />
                </div>
                <div className="pt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="w-1/2 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2 rounded-lg text-sm font-semibold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="w-1/2 bg-teal-700 hover:bg-teal-800 text-white py-2 rounded-lg text-sm font-semibold"
                  >
                    añadir
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleAddProducto} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nombre Producto</label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Descripción</label>
                  <input
                    type="text"
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Precio</label>
                  <input
                    type="number"
                    required
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Stock Inicial</label>
                  <input
                    type="number"
                    required
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                  />
                </div>
                <div className="pt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="w-1/2 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2 rounded-lg text-sm font-semibold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="w-1/2 bg-teal-700 hover:bg-teal-800 text-white py-2 rounded-lg text-sm font-semibold"
                  >
                    Guardar Producto
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL EDITAR PRODUCTO */}
      {editingProduct && (
        <div className="vet-overlay fixed inset-0 bg-slate-900/40 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <div className="flex justify-between items-center mb-4 border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Editar Producto</h3>
              <button onClick={() => setEditingProduct(null)} className="text-slate-600 hover:text-slate-900">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEditProduct} className="space-y-4">
              <p className="text-sm font-bold text-teal-700">{editingProduct.name}</p>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Precio ($)</label>
                <input
                  type="number"
                  required
                  value={editPrice}
                  onChange={(e) => setEditPrice(Number(e.target.value))}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Stock Disponible</label>
                <input
                  type="number"
                  required
                  value={editStock}
                  onChange={(e) => setEditStock(Number(e.target.value))}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none"
                />
              </div>
              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="w-1/2 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2 rounded-lg text-sm font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="w-1/2 bg-teal-700 hover:bg-teal-800 text-white py-2 rounded-lg text-sm font-semibold"
                >
                  Actualizar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CARRITO */}
      {showCarritoModal && (
        <div className="vet-overlay fixed inset-0 bg-slate-900/40 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 max-w-lg w-full shadow-2xl flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center mb-4 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2 text-slate-900 font-bold">
                <ShoppingCart className="w-5 h-5 text-teal-700" />
                <h3>Carrito de Compras</h3>
              </div>
              <button onClick={() => setShowCarritoModal(false)} className="text-slate-600 hover:text-slate-900">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {carrito.length === 0 ? (
                <p className="text-center text-slate-600 text-sm py-8">El carrito está vacío.</p>
              ) : (
                carrito.map(item => (
                  <div key={item.producto.id} className="bg-white border border-slate-200 p-3 rounded-xl flex items-center justify-between">
                    <div>
                      <p className="font-bold text-slate-900 text-sm">{item.producto.name}</p>
                      <p className="text-xs text-teal-700 font-medium">
                        ${item.producto.price.toLocaleString('es-CL')} x {item.cantidad} = ${(item.producto.price * item.cantidad).toLocaleString('es-CL')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center bg-slate-50 border border-slate-200 rounded-lg">
                        <button
                          onClick={() => handleUpdateCartQuantity(item.producto.id, -1)}
                          disabled={comprando || !!errorCompra}
                          className="px-2 py-1 text-slate-700 hover:text-slate-900 font-bold"
                        >
                          -
                        </button>
                        <span className="px-2 text-xs font-semibold text-slate-900">{item.cantidad}</span>
                        <button
                          onClick={() => handleUpdateCartQuantity(item.producto.id, 1)}
                          disabled={comprando || !!errorCompra}
                          className="px-2 py-1 text-slate-700 hover:text-slate-900 font-bold"
                        >
                          +
                        </button>
                      </div>
                      <button
                        onClick={() => handleRemoveFromCart(item.producto.id)}
                          disabled={comprando || !!errorCompra}
                        className="p-1.5 text-slate-600 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {carrito.length > 0 && (
              <div className="pt-4 border-t border-slate-200 mt-4">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-slate-700 font-medium">Total:</span>
                  <span className="text-xl font-bold text-teal-700">${totalCarrito.toLocaleString('es-CL')}</span>
                </div>
                {errorCompra && <p role="alert" className="text-red-700 text-sm mb-3">{errorCompra}</p>}
                <button
                  disabled={comprando}
                  onClick={handleCheckout}
                  className="w-full bg-teal-700 hover:bg-teal-800 text-white py-2.5 rounded-xl text-sm font-bold shadow-sm transition-colors"
                >
                  {comprando ? 'Enviando...' : errorCompra ? 'Reintentar compra' : 'Confirmar compra simulada'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL VER BOLETA */}
      {boletaActual && (
        <div className="vet-overlay fixed inset-0 bg-slate-900/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-md w-full shadow-2xl">
            <div className="flex justify-between items-start mb-4 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-teal-700" /> Comprobante simulado (no tributario)
                </h3>
                <p className="text-xs text-slate-600 font-mono mt-0.5">{boletaActual.id}</p>
              </div>
              <button onClick={() => setBoletaActual(null)} className="text-slate-600 hover:text-slate-900">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-700">
              <div className="flex justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-600">Cliente:</span>
                <span className="font-semibold text-slate-900">{boletaActual.cliente}</span>
              </div>
              <div className="flex justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-600">Fecha:</span>
                <span className="font-semibold text-slate-900">{boletaActual.fecha}</span>
              </div>

              <div className="py-2">
                <p className="font-semibold text-slate-600 mb-2">Detalle de Productos:</p>
                <div className="space-y-1.5">
                  {boletaActual.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between text-slate-700">
                      <span>{item.cantidad}x {item.nombre}</span>
                      <span>${item.subtotal.toLocaleString('es-CL')}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-between items-center text-sm font-bold">
                <span className="text-slate-900">Total Pagado:</span>
                <span className="text-teal-700 text-lg">${boletaActual.total.toLocaleString('es-CL')}</span>
              </div>
            </div>

            <button
              onClick={() => setBoletaActual(null)}
              className="w-full mt-6 bg-slate-50 hover:bg-slate-100 text-slate-900 py-2 rounded-xl text-xs font-semibold border border-slate-200"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}