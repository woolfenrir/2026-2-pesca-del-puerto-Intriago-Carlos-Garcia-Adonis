// ═══════════════════════════════════════════════════════════════
// db.js  —  Capa de acceso a datos (Firestore + Cloudinary)
//
// ── MOO: ENCAPSULAMIENTO / PATRÓN REPOSITORY ─────────────────────
// TODA la comunicación con la base de datos está aquí, agrupada
// por entidad: UsuariosDB, ProductosDB, CategoriasDB, ZonasDB,
// PedidosDB. Las páginas HTML nunca escriben db.collection(...):
// solo llaman, por ejemplo, PedidosDB.crear(...).
// Si mañana se cambia Firestore por MySQL, solo cambia este archivo.
// ═══════════════════════════════════════════════════════════════

const ahoraServidor = () => firebase.firestore.FieldValue.serverTimestamp();
const docConId = (doc) => ({ id: doc.id, ...doc.data() });
const redondear = (n) => +Number(n).toFixed(2);

// Ordenar en JavaScript evita tener que crear índices compuestos
const porFechaDesc = (a, b) =>
  (b.created_at?.toMillis?.() || 0) - (a.created_at?.toMillis?.() || 0);
const porNombre = (a, b) => (a.nombre || "").localeCompare(b.nombre || "");


