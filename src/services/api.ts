const API_URL = import.meta.env.VITE_API_URL?.replace(/\/+$/, '');
export async function apiRequest<T>(endpoint: string, token: string, options: RequestInit = {}): Promise<T> {
  if (!API_URL) throw new Error('VITE_API_URL no está configurada');
  if (!token) throw new Error('No existe una sesión autenticada');
  const headers = new Headers(options.headers);
  headers.set('Content-Type', 'application/json');
  headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(`${API_URL}${endpoint}`, { ...options, headers });
  if (!response.ok) throw new Error(`Error HTTP: ${response.status}`);
  if (response.status === 204) return undefined as T;
  return await response.json() as T;
}
export interface ProductoAPI { id: number; name: string; description: string; price: number; stock: number }
export type ProductoRequest = Omit<ProductoAPI, 'id'>;
const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });
export const obtenerProductos = (token: string) => apiRequest<ProductoAPI[]>('/api/productos', token);
export const crearProducto = (producto: ProductoRequest, token: string) => apiRequest<ProductoAPI>('/api/productos', token, json('POST', producto));
export const actualizarProducto = (id: number, producto: ProductoRequest, token: string) => apiRequest<ProductoAPI>(`/api/productos/${id}`, token, json('PUT', producto));
export const eliminarProducto = (id: number, token: string) => apiRequest<void>(`/api/productos/${id}`, token, { method: 'DELETE' });
export interface MascotaAPI { id: number; nombre: string; especie: string; raza: string | null; edad: number | null; propietario: string; propietarioId: string }
export type MascotaRequest = Omit<MascotaAPI, 'id' | 'propietario' | 'propietarioId'> & { propietario?: string; propietarioId?: string };
export const obtenerMascotas = (token: string) => apiRequest<MascotaAPI[]>('/api/mascotas', token);
export const crearMascota = (datos: MascotaRequest, token: string) => apiRequest<MascotaAPI>('/api/mascotas', token, json('POST', datos));
export const registrarMascotaEnAWS = (datos: object, token: string) => apiRequest<MascotaAPI>('/api/mascotas', token, json('POST', datos));
export const actualizarMascota = (id: number, datos: MascotaRequest, token: string) => apiRequest<MascotaAPI>(`/api/mascotas/${id}`, token, json('PUT', datos));
export const eliminarMascota = (id: number, token: string) => apiRequest<void>(`/api/mascotas/${id}`, token, { method: 'DELETE' });
export type EstadoCita = 'Pendiente' | 'Confirmada' | 'Cancelada' | 'Finalizada';
export interface CitaAPI { id: number; mascotaId: number; mascota: string; propietarioId: string; propietario: string; fecha: string; hora: string; motivo: string | null; estado: EstadoCita }
export interface CitaRequest { mascotaId: number; fecha: string; hora: string; motivo: string; estado?: EstadoCita }
export const obtenerCitas = (token: string) => apiRequest<CitaAPI[]>('/api/citas', token);
export const crearCita = (datos: CitaRequest, token: string) => apiRequest<CitaAPI>('/api/citas', token, json('POST', datos));
export const actualizarCita = (id: number, datos: CitaRequest, token: string) => apiRequest<CitaAPI>(`/api/citas/${id}`, token, json('PUT', datos));
export const cambiarEstadoCita = (id: number, estado: EstadoCita, token: string) => apiRequest<CitaAPI>(`/api/citas/${id}/estado`, token, json('PUT', { estado }));
export interface UsuarioAPI { id: string; email: string; nombre: string; rol: string; estado: string; habilitado: boolean }
export const obtenerUsuarios = (token: string) => apiRequest<UsuarioAPI[]>('/api/admin/usuarios', token);
export const obtenerClientes = (token: string) => apiRequest<UsuarioAPI[]>('/api/veterinario/clientes', token);
export type EstadoCompra = 'PENDIENTE' | 'VALIDADA' | 'PAGADA' | 'RECHAZADA';
export interface CompraItemRequest { productoId: number; cantidad: number }
export interface CompraRequest { items: CompraItemRequest[] }
export interface CompraDetalleResponse { productoId: number; nombreProducto: string; cantidad: number; precioUnitario: number; subtotal: number }
export interface CompraResponse { id: string; clienteId: string; total: number; moneda: string; estado: EstadoCompra; motivoRechazo: string | null; simulacion: boolean; createdAt: string; updatedAt: string; items: CompraDetalleResponse[] }
export const crearCompra = (compra: CompraRequest, idempotencyKey: string, token: string) => apiRequest<CompraResponse>('/api/compras', token, { ...json('POST', compra), headers: { 'Idempotency-Key': idempotencyKey } });
export const obtenerHistorialCompras = (token: string) => apiRequest<CompraResponse[]>('/api/compras', token);
export const obtenerCompra = (id: string, token: string) => apiRequest<CompraResponse>(`/api/compras/${encodeURIComponent(id)}`, token);
export interface PerfilAPI { nombre: string; email: string; telefono: string; telefonoVerificado: boolean; verificacionPendiente: boolean }
export const obtenerPerfil = (token: string) => apiRequest<PerfilAPI>('/api/perfil', token);
export const actualizarPerfil = (datos: { nombre: string; telefono: string }, token: string) => apiRequest<PerfilAPI>('/api/perfil', token, json('PUT', datos));
export interface ClienteDashboardResponse {
  mascotas: MascotaAPI[];
  citas: CitaAPI[];
  compras: CompraResponse[];
}

export const obtenerDashboardCliente = (token: string) =>
  apiRequest<ClienteDashboardResponse>(
    '/api/bff/cliente/dashboard',
    token
  );
