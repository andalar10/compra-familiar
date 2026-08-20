# Compra Familiar

App web responsive para gestionar la lista de la compra en familia: control de acceso por familia, lista compartida con marcado en tienda, conjuntos de compra reutilizables ("Barbacoa", etc.), aprendizaje de hábitos de compra, preferencias de marca/tienda por artículo, y subida de facturas (foto/PDF) con histórico de gasto.

Backend: **Supabase** (Postgres + Auth + Storage), ya desplegado.
- Proyecto: `compra-familiar` (`fxgjzfpasyxwiegmiwzb`, región `eu-west-3` - París)
- URL: `https://fxgjzfpasyxwiegmiwzb.supabase.co`

## Poner en marcha en local

```bash
npm install
npm run dev
```

Abre `http://localhost:5173`. El fichero `.env` ya incluye la URL y la clave pública (`anon`) del proyecto Supabase — es seguro, esa clave está pensada para el cliente y todo el acceso a datos está protegido con Row Level Security (cada familia solo ve sus propios datos).

## Pendiente de configurar por ti (requiere tu cuenta de Google/Supabase)

### 1. Login con Google

1. Ve a [Google Cloud Console → Credenciales](https://console.cloud.google.com/apis/credentials) (crea un proyecto si no tienes uno).
2. "Crear credenciales" → "ID de cliente de OAuth" → tipo **Aplicación web**.
3. En **URI de redireccionamiento autorizados** añade exactamente:
   ```
   https://fxgjzfpasyxwiegmiwzb.supabase.co/auth/v1/callback
   ```
4. Copia el **Client ID** y el **Client Secret** que te da Google.
5. En el [dashboard de Supabase](https://supabase.com/dashboard/project/fxgjzfpasyxwiegmiwzb/auth/providers) → **Authentication → Providers → Google**, actívalo y pega ahí el Client ID y Client Secret.
6. En **Authentication → URL Configuration**, pon como **Site URL** la URL donde publiques la app (por ejemplo `https://tu-app.vercel.app`), y añade también `http://localhost:5173` en **Redirect URLs** para poder probar en local.

### 2. Acceso por huella dactilar / Face ID (passkeys)

Ya está integrado en el código (botón "Entrar con huella / passkey" y "Registrar huella/passkey" en la pantalla Familia). Solo falta activarlo en Supabase:

1. En el dashboard → **Authentication → Passkeys**, activa "Enable Passkey authentication".
2. Rellena:
   - **Relying Party Display Name**: `Compra Familiar`
   - **Relying Party ID**: el dominio final de tu app (ej. `tu-app.vercel.app`), sin `https://` ni rutas. En local puedes probarlo con `localhost`.
   - **Relying Party Origins**: `https://tu-app.vercel.app` (añade `http://localhost:5173` para pruebas locales).

Importante: un usuario tiene que haber iniciado sesión al menos una vez con Google antes de poder registrar su huella (la huella es un acceso rápido adicional, no sustituye el primer login).

### 3. Publicar la app

Cualquier hosting de sitios estáticos vale (Vercel, Netlify, Cloudflare Pages…). Pasos genéricos:

```bash
npm run build
```

Sube el contenido de `dist/` al hosting elegido, o conecta el repositorio directamente. Recuerda configurar las mismas variables de entorno (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, ya están en `.env`) en el panel del hosting.

## Qué incluye esta primera versión (MVP)

- **Familias**: crear una familia o unirte con un código de invitación de 6 caracteres. Varios miembros comparten la misma lista.
- **Lista de la compra**: añadir artículos con cantidad y unidad, agrupados por categoría, marcarlos según se van cogiendo en el súper, y "Finalizar compra" para cerrar la visita (los artículos comprados quedan registrados y los pendientes pasan a la siguiente lista).
- **Sugerencias por hábito**: la app aprende cada cuánto se compra un artículo (p. ej. el agua) y lo sugiere cuando "toca" comprarlo de nuevo.
- **Conjuntos de compra**: guarda combos de artículos (ej. "Barbacoa": limón, panceta, contramuslos…) y añádelos a la lista con un toque.
- **Catálogo**: por cada artículo puedes fijar categoría, marca preferida, tienda/origen preferido (ej. "el entrecot en la carnicería de la esquina") y notas.
- **Facturas**: sube foto o PDF del tique, indica tienda/fecha/importe, y consulta el gasto acumulado por supermercado.

## Próximos pasos sugeridos (no incluidos aún)

- **OCR automático de facturas**: hoy se sube el archivo y se rellenan tienda/fecha/importe a mano. Para extraer los datos automáticamente de la foto/PDF haría falta un servicio de OCR (ej. Google Vision, AWS Textract, o un modelo de IA) — es la siguiente pieza natural a añadir.
- **Macros nutricionales**: el modelo de datos de `items_catalog` está preparado para añadir campos de macros (proteína, grasas, hidratos) por artículo, pendiente de decidir la fuente de esos datos (introducidos a mano o una base de datos nutricional externa).
- Notificaciones push cuando "toca" comprar algo.
- Reparto de la lista entre miembros de la familia en tienda.

## Estructura del proyecto

```
src/
  contexts/       Auth (sesión, Google, passkeys) y Family (familia activa)
  lib/             Cliente Supabase y funciones de datos (listas, sugerencias)
  components/      Barra de añadir artículo
  pages/           Login, Familia, Lista, Conjuntos, Catálogo, Facturas
```

La base de datos (tablas, seguridad por familia, funciones) vive en Supabase; las migraciones aplicadas están documentadas en el propio proyecto de Supabase (`list_migrations`).
