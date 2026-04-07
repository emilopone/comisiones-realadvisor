# ComisiónApp · RealAdvisor

Sistema de gestión de comisiones para closers de RealAdvisor con login multi-usuario, panel de mánager, generación de facturas Excel y flujo de aprobación.

## Stack

- **Frontend**: React 18 + Vite
- **Backend**: Supabase (auth + PostgreSQL + RLS)
- **Despliegue**: Vercel
- **Excel**: SheetJS (xlsx)

## Funcionalidades

### Para Closers
- Gestión de ventas del mes (cliente, servicios, descuentos, fuente, % comisión)
- Cálculo automático de comisiones según tarifario RealAdvisor 2026
- Aplicación automática del −20% en ventas SDR/INB
- Bonus configurable para eliminar el −20% al alcanzar 8 ventas
- Otros bonus/ajustes configurables por mes
- Datos fiscales editables (NIF, IBAN, etc.)
- Generación de factura Excel con formato profesional
- Envío de factura al mánager para revisión
- Visualización del estado de la factura (borrador/enviada/aprobada/pagada/rechazada)

### Para Mánager
- Vista consolidada de todos los closers del equipo
- Estado de facturas: pendiente, aprobada, pagada, rechazada
- Detalle completo por closer con desglose de cada venta
- Aprobación/rechazo de facturas con motivo
- Marcado como pagada
- Descarga de Excel de cualquier factura
- El mánager puede acceder también a su propio panel de closer

### Seguridad
- Autenticación por email/contraseña (Supabase Auth)
- Row-Level Security: cada closer solo ve sus datos
- El mánager puede ver todas las ventas de todos los closers

---

## Despliegue paso a paso

### 1. Subir el proyecto a GitHub

```bash
cd comisiones-app
git init
git add .
git commit -m "Initial commit"
gh repo create comisiones-realadvisor --private --source=. --push
```

(O usa la web de GitHub para crear un repo y hacer push)

### 2. Desplegar en Vercel

1. Ve a https://vercel.com/new
2. Importa el repositorio `comisiones-realadvisor`
3. En la sección **Environment Variables** añade:
   - `VITE_SUPABASE_URL` = `https://fmqkmfdzmtpuyrqifxnz.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = `sb_publishable_ofZvKYV8cLrVY6RUXbtq2g_-9iBSmxn`
4. Pulsa **Deploy**
5. En unos 30 segundos tendrás una URL tipo `comisiones-realadvisor.vercel.app`

### 3. Primer uso

1. Abre la URL de Vercel en tu navegador
2. Pulsa "Crear cuenta" e introduce tu email y contraseña
3. Tu cuenta se crea automáticamente con rol **mánager** (puedes ver ambos paneles)
4. Accede a la app y prueba:
   - **Mi panel** (closer): añadir ventas, configurar bonus, generar factura
   - **Equipo** (mánager): revisar facturas del equipo

### 4. Añadir el resto de closers (cuando estés listo)

Cada closer creará su propia cuenta desde la URL de la app. Por defecto se crearán como rol "closer" (solo ven sus datos).

Para cambiar el rol de un usuario (de closer a mánager o viceversa), ejecuta en Supabase SQL Editor:

```sql
UPDATE profiles SET role = 'manager' WHERE email = 'email@ejemplo.com';
```

---

## Configuración de Supabase (ya hecha)

- Proyecto: `fmqkmfdzmtpuyrqifxnz` (Frankfurt, eu-central-1)
- Tablas: `profiles`, `sales`, `sale_services`, `monthly_bonuses`, `invoices`
- Row-Level Security activado en todas las tablas
- Triggers para crear perfil automáticamente al registrarse
- Función `is_manager()` para los permisos

## Desarrollo local

```bash
npm install
npm run dev
```

Abre http://localhost:5173

## Build de producción

```bash
npm run build
```

Genera `dist/` que se puede desplegar en cualquier hosting estático.
