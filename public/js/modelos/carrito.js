// ═══════════════════════════════════════════════════════════════
// modelos/carrito.js
//
// ── MOO: ENCAPSULAMIENTO ─────────────────────────────────────────
// Los productos del carrito están en un atributo PRIVADO (#items).
// Nadie puede modificarlos directamente: solo a través de los
// métodos públicos agregar(), actualizar(), quitar(), vaciar().
// Así el carrito siempre queda guardado y con totales correctos.
// ═══════════════════════════════════════════════════════════════

// Presentaciones del pescado: el recargo es por cada unidad (lb/kg)
const PRESENTACIONES = {
  entero:     { etiqueta: "Entero",             recargo: 0.00 },
  eviscerado: { etiqueta: "Limpio / eviscerado", recargo: 0.25 },
  fileteado:  { etiqueta: "Fileteado",           recargo: 0.75 }
};

class Carrito {
  static #CLAVE = "carrito_pesca_del_puerto";
  #items;

  constructor() {
    this.#items = JSON.parse(localStorage.getItem(Carrito.#CLAVE) || "{}");
  }

  #guardar() {
    localStorage.setItem(Carrito.#CLAVE, JSON.stringify(this.#items));
  }

  // El mismo pescado en otra presentación es otra línea del carrito
  static #clave(productoId, presentacion) {
    return `${productoId}|${presentacion}`;
  }

  agregar(producto, cantidad, presentacion = "entero") {
    if (cantidad <= 0) throw new Error("La cantidad debe ser mayor a cero");
    const clave = Carrito.#clave(producto.id, presentacion);
    const actual = this.#items[clave]?.cantidad || 0;
    const nuevaCantidad = +(actual + cantidad).toFixed(2);
    if (nuevaCantidad > producto.stock_actual) {
      throw new Error(`Solo hay ${fmtCant(producto.stock_actual)} ${producto.unidad} disponibles`);
    }
    this.#items[clave] = {
      producto_id:  producto.id,
      nombre:       producto.nombre,
      unidad:       producto.unidad,
      precio:       producto.precio,
      presentacion,
      recargo:      PRESENTACIONES[presentacion]?.recargo || 0,
      cantidad:     nuevaCantidad
    };
    this.#guardar();
  }

  actualizar(clave, cantidad) {
    if (!this.#items[clave]) return;
    if (cantidad <= 0) return this.quitar(clave);
    this.#items[clave].cantidad = +cantidad.toFixed(2);
    this.#guardar();
  }

  quitar(clave) {
    delete this.#items[clave];
    this.#guardar();
  }

  vaciar() {
    this.#items = {};
    this.#guardar();
  }

  // Devuelve COPIAS: modificar el resultado no altera el carrito
  items() {
    return Object.entries(this.#items).map(([clave, item]) => ({
      clave,
      ...item,
      precio_unitario: +(item.precio + item.recargo).toFixed(2),
      subtotal:        +((item.precio + item.recargo) * item.cantidad).toFixed(2)
    }));
  }

  subtotal() {
    return +this.items().reduce((suma, i) => suma + i.subtotal, 0).toFixed(2);
  }

  cantidadLineas() {
    return Object.keys(this.#items).length;
  }

  estaVacio() {
    return this.cantidadLineas() === 0;
  }
}
