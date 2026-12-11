# Pesca del Puerto — Documentación técnica

**Proyecto Integrador · Análisis y Diseño de Base de Datos · ULEAM · Periodo 2026-2**
**Autora:** Melani Geovanna Patiño Delgado

---

## 1. Problema y solución

En Manta, la pesca artesanal llega cada madrugada al muelle de Tarqui y se vende por
mensajes de WhatsApp, llamadas o directamente en la playa. Esto genera tres problemas:

| Problema actual | Consecuencia |
|---|---|
| No hay control de inventario | Se ofrece pescado que ya se vendió; dos clientes "compran" la misma libra |
| Pedidos por chat sin registro | Se pierden pedidos, direcciones y montos; no hay historial |
| Pago y entrega sin trazabilidad | No se sabe quién confirmó el pago, quién entregó ni cuándo |

**Pesca del Puerto** es una aplicación web donde:

- El **cliente** ve la pesca del día con stock real, pide por libra (entero, eviscerado o
  fileteado), elige entrega a domicilio en su sector de Manta o retiro en el local, y paga en
  efectivo, transferencia (con foto del comprobante) o DeUna.
- El **administrador** verifica pagos, mueve el pedido por sus estados, asigna repartidor,
  registra el ingreso de pesca y administra usuarios, categorías y sectores.
- El **repartidor** ve solo sus entregas, avisa el tiempo estimado y cierra la entrega con
  una **foto de evidencia**.

### Funcionalidades destacadas
- Pesca del día con stock en tiempo real, aviso de **"¡Últimas libras!"** y venta por presentación (entero, eviscerado, fileteado).
- Pedido a domicilio por sector de Manta (tarifa por zona) o retiro en el local.
- Tres formas de pago (patrón Strategy): efectivo con cálculo de cambio, transferencia con comprobante y DeUna.
- Seguimiento del pedido **en tiempo real** con historial y comprobante **imprimible / PDF**.
- **Correcciones por error**: el administrador puede cambiar el tipo de entrega, el sector o la dirección (el total se recalcula) y **reasignar el repartidor**; todo queda en el historial.
- **Celular obligatorio y validado** (10 dígitos, empieza con 09) en el formulario **y en las Security Rules**.
- **Mi perfil** para todos los roles.
- **Dashboard financiero**: ventas entregadas, ticket promedio, ingresos por envío, tasa de cancelación, ventas por forma de pago y top 5 de productos.
- Contacto directo con el cliente por WhatsApp o llamada desde el pedido; buscador de pedidos.

## 2. Tecnologías

| Capa | Tecnología | Uso |
|---|---|---|
| Interfaz | HTML5 + Bootstrap 5 + Bootstrap Icons | 13 pantallas responsivas |
| Lógica | JavaScript ES6 (clases) | Modelos orientados a objetos y patrones de diseño |
| Autenticación | Firebase Authentication (correo/contraseña) | Login, registro y sesión |
| Base de datos | Cloud Firestore (NoSQL documental) | 6 colecciones |
| Seguridad | Firestore Security Rules | Permisos por rol validados en el servidor |
| Archivos | Cloudinary (upload preset *unsigned*) | Fotos de productos, comprobantes y evidencias |
| Publicación | Firebase Hosting / Render (Static Site) | Sitio público con HTTPS |
| Versionamiento | Git + GitHub | Historial del código |

## 3. Arquitectura

![Arquitectura](img/arquitectura.png)

Es una arquitectura **BaaS / serverless**: no hay un servidor propio. El navegador se
conecta directamente a Firebase, y por eso **las Security Rules son el verdadero backend**.
Aunque alguien modifique el JavaScript desde su navegador, Firestore rechaza cualquier
operación que su rol no permita.

El código del navegador está organizado en **3 capas**, y cada página HTML carga los
scripts siempre en el mismo orden:

1. `firebase-config.js` → inicializa Firebase y define `auth`, `db`, `CLOUDINARY` y `NEGOCIO`.
2. `ui.js` → utilidades (formato de dinero, fechas, notificaciones, `escapeHtml` contra XSS).
3. `modelos/*.js` → **dominio**: clases `Usuario`, `EstadoPedido`, `MetodoPago`, `Carrito`.
4. `db.js` → **acceso a datos**: repositorios `UsuariosDB`, `ProductosDB`, `PedidosDB`…
5. `auth.js` → sesión, protección de páginas, menú según el rol y atajo `Ctrl+Shift+A`.
6. Script propio de la página → solo presentación: llama a los repositorios y a los modelos.

## 4. Casos de uso por rol

![Casos de uso](img/casos-de-uso.png)

## 5. Modelo de datos (Firestore)

![Modelo de datos](img/modelo-datos.png)

