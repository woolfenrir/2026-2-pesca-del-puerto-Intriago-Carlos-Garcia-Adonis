// ═══════════════════════════════════════════════════════════════
// modelos/estado-pedido.js
//
// ── MOO: PATRÓN STATE ────────────────────────────────────────────
// Cada estado del pedido es una CLASE que sabe:
//   • a qué estados puede pasar (siguientes)
//   • si es final (ya no cambia)
//   • qué mensaje ve el cliente
//   • si al entrar en él se devuelve el stock
// El pedido delega en su estado actual: no hay cadenas de
// if (estado === "x") else if ... repartidas por el código.
// Agregar un estado nuevo = agregar UNA clase y registrarla.
//
// Flujo delivery: pendiente → confirmado → en_preparacion → en_camino → entregado
// Flujo retiro:   pendiente → confirmado → en_preparacion → listo_para_retirar → entregado
// ═══════════════════════════════════════════════════════════════

class EstadoPedido {
  constructor(nombre, etiqueta, color, icono) {
    if (new.target === EstadoPedido) {
      throw new Error("EstadoPedido es abstracta");
    }
    this.nombre = nombre;
    this.etiqueta = etiqueta;
    this.color = color;   // color de Bootstrap para el badge
    this.icono = icono;   // ícono de Bootstrap Icons
  }

  // Estados a los que se puede pasar desde aquí (se sobrescribe)
  siguientes(/* pedido */) { return []; }

  puedeIrA(nuevoEstado, pedido) {
    return this.siguientes(pedido).includes(nuevoEstado);
  }

  esFinal() { return false; }

  // ¿Al entrar en este estado se devuelve el stock reservado?
  liberaStock() { return false; }

  mensajeCliente() { return ""; }

  badge() {
    return `<span class="badge bg-${this.color}"><i class="bi ${this.icono}"></i> ${this.etiqueta}</span>`;
  }
}


class EstadoPendiente extends EstadoPedido {
  constructor() { super("pendiente", "Pendiente", "warning", "bi-hourglass-split"); }
  siguientes() { return ["confirmado", "cancelado"]; }
  mensajeCliente() { return "Recibimos tu pedido. Estamos verificando el pago."; }
}

class EstadoConfirmado extends EstadoPedido {
  constructor() { super("confirmado", "Confirmado", "info", "bi-check2-circle"); }
  siguientes() { return ["en_preparacion", "cancelado"]; }
  mensajeCliente() { return "Pago verificado. Tu pedido entra a preparación."; }
}

class EstadoEnPreparacion extends EstadoPedido {
  constructor() { super("en_preparacion", "En preparación", "primary", "bi-scissors"); }
  // El siguiente paso depende del tipo de entrega del pedido
  siguientes(pedido) {
    const siguiente = pedido?.tipo_entrega === "retiro" ? "listo_para_retirar" : "en_camino";
    return [siguiente, "cancelado"];
  }
  mensajeCliente() { return "Estamos limpiando y empacando tu pescado."; }
}

class EstadoEnCamino extends EstadoPedido {
  constructor() { super("en_camino", "En camino", "secondary", "bi-truck"); }
  siguientes() { return ["entregado"]; }
  mensajeCliente() { return "El repartidor va en camino a tu dirección."; }
}

class EstadoListoParaRetirar extends EstadoPedido {
  constructor() { super("listo_para_retirar", "Listo para retirar", "dark", "bi-shop"); }
  siguientes() { return ["entregado", "cancelado"]; }
  mensajeCliente() { return `Tu pedido te espera en: ${NEGOCIO.puntoRetiro}`; }
}

class EstadoEntregado extends EstadoPedido {
  constructor() { super("entregado", "Entregado", "success", "bi-bag-check-fill"); }
  esFinal() { return true; }
  mensajeCliente() { return "¡Pedido entregado! Gracias por comprar pesca artesanal de Manta."; }
}

class EstadoCancelado extends EstadoPedido {
  constructor() { super("cancelado", "Cancelado", "danger", "bi-x-circle"); }
  esFinal() { return true; }
  liberaStock() { return true; }
  mensajeCliente() { return "El pedido fue cancelado y el producto volvió al inventario."; }
}


class EstadoFactory {
  static #estados = Object.fromEntries(
    [
      new EstadoPendiente(), new EstadoConfirmado(), new EstadoEnPreparacion(),
      new EstadoEnCamino(), new EstadoListoParaRetirar(),
      new EstadoEntregado(), new EstadoCancelado()
    ].map(e => [e.nombre, e])
  );

  static crear(nombre) {
    const estado = EstadoFactory.#estados[nombre];
    if (!estado) throw new Error(`Estado desconocido: ${nombre}`);
    return estado;
  }

  static todos() {
    return Object.values(EstadoFactory.#estados);
  }
}
