// ═══════════════════════════════════════════════════════════════
// modelos/metodo-pago.js
//
// ── MOO: PATRÓN STRATEGY ─────────────────────────────────────────
// Cada forma de pago es una ESTRATEGIA intercambiable con la misma
// interfaz: camposHtml(), procesar(total), resumen(pedido).
// El checkout no sabe qué forma de pago eligió el cliente: solo
// llama metodo.procesar(total). Para agregar una forma nueva
// (ej. tarjeta) se crea UNA clase y se registra en PagoFactory;
// el flujo del pedido NO se toca (principio abierto/cerrado).
// ═══════════════════════════════════════════════════════════════

class MetodoPago {
  constructor(clave, etiqueta, icono) {
    if (new.target === MetodoPago) throw new Error("MetodoPago es abstracta");
    this.clave = clave;
    this.etiqueta = etiqueta;
    this.icono = icono;
  }

  // HTML de los campos extra que pide esta forma de pago
  camposHtml() { return ""; }

  // Valida y devuelve los datos del pago que se guardan en el pedido
  async procesar(/* total */) { throw new Error("Método abstracto: procesar"); }

  // ¿El administrador debe verificar el pago antes de confirmar?
  requiereVerificacion() { return true; }

  // Texto corto para el admin / repartidor
  resumen(/* pedido */) { return this.etiqueta; }
}


class PagoEfectivo extends MetodoPago {
  constructor() { super("efectivo", "Efectivo contra entrega", "bi-cash-coin"); }

  camposHtml() {
    return `<label class="form-label">¿Con cuánto vas a pagar? (para llevarte el cambio)</label>
      <div class="input-group">
        <span class="input-group-text">$</span>
        <input type="number" id="pago-con" class="form-control" min="0" step="0.01" placeholder="Ej: 20">
      </div>
      <small class="text-muted">Opcional. Pagas al recibir tu pedido.</small>`;
  }

  async procesar(total) {
    const pagaCon = parseFloat(document.getElementById("pago-con").value) || 0;
    if (pagaCon && pagaCon < total) {
      throw new Error(`El monto con el que pagas debe ser mayor o igual a ${fmt(total)}`);
    }
    return {
      forma_pago: this.clave,
      paga_con:   pagaCon || null,
      cambio:     pagaCon ? +(pagaCon - total).toFixed(2) : null
    };
  }

  requiereVerificacion() { return false; }

  resumen(pedido) {
    const cambio = pedido.cambio ? ` · llevar cambio de ${fmt(pedido.cambio)}` : "";
    return `💵 Cobrar ${fmt(pedido.total)} en efectivo${cambio}`;
  }
}


class PagoTransferencia extends MetodoPago {
  constructor() { super("transferencia", "Transferencia bancaria", "bi-bank"); }

  camposHtml() {
    return `<div class="alert alert-info small mb-2">
        Transfiere a: <strong>${escapeHtml(NEGOCIO.cuentaBancaria)}</strong>
      </div>
      <label class="form-label">Foto del comprobante *</label>
      <input type="file" id="comprobante" class="form-control" accept="image/*">`;
  }

  async procesar() {
    const archivo = document.getElementById("comprobante").files[0];
    if (!archivo) throw new Error("Sube la foto del comprobante de transferencia");
    const comprobante_url = await subirImagen(archivo, "comprobantes");
    return { forma_pago: this.clave, comprobante_url };
  }

  resumen() { return "🏦 Pagado por transferencia (no cobrar)"; }
}


class PagoDeUna extends MetodoPago {
  constructor() { super("deuna", "DeUna (pago con QR)", "bi-qr-code"); }

  camposHtml() {
    return `<div class="alert alert-info small mb-2">
        Paga con DeUna al número <strong>${escapeHtml(NEGOCIO.numeroDeUna)}</strong>
      </div>
      <label class="form-label">Número de transacción *</label>
      <input type="text" id="codigo-deuna" class="form-control" placeholder="Ej: 4587123">`;
  }

  async procesar() {
    const codigo = document.getElementById("codigo-deuna").value.trim();
    if (codigo.length < 5) throw new Error("Ingresa el número de transacción de DeUna");
    return { forma_pago: this.clave, referencia_pago: codigo };
  }

  resumen() { return "📱 Pagado con DeUna (no cobrar)"; }
}


class PagoFactory {
  static #metodos = Object.fromEntries(
    [new PagoEfectivo(), new PagoTransferencia(), new PagoDeUna()].map(m => [m.clave, m])
  );

  static crear(clave) {
    const metodo = PagoFactory.#metodos[clave];
    if (!metodo) throw new Error(`Forma de pago desconocida: ${clave}`);
    return metodo;
  }

  static todos() {
    return Object.values(PagoFactory.#metodos);
  }
}
