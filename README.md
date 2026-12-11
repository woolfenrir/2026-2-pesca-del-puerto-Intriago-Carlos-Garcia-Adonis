# 🐟 Pesca del Puerto — Manta

Sistema web de pedidos para una pescadería artesanal de Manta: el cliente pide pescado
fresco del muelle (por libra, entero, eviscerado o fileteado), paga en efectivo,
transferencia o DeUna, y lo recibe a domicilio en su sector de Manta o lo retira en el local.

**Proyecto Integrador — Análisis y Diseño de Base de Datos — ULEAM — 2026-2**
**Autores:** Carlos Antonio Intriago Briones - Gruber Adonis Garcia Ramos 

🌐 **Sitio publicado:** https://pesca-del-puerto.web.app

## Usuarios de prueba
| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | admin@pescadelpuerto.com | admin123 |
| Repartidor | repartidor@pescadelpuerto.com | repa123 |
| Cliente | cliente@pescadelpuerto.com | cliente123 |

> Panel de administración oculto: inicia sesión como administrador o presiona **Ctrl + Shift + A**.

## Tecnologías
HTML + Bootstrap 5 · JavaScript (clases ES6) · Firebase Authentication · Cloud Firestore ·
Security Rules · Cloudinary · Firebase Hosting / Render · Git + GitHub

## Roles
| Rol | Qué hace |
|---|---|
| Cliente | Se registra, ve la pesca del día, arma el carrito, paga y sigue su pedido en tiempo real |
| Administrador | Verifica pagos, cambia estados, asigna repartidor, gestiona productos, stock, usuarios, sectores y categorías |
| Repartidor | Ve sus entregas, avisa el tiempo estimado y marca entregado con foto de evidencia |

## Programación orientada a objetos
| Concepto | Archivo | Clases |
|---|---|---|
| Herencia + clases abstractas | `public/js/modelos/usuario.js` | `Usuario` → `Cliente`, `Repartidor`, `Administrador` |
| Polimorfismo | `usuario.js`, `auth.js` | `paginaInicio()`, `menu()`, `puedeAcceder()` sobrescritos |
| Patrón State | `public/js/modelos/estado-pedido.js` | `EstadoPendiente` … `EstadoCancelado` |
| Patrón Strategy | `public/js/modelos/metodo-pago.js` | `PagoEfectivo`, `PagoTransferencia`, `PagoDeUna` |
| Patrón Factory | los 3 archivos anteriores | `UsuarioFactory`, `EstadoFactory`, `PagoFactory` |
| Encapsulamiento | `public/js/modelos/carrito.js`, `public/js/db.js` | `Carrito` (#items privado), repositorios `*DB` |

## Documentación completa
📄 [`documentacion/PescaDelPuertoDocumentacion.md`](documentacion/PescaDelPuertoDocumentacion.md):
arquitectura, modelo de datos, diagrama de clases, máquina de estados, flujo completo y reglas de seguridad (diagramas PlantUML en `documentacion/diagramas`).

## Ejecutar
```
npm install -g firebase-tools
firebase login
firebase deploy --only "firestore:rules"
firebase serve --only hosting        # prueba local en http://localhost:5000
firebase deploy --only hosting       # publicar en Firebase Hosting
```
