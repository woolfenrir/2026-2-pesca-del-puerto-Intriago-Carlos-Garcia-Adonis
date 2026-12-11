// ═══════════════════════════════════════════════════════════════
// firebase-config.js  —  SIEMPRE se carga primero
// Reemplaza los valores con los datos de TU proyecto:
// Firebase Console → ⚙️ Configuración del proyecto → Tus apps → Web
// ═══════════════════════════════════════════════════════════════

const firebaseConfig = {
  apiKey: "AIzaSyDri8ZcuxhHxbnAtffv-JJ6ykL6m1EIa5c",
  authDomain: "pesca-del-puerto.firebaseapp.com",
  projectId: "pesca-del-puerto",
  storageBucket: "pesca-del-puerto.firebasestorage.app",
  messagingSenderId: "1052216702567",
  appId: "1:1052216702567:web:a25fbe8585b9709db7c6c2"
};

// Cloudinary reemplaza a Firebase Storage (Storage ahora exige plan de pago).
// cloudinary.com → Dashboard → "Cloud name"
// Settings → Upload → Upload presets → crear uno en modo "Unsigned"
const CLOUDINARY = {
  cloudName:    "ukionn1k",
  uploadPreset: "bhlkbjhc"
};

// ── Inicializar Firebase una sola vez ─────────────────────────────
firebase.initializeApp(firebaseConfig);

// Clientes globales que usan todos los demás archivos
const auth = firebase.auth();
const db   = firebase.firestore();

// Datos del negocio (usados en varias pantallas)
const NEGOCIO = {
  nombre:          "Pesca del Puerto",
  ciudad:          "Manta",
  puntoRetiro:     "Local de venta — Playita Mía, Tarqui (junto al muelle artesanal)",
  cuentaBancaria:  "Banco Pichincha · Cta. Ahorros 2200XXXXXX · Pesca del Puerto",
  numeroDeUna:     "09XXXXXXXX"
};
