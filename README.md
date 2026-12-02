# VetCare360 — Frontend

Aplicación web académica de gestión veterinaria y venta de productos, desarrollada para Desarrollo Cloud Native I, Duoc UC.

**Producción:** [VetCare360 en Vercel](https://vetcare360-frontend-zeta.vercel.app)

## Descripción

La aplicación ofrece interfaces diferenciadas para administrador, veterinario y cliente. Las operaciones de negocio se realizan exclusivamente mediante Amazon API Gateway, que integra la API REST Spring Boot desplegada en EC2. Los pagos son simulados y no involucran dinero real.

## Tecnologías

| Tecnología | Responsabilidad |
|---|---|
| React, TypeScript y Vite | Interfaz SPA y compilación |
| CSS | Estilos de la aplicación |
| Amazon Cognito y OIDC | Autenticación y sesión |
| Amazon API Gateway | Acceso a la API de negocio |
| Vercel | Alojamiento y despliegue continuo |
| Vitest | Pruebas automatizadas |

## Arquitectura

![C3 — Componentes del frontend](docs/C3-frontend.svg)

El servicio `src/services/api.ts` centraliza las solicitudes HTTP mediante `VITE_API_URL`. La aplicación utiliza tokens de acceso de Cognito en la cabecera `Authorization: Bearer <token>` para las operaciones protegidas. API Gateway valida el JWT y Spring Security aplica los permisos y las restricciones de propiedad de los datos.

Las operaciones de identidad, como cambiar la contraseña y verificar el teléfono, utilizan Cognito directamente mediante HTTPS. No constituyen llamadas directas al backend de negocio. El frontend no accede directamente a EC2, Supabase, Kafka ni DynamoDB.

## Backend for Frontend (BFF)

`DashboardCliente.tsx` consume `GET /api/bff/cliente/dashboard` mediante `services/api.ts` y API Gateway. El módulo BFF interno de Spring Boot agrupa mascotas, citas y compras del cliente autenticado. Las demás operaciones mantienen sus peticiones independientes.

## Funcionalidades por perfil

| Funcionalidad | Administrador | Veterinario | Cliente |
|---|---|---|---|
| Mi resumen (BFF) | No | No | Sí |
| Perfil propio | Sí | Sí | Sí |
| Consulta de usuarios | Sí | Clientes | No |
| Consulta y edición de mascotas | Todas | Todas | Propias |
| Eliminación de mascotas | Sí, sujeto a restricciones | No | No |
| Gestión de citas | Todas | Todas | Propias, con permisos limitados |
| Confirmación y finalización de citas | Sí | Sí | No |
| Consulta de productos | Sí | Sí | Sí |
| Creación y edición de productos | Sí | Sí | No |
| Eliminación de productos | Sí | No | No |
| Carrito, compra e historial propio | No | No | Sí |

Los controles de interfaz no sustituyen la autorización del servidor. La eliminación de mascotas vinculadas a citas está restringida por integridad referencial.

## Flujo de compra

1. El cliente selecciona productos y confirma su compra.
2. React envía la solicitud autenticada a API Gateway.
3. Spring Boot registra la compra pendiente y su evento Outbox en Supabase.
4. El publicador Outbox envía el evento al tópico `compras` de Kafka.
5. Los consumidores invocan las Lambdas de validación de inventario y procesamiento de pago simulado. Las funciones SQL gestionan los cambios de estado, stock y boleta.
6. Un consumidor independiente registra los eventos mediante una Lambda en DynamoDB.
7. El cliente consulta el estado y el historial mediante la API.

Los cambios de inventario realizados por personal autorizado también pueden generar informes y notificaciones mediante SNS, SQS y Lambda.

## Estructura del código

| Archivo o directorio | Responsabilidad |
|---|---|
| `src/main.tsx` | Inicialización y configuración OIDC |
| `src/App.tsx` | Componente principal |
| `src/GestionClinica.tsx` | Gestión clínica |
| `src/DashboardCliente.tsx` | Resumen agrupado del cliente |
| `src/Perfil.tsx` | Perfil y seguridad de la cuenta |
| `src/services/api.ts` | Cliente HTTP centralizado |
| `src/components/Sidebar.tsx` | Componente de menú lateral |
| `src/pages/` | Componentes de páginas Dashboard, Citas y Mascotas |
| `src/test/` | Pruebas automatizadas |
| `docs/` | Diagrama C3 |

La presencia de archivos de páginas y menú no implica que todos estén activos en el flujo actual; sus relaciones deben contrastarse con los imports.

## Ejecución local

Requisitos: Node.js y npm compatibles con las dependencias del proyecto.

```bash
npm ci
```

Crear un archivo `.env.local` en la raíz con la configuración del entorno autorizado:

```dotenv
VITE_API_URL=https://efbioakfzb.execute-api.us-east-1.amazonaws.com
VITE_COGNITO_AUTHORITY=<issuer-del-user-pool>
VITE_COGNITO_CLIENT_ID=<app-client-id>
VITE_COGNITO_DOMAIN=<dominio-https-de-cognito>
```

Sustituir los marcadores por los valores correspondientes. Las variables `VITE_` son visibles en el navegador: nunca incluir secretos, contraseñas, claves privadas ni credenciales de bases de datos. Configurar las URLs de retorno y cierre de sesión de Cognito para el entorno utilizado y verificar CORS.

```bash
npm run dev
npm test -- --run
npm run build
```

En PowerShell puede utilizarse `npm.cmd` si la política de ejecución impide usar `npm`.

## Despliegue y evidencias

Vercel está conectado al repositorio GitHub. La configuración de producción utiliza la URL de API Gateway; las variables se administran en Vercel. El proyecto se compila con `npm run build` y utiliza `dist` como salida de Vite.

Resultados registrados en la revisión del BFF (2 de diciembre de 2026):

- Commit funcional: `7d241fd`.
- Pruebas automatizadas: 14 aprobadas de 14, en 5 archivos de pruebas.
- Compilación de producción exitosa.
- npm audit: 0 vulnerabilidades detectadas tras actualizar React Router a 7.18.7.
- BFF HTTP 200 en producción; dos clientes con datos distintos; resumen oculto para Admin y Veterinario.
- Despliegue de producción en Vercel en estado Ready.
- Verificación manual de las interfaces por rol y consulta del historial de compras.

Estos resultados corresponden a pruebas previas, no a una nueva ejecución. No se garantiza cobertura exhaustiva, rendimiento bajo carga ni disponibilidad permanente del entorno académico.

## Repositorios relacionados

- [Backend y documentación general](https://github.com/Ka0tick666/vetcare360-backend)
- [Lambdas](https://github.com/Ka0tick666/vetcare360-lambdas)
- [Consumers](https://github.com/Ka0tick666/vetcare360-consumers)
- [Diagrama C3 del frontend](docs/C3-frontend.svg)

La documentación general, los requerimientos, los casos de uso, los flujos, las evidencias y el C2 se mantienen en el repositorio del backend.