| Colección | Qué guarda | ID del documento |
|---|---|---|
| `usuarios` | Perfil y **rol** de cada persona | El mismo `uid` de Firebase Auth |
| `productos` | Catálogo, precio por unidad, stock, fecha de captura | Automático |
| `categorias` | Pescados, Mariscos, Crustáceos, Moluscos | Automático |
| `zonas_entrega` | Sectores de Manta y su tarifa de envío | Automático |
| `pedidos` | Pedido completo con `detalles[]` e `historial[]` embebidos | Automático |
| `movimientos_stock` | Bitácora de entradas y salidas de inventario | Automático |

### Decisiones de diseño

1. **Detalles embebidos en el pedido.** En SQL serían una tabla `detalle_pedido`. En
   Firestore van como un arreglo dentro del pedido: **una sola lectura** trae el pedido
   completo, y un pedido nunca supera unas pocas decenas de líneas.
2. **Precio congelado.** Cada detalle guarda `precio_unitario` y `nombre_producto` copiados
   en el momento de la compra. Si mañana la corvina sube de $4.50 a $5.00, los pedidos
   anteriores no cambian. Además, el precio se toma **de la base de datos dentro de la
   transacción**, no del carrito, así que el cliente no puede alterarlo.
3. **Historial append-only.** Cada cambio de estado **agrega** una entrada con fecha, nota
   y usuario; nada se borra. Las reglas prohíben eliminar pedidos.
4. **Bitácora de stock append-only.** `movimientos_stock` solo admite `create`: las reglas
   impiden editar o borrar movimientos (auditoría del inventario).
5. **Desnormalización controlada.** El pedido copia `cliente_nombre`, `cliente_telefono`,
   `zona_nombre` y `repartidor_nombre` para que el repartidor y el administrador vean todo
   sin hacer lecturas extra.
6. **Archivos fuera de la base de datos.** Las imágenes viven en Cloudinary; Firestore solo
   guarda la URL (`imagen_url`, `comprobante_url`, `evidencia_url`).
7. **Ordenar en JavaScript.** Las consultas usan un solo filtro `where` y el orden se hace
   en el navegador, así no se necesitan índices compuestos.

### Transacciones (concurrencia)

`PedidosDB.crear()` usa `db.runTransaction`:
**lee** todos los productos → **valida** stock y que estén activos → **descuenta** stock →
**registra** las salidas en la bitácora → **crea** el pedido. Si dos clientes compran la
última libra al mismo tiempo, solo uno lo logra: **o se guarda todo, o no se guarda nada**.
`PedidosDB.cambiarEstado()` también es una transacción: lee el estado actual, valida la
transición con el patrón State y, si el pedido se cancela, devuelve el stock.
`PedidosDB.editarEntrega()` y `PedidosDB.reasignarRepartidor()` también son transacciones:
verifican que el pedido siga en un estado que permite el cambio, recalculan el total y
agregan la corrección al historial.

## 6. Modelado orientado a objetos

![Diagrama de clases](img/clases.png)

| Concepto | Dónde | Cómo se aplica |
|---|---|---|
| **Herencia** | `js/modelos/usuario.js` | `Usuario` (abstracta) → `Cliente`, `Repartidor`, `Administrador`. Comparten datos y login; cambia lo que cada uno puede hacer. |
| **Clase abstracta** | `Usuario`, `EstadoPedido`, `MetodoPago` | `new.target` impide instanciarlas; los métodos abstractos lanzan error si no se sobrescriben. |
| **Polimorfismo** | `usuario.js` + `auth.js` | `paginaInicio()`, `menu()` y `puedeAcceder()` se llaman igual para todos; cada clase responde distinto. `Administrador` sobrescribe `puedeAcceder()` para entrar a todo. `auth.js` nunca pregunta `if (rol === …)`. |
| **Patrón State** | `js/modelos/estado-pedido.js` | Una clase por estado con `siguientes()`, `esFinal()`, `liberaStock()` y `mensajeCliente()`. `EstadoEnPreparacion.siguientes()` decide entre *en camino* o *listo para retirar* según el tipo de entrega. |
| **Patrón Strategy** | `js/modelos/metodo-pago.js` | `PagoEfectivo`, `PagoTransferencia` y `PagoDeUna` con la misma interfaz `procesar(total)`. El checkout solo llama `metodoPago.procesar()`. Agregar "tarjeta" = una clase nueva, sin tocar el flujo. |
| **Patrón Factory** | `UsuarioFactory`, `EstadoFactory`, `PagoFactory` | Convierte el texto guardado en Firestore (`rol`, `estado`, `forma_pago`) en el objeto de la clase correcta. |
| **Encapsulamiento** | `js/modelos/carrito.js`, `js/db.js` | `Carrito` guarda sus productos en un atributo privado `#items`. Las páginas nunca usan `db.collection()`: todo pasa por los repositorios. |
| **Clean code** | Todo el proyecto | Nombres descriptivos en español, funciones cortas, utilidades reutilizables (`ui.js`), constantes en un solo lugar, sin código duplicado de estados ni de pagos. |

