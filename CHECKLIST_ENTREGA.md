# ✅ Checklist de entrega — Pesca del Puerto

## Instalación y configuración
- [x] Node.js, Visual Studio Code y Git instalados
- [x] Firebase CLI instalado (`npm install -g firebase-tools`) y sesión iniciada (`firebase login`)
- [x] Proyecto creado en Firebase (plan Spark, sin costo)
- [x] Authentication activado (correo/contraseña)
- [x] Firestore creado en **modo producción**
- [x] `firebaseConfig` pegado en `public/js/firebase-config.js`
- [x] ID del proyecto en `.firebaserc`
- [ ] Cloudinary configurado (cloud name + upload preset *Unsigned*)
- [x] Reglas desplegadas: `firebase deploy --only "firestore:rules"`

## Datos y usuarios
- [x] Primer usuario promovido a `administrador` desde Firestore Console
- [x] Datos iniciales cargados (4 categorías, 8 sectores de Manta, 10 productos)
- [ ] Usuarios de prueba creados por rol (ver README)

## Flujo completo (rúbrica: Funcionamiento)
- [ ] Registro de cliente
- [ ] Pedido con carrito (presentación entero / eviscerado / fileteado)
- [ ] Pago: efectivo, transferencia con comprobante y DeUna
- [ ] Admin: pendiente → confirmado → en preparación → en camino (con repartidor)
- [ ] Repartidor: tiempo estimado → entregado con foto de evidencia
- [ ] Cliente ve el pedido entregado y su historial en tiempo real
- [ ] Cancelación devuelve el stock y queda en la bitácora
- [ ] Corrección de entrega (domicilio ↔ retiro, sector, dirección) y reasignación de repartidor
- [ ] Celular inválido rechazado en registro, creación de usuarios y Mi perfil

## Diseño orientado a objetos (rúbrica)
- [x] Herencia justificada: `Usuario` → `Cliente`, `Repartidor`, `Administrador`
- [x] Polimorfismo real: `paginaInicio()`, `menu()`, `puedeAcceder()`
- [x] Patrón State activo: `EstadoPedido` y sus 7 subclases
- [x] Patrón Strategy para pagos: `PagoEfectivo`, `PagoTransferencia`, `PagoDeUna`
- [x] Factory, encapsulamiento (`Carrito`, repositorios) y clean code

## Modelo de datos (rúbrica)
- [x] 6 colecciones documentadas con diagrama
- [x] Detalles embebidos, precio congelado, historial append-only, bitácora de stock
- [x] Asignación de roles protegida por Security Rules

## Publicación
- [ ] Código subido a GitHub
- [ ] Sitio publicado (Firebase Hosting o Render) y probado desde otro dispositivo
- [ ] URL y credenciales agregadas al README

## Documentación
- [x] `documentacion/PescaDelPuertoDocumentacion.md`
- [x] Diagramas PlantUML: arquitectura, casos de uso, modelo de datos, clases, estados, secuencia