// ── IMÁGENES (Cloudinary) ────────────────────────────────────────
// Firestore NO guarda archivos: guarda solo la URL de la imagen.
async function subirImagen(archivo, carpeta) {
  if (!archivo.type.startsWith("image/")) throw new Error("El archivo debe ser una imagen");
  if (archivo.size > 5 * 1024 * 1024) throw new Error("La imagen no debe pesar más de 5 MB");

  const datos = new FormData();
  datos.append("file", archivo);
  datos.append("upload_preset", CLOUDINARY.uploadPreset);
  datos.append("folder", `pesca-del-puerto/${carpeta}`);

  const respuesta = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY.cloudName}/image/upload`,
    { method: "POST", body: datos }
  );
  if (!respuesta.ok) throw new Error("No se pudo subir la imagen (revisa CLOUDINARY en firebase-config.js)");
  return (await respuesta.json()).secure_url;
}


// ── USUARIOS ─────────────────────────────────────────────────────
const UsuariosDB = {
  col: () => db.collection("usuarios"),

  // Devuelve un objeto Cliente / Repartidor / Administrador
  async obtener(uid) {
    const doc = await this.col().doc(uid).get();
    return doc.exists ? UsuarioFactory.crear(docConId(doc)) : null;
  },

  async crearPerfil(uid, { nombre, apellido, correo, telefono }, rol = "cliente") {
    const error = validarCelular(telefono);
    if (error) throw new Error(error);
    telefono = normalizarCelular(telefono);
    await this.col().doc(uid).set({
      nombre, apellido, correo, telefono, rol,
      activo: true,
      created_at: ahoraServidor()
    });
  },

  async listar() {
    const snap = await this.col().get();
    return snap.docs.map(d => UsuarioFactory.crear(docConId(d))).sort(porNombre);
  },

  async listarRepartidores() {
    const snap = await this.col().where("rol", "==", "repartidor").get();
    return snap.docs.map(d => UsuarioFactory.crear(docConId(d))).filter(u => u.estaActivo());
  },

  async actualizar(uid, cambios) {
    await this.col().doc(uid).update(cambios);
  },

  // Datos personales (lo usa "Mi perfil" y el admin en Usuarios)
  async actualizarDatos(uid, { nombre, apellido, telefono }) {
    if (!nombre || !apellido) throw new Error("Nombre y apellido son obligatorios.");
    const error = validarCelular(telefono);
    if (error) throw new Error(error);
    await this.col().doc(uid).update({ nombre, apellido, telefono: normalizarCelular(telefono) });
  },

  // El admin crea cuentas sin perder su sesión: se usa una
  // SEGUNDA instancia de Firebase solo para registrar al nuevo usuario.
  async crearCuentaDesdeAdmin({ nombre, apellido, correo, telefono, rol, password }) {
    const error = validarCelular(telefono);      // validar ANTES de crear la cuenta
    if (error) throw new Error(error);
    const appSecundaria = firebase.apps.find(a => a.name === "secundaria")
      || firebase.initializeApp(firebaseConfig, "secundaria");
    const cred = await appSecundaria.auth().createUserWithEmailAndPassword(correo, password);
    await appSecundaria.auth().signOut();
    await this.crearPerfil(cred.user.uid, { nombre, apellido, correo, telefono }, rol);
  }
};


// ── PRODUCTOS ────────────────────────────────────────────────────
const ProductosDB = {
  col: () => db.collection("productos"),

  async listarActivos() {
    const snap = await this.col().where("activo", "==", true).get();
    return snap.docs.map(docConId).sort(porNombre);
  },

  async listarTodos() {
    const snap = await this.col().get();
    return snap.docs.map(docConId).sort(porNombre);
  },

  async obtener(id) {
    const doc = await this.col().doc(id).get();
    return doc.exists ? docConId(doc) : null;
  },

  async crear(datos, usuarioId) {
    const ref = await this.col().add({ ...datos, activo: true, created_at: ahoraServidor() });
    if (datos.stock_actual > 0) {
      await MovimientosDB.registrar({
        producto_id: ref.id, producto_nombre: datos.nombre, tipo: "entrada",
        cantidad: datos.stock_actual, motivo: "Stock inicial", usuario_id: usuarioId
      });
    }
    return ref.id;
  },

  async actualizar(id, cambios) {
    await this.col().doc(id).update(cambios);
  },

  // Entrada de mercadería (llegó la pesca del día). Transacción:
  // nadie más puede modificar el stock mientras se suma.
  async registrarEntrada(id, cantidad, motivo, usuarioId) {
    const ref = this.col().doc(id);
    await db.runTransaction(async (tx) => {
      const doc = await tx.get(ref);
      const producto = doc.data();
      tx.update(ref, {
        stock_actual: redondear((producto.stock_actual || 0) + cantidad),
        fecha_captura: hoyISO()
      });
      MovimientosDB.registrarEnTx(tx, {
        producto_id: id, producto_nombre: producto.nombre, tipo: "entrada",
        cantidad, motivo, usuario_id: usuarioId
      });
    });
  }
};


// ── MOVIMIENTOS DE STOCK (bitácora append-only) ──────────────────
const MovimientosDB = {
  col: () => db.collection("movimientos_stock"),

  async registrar(mov) {
    await this.col().add({ ...mov, created_at: ahoraServidor() });
  },

  registrarEnTx(tx, mov) {
    tx.set(this.col().doc(), { ...mov, created_at: ahoraServidor() });
  },

  async ultimos(limite = 10) {
    const snap = await this.col().orderBy("created_at", "desc").limit(limite).get();
    return snap.docs.map(docConId);
  }
};


// ── CATEGORÍAS Y ZONAS DE ENTREGA ────────────────────────────────
function crearRepositorioSimple(coleccion) {
  return {
    col: () => db.collection(coleccion),
    async listar() {
      const snap = await this.col().get();
      return snap.docs.map(docConId).sort(porNombre);
    },
    async crear(datos) {
      await this.col().add({ ...datos, created_at: ahoraServidor() });
    },
    async eliminar(id) {
      await this.col().doc(id).delete();
    }
  };
}

const CategoriasDB = crearRepositorioSimple("categorias");
const ZonasDB      = crearRepositorioSimple("zonas_entrega");


// ── PEDIDOS ──────────────────────────────────────────────────────
const PedidosDB = {
  col: () => db.collection("pedidos"),

  // Crea el pedido Y descuenta el stock en UNA sola transacción:
  // si dos clientes compran la última libra de corvina al mismo tiempo,
  // solo uno lo logra. O se guarda todo, o no se guarda nada.
  async crear({ cliente, items, entrega, pago, notas }) {
    const pedidoRef = this.col().doc();

    await db.runTransaction(async (tx) => {
      // 1) LEER todos los productos (en una transacción, primero se lee)
      const refs = items.map(i => ProductosDB.col().doc(i.producto_id));
      const docs = await Promise.all(refs.map(r => tx.get(r)));

      // 2) VALIDAR stock y CONGELAR el precio actual de la base de datos
      const detalles = items.map((item, i) => {
        const prod = docs[i].data();
        if (!docs[i].exists || !prod.activo) throw new Error(`${item.nombre} ya no está disponible`);
        if ((prod.stock_actual || 0) < item.cantidad) {
          throw new Error(`Stock insuficiente de ${prod.nombre}: quedan ${fmtCant(prod.stock_actual)} ${prod.unidad}`);
        }
        const recargo = PRESENTACIONES[item.presentacion]?.recargo || 0;
        const precio_unitario = redondear(prod.precio + recargo);
        return {
          producto_id:     item.producto_id,
          nombre_producto: prod.nombre,          // nombre COPIADO
          presentacion:    item.presentacion,
          unidad:          prod.unidad,
          cantidad:        item.cantidad,
          precio_unitario,                       // precio CONGELADO
          subtotal:        redondear(precio_unitario * item.cantidad)
        };
      });

      // 3) ESCRIBIR: descontar stock + bitácora + pedido
      detalles.forEach((d, i) => {
        const nuevoStock = redondear(docs[i].data().stock_actual - d.cantidad);
        tx.update(refs[i], { stock_actual: nuevoStock });
        MovimientosDB.registrarEnTx(tx, {
          producto_id: d.producto_id, producto_nombre: d.nombre_producto, tipo: "salida",
          cantidad: d.cantidad, motivo: "Venta", pedido_id: pedidoRef.id, usuario_id: cliente.id
        });
      });

      const subtotal = redondear(detalles.reduce((s, d) => s + d.subtotal, 0));
      const total    = redondear(subtotal + entrega.tarifa_envio);

      tx.set(pedidoRef, {
        cliente_id:       cliente.id,
        cliente_nombre:   cliente.nombreCompleto,
        cliente_telefono: cliente.telefono || "",
        ...entrega,                // tipo_entrega, zona_id, zona_nombre, direccion, referencia, tarifa_envio
        ...pago,                   // forma_pago + datos que devolvió la estrategia
        detalles,
        subtotal,
        total,
        notas:            notas || "",
        estado:           "pendiente",
        repartidor_id:    null,
        repartidor_nombre: null,
        tiempo_estimado:  null,
        historial: [{
          estado_nuevo: "pendiente",
          fecha:        new Date().toISOString(),
          nota:         "Pedido creado por el cliente",
          usuario:      cliente.nombreCompleto
        }],
        created_at: ahoraServidor()
      });
    });

    return pedidoRef.id;
  },

  async obtener(id) {
    const doc = await this.col().doc(id).get();
    return doc.exists ? docConId(doc) : null;
  },

  // Tiempo real: la pantalla se actualiza sola cuando cambia el pedido
  escuchar(id, alCambiar, alFallar) {
    return this.col().doc(id).onSnapshot(
      (doc) => alCambiar(doc.exists ? docConId(doc) : null),
      alFallar
    );
  },

  async listarDeCliente(clienteId) {
    const snap = await this.col().where("cliente_id", "==", clienteId).get();
    return snap.docs.map(docConId).sort(porFechaDesc);
  },

  async listarDeRepartidor(repartidorId) {
    const snap = await this.col().where("repartidor_id", "==", repartidorId).get();
    return snap.docs.map(docConId).sort(porFechaDesc);
  },

  async listarTodos(estado = "") {
    const consulta = estado ? this.col().where("estado", "==", estado) : this.col();
    const snap = await consulta.get();
    return snap.docs.map(docConId).sort(porFechaDesc);
  },

  // ── PATRÓN STATE en acción ──
  // El estado actual (objeto) decide si la transición es válida.
  async cambiarEstado(pedidoId, nuevoEstado, usuario, { nota = "", repartidor = null, evidencia_url = null } = {}) {
    const ref = this.col().doc(pedidoId);

    await db.runTransaction(async (tx) => {
      const pedido = (await tx.get(ref)).data();
      const estadoActual = EstadoFactory.crear(pedido.estado);

      if (!estadoActual.puedeIrA(nuevoEstado, pedido)) {
        throw new Error(`No se puede pasar de "${estadoActual.etiqueta}" a "${EstadoFactory.crear(nuevoEstado).etiqueta}"`);
      }

      const cambios = {};
      if (nuevoEstado === "en_camino") {
        if (!repartidor && !pedido.repartidor_id) throw new Error("Asigna un repartidor antes de enviarlo");
        if (repartidor) {
          cambios.repartidor_id = repartidor.id;
          cambios.repartidor_nombre = repartidor.nombreCompleto;
        }
      }

      // Foto de evidencia que sube el repartidor al entregar
      if (evidencia_url) cambios.evidencia_url = evidencia_url;

      // Si el nuevo estado libera stock (Cancelado), se devuelve al inventario
      const estadoNuevo = EstadoFactory.crear(nuevoEstado);
      if (estadoNuevo.liberaStock()) {
        const refs = pedido.detalles.map(d => ProductosDB.col().doc(d.producto_id));
        const docs = await Promise.all(refs.map(r => tx.get(r)));   // leer antes de escribir
        pedido.detalles.forEach((d, i) => {
          tx.update(refs[i], { stock_actual: redondear((docs[i].data().stock_actual || 0) + d.cantidad) });
          MovimientosDB.registrarEnTx(tx, {
            producto_id: d.producto_id, producto_nombre: d.nombre_producto, tipo: "entrada",
            cantidad: d.cantidad, motivo: "Devolución por pedido cancelado",
            pedido_id: pedidoId, usuario_id: usuario.id
          });
        });
      }

      // Historial append-only: se AGREGA una entrada, nunca se borra
      tx.update(ref, {
        ...cambios,
        estado: nuevoEstado,
        historial: [...(pedido.historial || []), {
          estado_nuevo: nuevoEstado,
          fecha:        new Date().toISOString(),
          nota,
          usuario:      `${usuario.nombreCompleto} (${usuario.etiquetaRol})`
        }]
      });
    });
  },

  // ── Correcciones por error (solo administrador) ──

  // Cambiar el repartidor asignado mientras el pedido va en camino
  async reasignarRepartidor(pedidoId, repartidor, usuario, motivo = "") {
    const ref = this.col().doc(pedidoId);
    await db.runTransaction(async (tx) => {
      const pedido = (await tx.get(ref)).data();
      if (pedido.estado !== "en_camino") throw new Error("Solo se reasigna un pedido que está en camino");
      if (pedido.repartidor_id === repartidor.id) throw new Error("Ese repartidor ya tiene asignado el pedido");
      tx.update(ref, {
        repartidor_id: repartidor.id,
        repartidor_nombre: repartidor.nombreCompleto,
        tiempo_estimado: null,
        historial: [...(pedido.historial || []), {
          estado_nuevo: pedido.estado,
          fecha: new Date().toISOString(),
          nota: `Repartidor cambiado: ${pedido.repartidor_nombre || "—"} → ${repartidor.nombreCompleto}${motivo ? ". " + motivo : ""}`,
          usuario: `${usuario.nombreCompleto} (${usuario.etiquetaRol})`
        }]
      });
    });
  },

  // Corregir tipo de entrega, sector o dirección. Recalcula el total.
  async editarEntrega(pedidoId, entrega, usuario) {
    const ref = this.col().doc(pedidoId);
    await db.runTransaction(async (tx) => {
      const pedido = (await tx.get(ref)).data();
      if (!PedidosDB.ENTREGA_EDITABLE.includes(pedido.estado)) {
        throw new Error("La entrega solo se puede corregir antes de que el pedido salga o esté listo");
      }
      const total = redondear(pedido.subtotal + entrega.tarifa_envio);
      const antes = pedido.tipo_entrega === "retiro" ? "Retiro en local" : `${pedido.zona_nombre} — ${pedido.direccion}`;
      const ahora = entrega.tipo_entrega === "retiro" ? "Retiro en local" : `${entrega.zona_nombre} — ${entrega.direccion}`;
      tx.update(ref, {
        ...entrega,
        total,
        historial: [...(pedido.historial || []), {
          estado_nuevo: pedido.estado,
          fecha: new Date().toISOString(),
          nota: `Entrega corregida: ${antes} → ${ahora}. Nuevo total ${fmt(total)}`,
          usuario: `${usuario.nombreCompleto} (${usuario.etiquetaRol})`
        }]
      });
    });
  },

  ENTREGA_EDITABLE: ["pendiente", "confirmado", "en_preparacion"],

  async registrarTiempoEstimado(pedidoId, minutos, usuario) {
    const pedido = await this.obtener(pedidoId);
    await this.col().doc(pedidoId).update({
      tiempo_estimado: minutos,
      historial: firebase.firestore.FieldValue.arrayUnion({
        estado_nuevo: pedido.estado,
        fecha:        new Date().toISOString(),
        nota:         `Llega en aproximadamente ${minutos} minutos`,
        usuario:      `${usuario.nombreCompleto} (${usuario.etiquetaRol})`
      })
    });
  }
};


// ── DATOS INICIALES (se cargan una sola vez desde Configuración) ──
async function cargarDatosIniciales(usuarioId) {
  const yaExisten = await CategoriasDB.col().limit(1).get();
  if (!yaExisten.empty) throw new Error("Los datos iniciales ya fueron cargados");

  const categorias = ["Pescados", "Mariscos", "Crustáceos", "Moluscos"];
  const zonas = [
    { nombre: "Tarqui",          tarifa: 1.00 },
    { nombre: "Manta Centro",    tarifa: 1.00 },
    { nombre: "Campus ULEAM",    tarifa: 1.00 },
    { nombre: "Los Esteros",     tarifa: 1.25 },
    { nombre: "Jocay",           tarifa: 1.25 },
    { nombre: "Barbasquillo",    tarifa: 1.50 },
    { nombre: "Urbirríos",       tarifa: 1.75 },
    { nombre: "San Mateo",       tarifa: 2.50 }
  ];
  const origen = "Muelle artesanal de Tarqui";
  const productos = [
    { nombre: "Albacora",      categoria: "Pescados",   precio: 2.50, unidad: "lb",     stock_actual: 40, admite_presentacion: true,  descripcion: "Atún de aleta amarilla, ideal para encebollado." },
    { nombre: "Dorado",        categoria: "Pescados",   precio: 3.00, unidad: "lb",     stock_actual: 30, admite_presentacion: true,  descripcion: "Carne blanca y firme, perfecto para apanado." },
    { nombre: "Picudo",        categoria: "Pescados",   precio: 2.75, unidad: "lb",     stock_actual: 25, admite_presentacion: true,  descripcion: "Excelente para ceviche y a la plancha." },
    { nombre: "Corvina",       categoria: "Pescados",   precio: 4.50, unidad: "lb",     stock_actual: 20, admite_presentacion: true,  descripcion: "Pescado fino de carne suave." },
    { nombre: "Pargo",         categoria: "Pescados",   precio: 3.75, unidad: "lb",     stock_actual: 15, admite_presentacion: true,  descripcion: "Ideal para frito entero." },
    { nombre: "Camarón",       categoria: "Crustáceos", precio: 3.50, unidad: "lb",     stock_actual: 30, admite_presentacion: false, descripcion: "Camarón mediano fresco." },
    { nombre: "Langostino",    categoria: "Crustáceos", precio: 6.00, unidad: "lb",     stock_actual: 10, admite_presentacion: false, descripcion: "Langostino grande." },
    { nombre: "Pulpo",         categoria: "Moluscos",   precio: 5.00, unidad: "lb",     stock_actual: 12, admite_presentacion: false, descripcion: "Pulpo fresco, limpio." },
    { nombre: "Calamar",       categoria: "Moluscos",   precio: 3.25, unidad: "lb",     stock_actual: 15, admite_presentacion: false, descripcion: "Para encocado o apanado." },
    { nombre: "Concha prieta", categoria: "Moluscos",   precio: 6.00, unidad: "docena", stock_actual: 20, admite_presentacion: false, descripcion: "Concha negra para ceviche." }
  ];

  for (const nombre of categorias) await CategoriasDB.crear({ nombre });
  for (const zona of zonas)        await ZonasDB.crear(zona);
  for (const p of productos) {
    await ProductosDB.crear({
      ...p, origen, fecha_captura: hoyISO(), stock_minimo: 5, imagen_url: null
    }, usuarioId);
  }
}
