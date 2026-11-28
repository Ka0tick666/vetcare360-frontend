
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup
} from '@testing-library/react';

import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi
} from 'vitest';

import { useAuth } from 'react-oidc-context';
import {
  obtenerProductos,
  obtenerHistorialCompras
} from '../services/api';

import App from '../App';

vi.mock('react-oidc-context', () => ({
  useAuth: vi.fn()
}));

vi.mock('../services/api', () => ({
  obtenerProductos: vi.fn(),
  crearProducto: vi.fn(),
  actualizarProducto: vi.fn(),
  eliminarProducto: vi.fn(),
  crearCompra: vi.fn(),
  obtenerCompra: vi.fn(),
  obtenerHistorialCompras: vi.fn()
}));

const signinRedirect = vi.fn();
const removeUser = vi.fn();

function configurarSesion(
  grupo?: string,
  error?: Error,
  expired = false
) {
  vi.mocked(useAuth).mockReturnValue({
    isLoading: false,
    isAuthenticated: Boolean(grupo),
    error,
    signinRedirect,
    removeUser,
    user: grupo
      ? {
          access_token: 'token-simulado-test',
          expired,
          profile: {
            sub: 'usuario-test',
            email: 'usuario@test.com',
            name: 'Usuario Test',
            'cognito:groups': [grupo]
          }
        }
      : null
  } as unknown as ReturnType<typeof useAuth>);
}

describe('VetCare360 - Autenticación y roles', () => {

  beforeEach(() => {
    vi.resetAllMocks();

    signinRedirect.mockResolvedValue(undefined);
    removeUser.mockResolvedValue(undefined);

    localStorage.clear();
    sessionStorage.clear();

    configurarSesion();

    vi.mocked(obtenerProductos).mockResolvedValue([
      {
        id: 1,
        name: 'Alimento para gatos',
        description: 'Producto de prueba',
        price: 15000,
        stock: 10
      }
    ]);

    vi.mocked(obtenerHistorialCompras)
      .mockResolvedValue([]);
  });

  afterEach(() => {
    cleanup();
  });

  it('Debe mostrar el login sin sesión', () => {
    render(<App />);

    expect(
      screen.getByText('VetCare 360')
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: /iniciar sesión con cognito/i
      })
    ).toBeInTheDocument();

    expect(obtenerProductos).not.toHaveBeenCalled();
  });

  it('Debe redirigir al login de Cognito', () => {
    render(<App />);

    fireEvent.click(
      screen.getByRole('button', {
        name: /iniciar sesión con cognito/i
      })
    );

    expect(signinRedirect).toHaveBeenCalledTimes(1);
  });

  it('Debe mostrar errores de autenticación', () => {
    configurarSesion(
      undefined,
      new Error('Error de autenticación')
    );

    render(<App />);

    expect(
      screen.getByText('Error de autenticación')
    ).toBeInTheDocument();
  });

  it('Debe permitir gestionar productos al Admin', async () => {
    configurarSesion('Admin');

    render(<App />);

    expect(
      await screen.findByText('Alimento para gatos')
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: /nuevo producto/i
      })
    ).toBeInTheDocument();

    expect(
      screen.getByTitle(/cerrar sesión/i)
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: /agregar al carrito/i
      })
    ).not.toBeInTheDocument();

    expect(obtenerProductos)
      .toHaveBeenCalledWith('token-simulado-test');
  });

  it('Debe permitir gestionar productos al Veterinario', async () => {
    configurarSesion('Veterinario');

    render(<App />);

    expect(
      await screen.findByText('Alimento para gatos')
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: /nuevo producto/i
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: /cuentas registradas/i
      })
    ).not.toBeInTheDocument();
  });

  it('Debe permitir agregar productos al carrito al Cliente', async () => {
    configurarSesion('Cliente');

    render(<App />);

    const agregar = await screen.findByRole('button', {
      name: /agregar al carrito/i
    });

    fireEvent.click(agregar);

    expect(
      screen.getByRole('button', {
        name: /carrito.*15[.,]000/i
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: /nuevo producto/i
      })
    ).not.toBeInTheDocument();
  });

  it('Debe consultar el historial del Cliente', async () => {
    configurarSesion('Cliente');

    render(<App />);

    await screen.findByText('Alimento para gatos');

    fireEvent.click(
      screen.getByRole('button', {
        name: /mis compras|mis boletas/i
      })
    );

    await waitFor(() => {
      expect(obtenerHistorialCompras)
        .toHaveBeenCalledWith('token-simulado-test');
    });
  });

  it('Debe rechazar cuentas sin un rol autorizado', () => {
    configurarSesion('Invitado');

    render(<App />);

    expect(
      screen.getByText(/cuenta sin rol autorizado/i)
    ).toBeInTheDocument();

    expect(obtenerProductos).not.toHaveBeenCalled();
  });

  it('Debe rechazar sesiones expiradas', () => {
    configurarSesion('Cliente', undefined, true);

    render(<App />);

    expect(
      screen.getByText(/sesión expirada/i)
    ).toBeInTheDocument();

    expect(obtenerProductos).not.toHaveBeenCalled();
  });
});
