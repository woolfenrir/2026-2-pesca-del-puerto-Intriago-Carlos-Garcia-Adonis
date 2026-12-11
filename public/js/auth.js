// ═══════════════════════════════════════════════════════════════
// auth.js  —  Sesión, protección de páginas y barra de navegación
//
// Aquí se ve el POLIMORFISMO en acción: este archivo nunca
// pregunta "if (rol === 'cliente') ...". Solo le pide al objeto
// usuario que responda: usuario.puedeAcceder(), usuario.menu(),
// usuario.paginaInicio(). Cada clase responde a su manera.
// ═══════════════════════════════════════════════════════════════

let usuarioActual = null;   // objeto Cliente | Repartidor | Administrador

// Uso en cada página:
//   protegerPagina(["cliente"])                → solo clientes (y admin)
//   protegerPagina(["repartidor"])             → solo repartidores (y admin)
//   protegerPagina(["administrador"])          → solo admin
// Cada página define su propia función iniciarPagina(usuario).
function protegerPagina(rolesPermitidos = []) {
  auth.onAuthStateChanged(async (user) => {
    if (!user) return irA("/login.html");

    const usuario = await UsuariosDB.obtener(user.uid);
    if (!usuario || !usuario.estaActivo()) {
      await auth.signOut();
      sessionStorage.setItem("aviso_login", "Tu cuenta está desactivada. Contacta al administrador.");
      return irA("/login.html");
    }

    // POLIMORFISMO: cada clase decide si puede entrar
    if (!usuario.puedeAcceder(rolesPermitidos)) {
      return irA(usuario.paginaInicio());   // su página, no un bucle
    }

    usuarioActual = usuario;
    renderNavbar(usuario);
    if (typeof iniciarPagina === "function") iniciarPagina(usuario);
  });
}

function irA(ruta) {
  if (window.location.pathname !== ruta) window.location.href = ruta;
}

function cerrarSesion() {
  auth.signOut().then(() => irA("/login.html"));
}

// Barra de navegación construida a partir de usuario.menu()
function renderNavbar(usuario) {
  const nav = document.getElementById("navbar");
  if (!nav) return;
  const rutaActual = window.location.pathname.replace(/\.html$/, "");

  const enlaces = usuario.menu().map(op => {
    const activo = rutaActual === op.href.replace(/\.html$/, "") ? "active fw-bold" : "";
    const contador = op.contador
      ? ` <span class="badge bg-warning text-dark" id="contador-carrito">${new Carrito().cantidadLineas()}</span>`
      : "";
    return `<li class="nav-item"><a class="nav-link ${activo}" href="${op.href}">
              <i class="bi ${op.icono}"></i> ${op.texto}${contador}</a></li>`;
  }).join("");

  nav.className = "navbar navbar-expand-lg navbar-dark navbar-mar";
  nav.innerHTML = `<div class="container">
      <a class="navbar-brand fw-bold" href="${usuario.paginaInicio()}">🐟 ${NEGOCIO.nombre}</a>
      <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#menu-principal">
        <span class="navbar-toggler-icon"></span>
      </button>
      <div class="collapse navbar-collapse" id="menu-principal">
        <ul class="navbar-nav me-auto">${enlaces}</ul>
        <span class="navbar-text text-white me-3">
          <i class="bi bi-person-circle"></i> ${escapeHtml(usuario.nombreCompleto)}
          <span class="badge bg-light text-dark ms-1">${usuario.etiquetaRol}</span>
        </span>
        <button class="btn btn-outline-light btn-sm" onclick="cerrarSesion()">
          <i class="bi bi-box-arrow-right"></i> Salir</button>
      </div>
    </div>`;
}

function actualizarContadorCarrito() {
  const el = document.getElementById("contador-carrito");
  if (el) el.textContent = new Carrito().cantidadLineas();
}

// ── ATAJO OCULTO Ctrl+Shift+A → panel de administración ─────────
// Para clientes y repartidores no hace nada (puedeAcceder = false).
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey && e.shiftKey && e.key.toUpperCase() === "A") {
    e.preventDefault();
    if (usuarioActual?.puedeAcceder(["administrador"])) irA("/admin/dashboard.html");
  }
});
