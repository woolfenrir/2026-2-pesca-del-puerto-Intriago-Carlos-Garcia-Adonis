// ═══════════════════════════════════════════════════════════════
// ui.js  —  Utilidades de interfaz reutilizables (clean code: DRY)
// ═══════════════════════════════════════════════════════════════

// Formatear dinero: 3.5 → "$3.50"
const fmt = (n) => "$" + Number(n || 0).toFixed(2);

// Formatear cantidad: 2 → "2", 1.5 → "1.5"
const fmtCant = (n) => Number(n || 0).toLocaleString("es-EC", { maximumFractionDigits: 2 });

// Evita que un texto escrito por el usuario se ejecute como HTML (XSS)
function escapeHtml(texto) {
  return String(texto ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

// ── Celular ecuatoriano: obligatorio, 10 dígitos, empieza con 09 ──
// (Firestore valida la misma regla en firestore.rules)
const REGEX_CELULAR = /^09\d{8}$/;
const normalizarCelular = (texto) => String(texto || "").replace(/[\s-]/g, "");
function validarCelular(texto) {
  const celular = normalizarCelular(texto);
  if (!celular) return "El celular es obligatorio.";
  if (!REGEX_CELULAR.test(celular)) return "El celular debe tener 10 dígitos y empezar con 09 (ej: 0991234567).";
  return null;
}

// Fecha de Firestore (Timestamp) o ISO → texto legible
function fmtFecha(valor, conHora = true) {
  if (!valor) return "—";
  const fecha = valor.toDate ? valor.toDate() : new Date(valor);
  const opciones = conHora
    ? { dateStyle: "medium", timeStyle: "short" }
    : { dateStyle: "medium" };
  return fecha.toLocaleString("es-EC", opciones);
}

// Fecha de hoy en formato YYYY-MM-DD (para inputs type="date")
function hoyISO() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

// Notificación flotante
function mostrarToast(mensaje, tipo = "success") {
  const colores = { success: "bg-success", danger: "bg-danger", warning: "bg-warning text-dark", info: "bg-info text-dark" };
  let contenedor = document.querySelector(".toast-container");
  if (!contenedor) {
    contenedor = document.createElement("div");
    contenedor.className = "toast-container";
    document.body.appendChild(contenedor);
  }
  const toast = document.createElement("div");
  toast.className = `toast show align-items-center text-white border-0 ${colores[tipo] || colores.success}`;
  toast.innerHTML = `<div class="d-flex">
      <div class="toast-body">${escapeHtml(mensaje)}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto"></button>
    </div>`;
  toast.querySelector("button").onclick = () => toast.remove();
  contenedor.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}

// Bloque de "cargando..."
const SPINNER = `<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>`;

// Botón con estado de carga (evita doble clic al guardar)
async function conBotonOcupado(boton, accion) {
  const textoOriginal = boton.innerHTML;
  boton.disabled = true;
  boton.innerHTML = `<span class="spinner-border spinner-border-sm"></span> Procesando...`;
  try {
    return await accion();
  } finally {
    boton.disabled = false;
    boton.innerHTML = textoOriginal;
  }
}
