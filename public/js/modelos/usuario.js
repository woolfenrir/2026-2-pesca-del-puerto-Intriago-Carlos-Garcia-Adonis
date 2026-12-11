// ═══════════════════════════════════════════════════════════════
// modelos/usuario.js
//
// ── MOO: HERENCIA ────────────────────────────────────────────────
// Usuario es la clase BASE (abstracta). Cliente, Repartidor y
// Administrador HEREDAN sus atributos (nombre, correo, rol...) y
// sus métodos comunes (nombreCompleto, estaActivo).
// Justificación: los 3 roles comparten los mismos datos personales
// y el mismo login; solo cambia lo que cada uno PUEDE HACER.
//
// ── MOO: POLIMORFISMO ────────────────────────────────────────────
// Los métodos paginaInicio(), menu() y puedeAcceder() se llaman
// igual para cualquier usuario, pero cada subclase los SOBRESCRIBE
// con su propio comportamiento. El código que los llama (auth.js)
// nunca pregunta "if rol === ...": solo invoca usuario.menu().
//
// ── MOO: PATRÓN FACTORY ──────────────────────────────────────────
// UsuarioFactory convierte el documento de Firestore en el objeto
// de la clase correcta según el campo "rol".
// ═══════════════════════════════════════════════════════════════

class Usuario {
  constructor({ id, nombre, apellido, correo, telefono = "", rol, activo = true }) {
    if (new.target === Usuario) {
      throw new Error("Usuario es abstracta: usa Cliente, Repartidor o Administrador");
    }
    this.id = id;
    this.nombre = nombre;
    this.apellido = apellido;
    this.correo = correo;
    this.telefono = telefono;
    this.rol = rol;
    this.activo = activo;
  }

  // ── Métodos heredados (iguales para todos) ──
  get nombreCompleto() {
    return `${this.nombre} ${this.apellido}`.trim();
  }

  estaActivo() {
    return this.activo === true;
  }

  puedeAcceder(rolesPermitidos = []) {
    return rolesPermitidos.length === 0 || rolesPermitidos.includes(this.rol);
  }

  // ── Métodos abstractos (cada subclase DEBE sobrescribirlos) ──
  get etiquetaRol()  { throw new Error("Método abstracto: etiquetaRol"); }
  paginaInicio()     { throw new Error("Método abstracto: paginaInicio"); }
  menu()             { throw new Error("Método abstracto: menu"); }
}


class Cliente extends Usuario {
  constructor(datos) { super({ ...datos, rol: "cliente" }); }

  get etiquetaRol() { return "Cliente"; }

  paginaInicio() { return "/catalogo.html"; }

  menu() {
    return [
      { texto: "Catálogo",    icono: "bi-shop",         href: "/catalogo.html" },
      { texto: "Carrito",     icono: "bi-cart3",        href: "/carrito.html", contador: true },
      { texto: "Mis pedidos", icono: "bi-bag-check",    href: "/mis-pedidos.html" },
      { texto: "Mi perfil",   icono: "bi-person-gear",  href: "/perfil.html" }
    ];
  }
}


class Repartidor extends Usuario {
  constructor(datos) { super({ ...datos, rol: "repartidor" }); }

  get etiquetaRol() { return "Repartidor"; }

  paginaInicio() { return "/repartidor/entregas.html"; }

  menu() {
    return [
      { texto: "Mis entregas", icono: "bi-truck",       href: "/repartidor/entregas.html" },
      { texto: "Mi perfil",    icono: "bi-person-gear", href: "/perfil.html" }
    ];
  }
}


class Administrador extends Usuario {
  constructor(datos) { super({ ...datos, rol: "administrador" }); }

  get etiquetaRol() { return "Administrador"; }

  paginaInicio() { return "/admin/dashboard.html"; }

  // POLIMORFISMO: el administrador sobrescribe la regla heredada
  // y puede entrar a CUALQUIER página del sistema.
  puedeAcceder() { return true; }

  menu() {
    return [
      { texto: "Dashboard",     icono: "bi-speedometer2", href: "/admin/dashboard.html" },
      { texto: "Pedidos",       icono: "bi-receipt",      href: "/admin/pedidos.html" },
      { texto: "Productos",     icono: "bi-basket",       href: "/admin/productos.html" },
      { texto: "Usuarios",      icono: "bi-people",       href: "/admin/usuarios.html" },
      { texto: "Configuración", icono: "bi-gear",         href: "/admin/configuracion.html" },
      { texto: "Ver tienda",    icono: "bi-shop",         href: "/catalogo.html" },
      { texto: "Mi perfil",     icono: "bi-person-gear",  href: "/perfil.html" }
    ];
  }
}


class UsuarioFactory {
  static #clases = {
    cliente:       Cliente,
    repartidor:    Repartidor,
    administrador: Administrador
  };

  static crear(datos) {
    const Clase = UsuarioFactory.#clases[datos?.rol];
    if (!Clase) throw new Error(`Rol desconocido: ${datos?.rol}`);
    return new Clase(datos);
  }

  static roles() {
    return Object.keys(UsuarioFactory.#clases);
  }
}