## 7. Máquina de estados del pedido

![Máquina de estados](img/estados.png)

| Estado | Puede pasar a | Quién lo cambia |
|---|---|---|
| Pendiente | Confirmado, Cancelado | Administrador |
| Confirmado | En preparación, Cancelado | Administrador |
| En preparación | En camino *(delivery)* o Listo para retirar *(retiro)*, Cancelado | Administrador |
| En camino | Entregado | Repartidor asignado |
| Listo para retirar | Entregado, Cancelado | Administrador |
| Entregado | — (final) | — |
| Cancelado | — (final, devuelve el stock) | — |

## 8. Flujo completo

![Secuencia del pedido](img/secuencia-pedido.png)

## 9. Reglas de seguridad (el backend)

Archivo `firestore.rules`. Se consulta el rol con
`get(/databases/$(database)/documents/usuarios/$(request.auth.uid))`.

| Colección | Cliente | Repartidor | Administrador |
|---|---|---|---|
| `usuarios` | Crear **solo su perfil y solo como cliente**; editar sus datos **sin tocar rol, activo ni correo**; el celular debe cumplir `^09[0-9]{8}$` | Igual que cliente | Todo (crear, cambiar rol, desactivar); también con celular válido |
| `productos` | Leer; **solo descontar** `stock_actual` (nunca negativo) al comprar | Leer | Todo |
| `categorias`, `zonas_entrega` | Leer | Leer | Todo |
| `pedidos` | Leer **los suyos**; crear a su nombre y en estado `pendiente` | Leer **sus entregas**; cambiar solo estado, historial, tiempo estimado y evidencia | Leer y actualizar todos |
| `movimientos_stock` | Crear (al comprar) | — | Leer y crear |
| Borrar pedidos o movimientos | ❌ Nadie | ❌ | ❌ |

**Ejemplo clave:** un cliente que abra la consola del navegador e intente
`db.collection("usuarios").doc(miUid).update({ rol: "administrador" })` recibe
*Missing or insufficient permissions*: la regla prohíbe cambiar el campo `rol`.

Otras protecciones:
- Panel de administración oculto (sin enlaces para clientes) + atajo `Ctrl+Shift+A` que solo funciona para administradores + `protegerPagina()` en cada página.
- Cuentas desactivadas no pueden entrar.
- `escapeHtml()` en todo texto escrito por usuarios (evita inyección de HTML/XSS).
- El administrador crea cuentas con una **segunda instancia de Firebase**, así no pierde su sesión.

## 10. Estructura del proyecto

```
pesca-del-puerto/
├── documentacion/            ← esta documentación + diagramas PlantUML (.puml y .png)
├── public/                   ← todo lo que se publica
│   ├── css/style.css
│   ├── js/
│   │   ├── firebase-config.js   ← credenciales de Firebase y Cloudinary
│   │   ├── ui.js                ← utilidades de interfaz
│   │   ├── modelos/             ← CLASES (usuario, estado-pedido, metodo-pago, carrito)
│   │   ├── db.js                ← repositorios + transacciones
│   │   └── auth.js              ← sesión, roles, navbar, atajo oculto
│   ├── login.html · registro.html
│   ├── catalogo.html · carrito.html · checkout.html
│   ├── mis-pedidos.html · pedido-detalle.html · perfil.html
│   ├── admin/ (dashboard, pedidos, productos, usuarios, configuracion)
│   └── repartidor/entregas.html
├── firestore.rules           ← reglas de seguridad
├── firebase.json · .firebaserc
├── CHECKLIST_ENTREGA.md
└── README.md
```

## 11. Usuarios de prueba

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | admin@pescadelpuerto.com | admin123 |
| Repartidor | repartidor@pescadelpuerto.com | repa123 |
| Cliente | cliente@pescadelpuerto.com | cliente123 |

## 12. Despliegue desde cero

1. Instalar Node.js (LTS), Visual Studio Code y Git.
2. `npm install -g firebase-tools` → `firebase login`.
3. Firebase Console: crear proyecto → **Authentication** (correo/contraseña) → **Firestore** (modo producción) → registrar app web y copiar `firebaseConfig` en `public/js/firebase-config.js`.
4. Cloudinary: copiar *cloud name* y crear un *upload preset* **Unsigned** → pegarlos en `CLOUDINARY`.
5. Poner el ID del proyecto en `.firebaserc`.
6. `firebase deploy --only "firestore:rules"`
7. Probar local: `firebase serve --only hosting` → `http://localhost:5000`.
8. Registrar el primer usuario y cambiar su `rol` a `administrador` en Firestore Console.
9. Como administrador: **Configuración → Cargar datos iniciales**, y crear los usuarios de prueba en **Usuarios**.
10. Publicar: `firebase deploy --only hosting`, o en Render: *New Static Site* → repositorio de GitHub → *Build command* vacío → *Publish directory* `public`.
