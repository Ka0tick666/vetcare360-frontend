
const API_URL = import.meta.env.VITE_API_URL?.replace(/\/+$/, '');

export async function apiRequest<T>(
  endpoint: string,
  token: string,
  options: RequestInit = {}
): Promise<T> {

  if (!API_URL) {
    throw new Error('VITE_API_URL no está configurada');
  }

  if (!token) {
    throw new Error('No existe una sesión autenticada');
  }

  const headers = new Headers(options.headers);

  headers.set('Content-Type', 'application/json');
  headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers
  });

  if (!response.ok) {
    throw new Error(`Error HTTP: ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return await response.json() as T;
}

// ==========================================
// PRODUCTOS
// ==========================================

export interface ProductoAPI {
  id: number;
  name: string;
  description: string;
  price: number;
  stock: number;
}

export type ProductoRequest = Omit<ProductoAPI, 'id'>;

export const obtenerProductos = (token: string) =>
  apiRequest<ProductoAPI[]>('/api/productos', token);

export const crearProducto = (
  producto: ProductoRequest,
  token: string
) =>
  apiRequest<ProductoAPI>('/api/productos', token, {
    method: 'POST',
    body: JSON.stringify(producto)
  });

export const actualizarProducto = (
  id: number,
  producto: ProductoRequest,
  token: string
) =>
  apiRequest<ProductoAPI>(`/api/productos/${id}`, token, {
    method: 'PUT',
    body: JSON.stringify(producto)
  });

export const eliminarProducto = (
  id: number,
  token: string
) =>
  apiRequest<void>(`/api/productos/${id}`, token, {
    method: 'DELETE'
  });

// ==========================================
// MASCOTAS
// ==========================================

export const registrarMascotaEnAWS = (
  datosMascota: object,
  token: string
) =>
  apiRequest('/api/mascotas', token, {
    method: 'POST',
    body: JSON.stringify({
      ...datosMascota,
      timestamp: new Date().toISOString(),
      origen: 'FRONTEND_REACT'
    })
  });

// ==========================================
// COMPRAS Y PAGOS
// ==========================================

export type EstadoCompra =
  | 'PENDIENTE'
  | 'VALIDADA'
  | 'PAGADA'
  | 'RECHAZADA';

export interface CompraItemRequest {
  productoId: number;
  cantidad: number;
}

export interface CompraRequest {
  items: CompraItemRequest[];
}

export interface CompraDetalleResponse {
  productoId: number;
  nombreProducto: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

export interface CompraResponse {
  id: string;
  clienteId: string;
  total: number;
  moneda: string;
  estado: EstadoCompra;
  motivoRechazo: string | null;
  simulacion: boolean;
  createdAt: string;
  updatedAt: string;
  items: CompraDetalleResponse[];
}

// Registrar una nueva compra
export const crearCompra = (
  compra: CompraRequest,
  idempotencyKey: string,
  token: string
) =>
  apiRequest<CompraResponse>('/api/compras', token, {
    method: 'POST',
    headers: {
      'Idempotency-Key': idempotencyKey
    },
    body: JSON.stringify(compra)
  });

// Obtener historial del cliente autenticado
export const obtenerHistorialCompras = (token: string) =>
  apiRequest<CompraResponse[]>('/api/compras', token);

// Consultar el estado de una compra
export const obtenerCompra = (
  id: string,
  token: string
) =>
  apiRequest<CompraResponse>(
    `/api/compras/${encodeURIComponent(id)}`,
    token
  );
