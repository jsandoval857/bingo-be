import { Server } from "socket.io";

// Lista predefinida de usuarios
const USUARIOS_REGISTRADOS = [
  { username: "golave", nombre: "Guido"},
  { username: "lcuadros", nombre: "Luis []"},
  { username: "ryevene1", nombre: "Robinson"},
  { username: "ccabezas", nombre: "Claudia Cabezas"},
  { username: "gmarchan", nombre: "Gabriel"},
  { username: "cescob90", nombre: "Cristian"},
  { username: "jaraya15", nombre: "Jose Luis"},
  { username: "jsandov2", nombre: "Sandoval"},
  { username: "jfragoza", nombre: "Juanita"},
  { username: "ogonzal3", nombre: "Oscar"},
  { username: "mcarranz", nombre: "Maria Jose"},
  { username: "oanka", nombre: "Samira"},
  { username: "cvillal7", nombre: "Claudia Villalobos"},
  { username: "ahaack", nombre: "Alex"},
  { username: "pvivanc1", nombre: "Priscilla"},
  { username: "vfalcon", nombre: "Victor Falcon"},
  { username: "cgatica2", nombre: "Camilo"},
  { username: "vcontre1", nombre: "Victor Contreras"},
  { username: "fcampos3", nombre: "Franklin"},
  { username: "ndorante", nombre: "Ninoska"},
  { username: "jvalen19", nombre: "Jaime"},
];

// --- Estado del Juego (Volátil) ---
// ADVERTENCIA: Este estado se pierde si el servidor se reinicia.
// Para producción, considera usar una base de datos en memoria como Redis.
let jugadores = [];
let usuariosDesconectados = []; // Historial de usuarios que se desconectaron
let numerosAnunciados = [];
let juegoActivo = true;
let bingoEnVerificacion = null; // Para almacenar el BINGO pendiente de verificación
let modoCartonLleno = false; // Para continuar hasta cartón lleno

// Función para verificar si un cartón tiene BINGO
function verificarBingo(carton, numerosMarcados) {
  // Verificar filas
  for (let fila = 0; fila < 5; fila++) {
    let filaCompleta = true;
    for (let col = 0; col < 5; col++) {
      const numero = carton[col][fila];
      if (numero !== "★" && !numerosMarcados.includes(numero)) {
        filaCompleta = false;
        break;
      }
    }
    if (filaCompleta) return { valido: true, tipo: "fila", indice: fila };
  }

  // Verificar columnas
  for (let col = 0; col < 5; col++) {
    let columnaCompleta = true;
    for (let fila = 0; fila < 5; fila++) {
      const numero = carton[col][fila];
      if (numero !== "★" && !numerosMarcados.includes(numero)) {
        columnaCompleta = false;
        break;
      }
    }
    if (columnaCompleta) return { valido: true, tipo: "columna", indice: col };
  }

  // Verificar diagonal principal
  let diagonalPrincipalCompleta = true;
  for (let i = 0; i < 5; i++) {
    const numero = carton[i][i];
    if (numero !== "★" && !numerosMarcados.includes(numero)) {
      diagonalPrincipalCompleta = false;
      break;
    }
  }
  if (diagonalPrincipalCompleta) return { valido: true, tipo: "diagonal", indice: 1 };

  // Verificar diagonal secundaria
  let diagonalSecundariaCompleta = true;
  for (let i = 0; i < 5; i++) {
    const numero = carton[i][4 - i];
    if (numero !== "★" && !numerosMarcados.includes(numero)) {
      diagonalSecundariaCompleta = false;
      break;
    }
  }
  if (diagonalSecundariaCompleta) return { valido: true, tipo: "diagonal", indice: 2 };

  return { valido: false };
}

// Función para verificar cartón lleno
function verificarCartonLleno(carton, numerosMarcados) {
  for (let col = 0; col < 5; col++) {
    for (let fila = 0; fila < 5; fila++) {
      const numero = carton[col][fila];
      if (numero !== "★" && !numerosMarcados.includes(numero)) {
        return false;
      }
    }
  }
  return true;
}

export default function handler(req, res) {
  if (!res.socket.server.io) {
    console.log("🚀 Inicializando Socket.IO server...");
    
    const io = new Server(res.socket.server, {
      path: "/api/socket_io",
      addTrailingSlash: false,
      cors: {
        origin: "*",
        methods: ["GET", "POST"]
      }
    });

    io.on("connection", (socket) => {
      console.log("✅ Nuevo cliente conectado:", socket.id);
      
      // Enviar datos iniciales al conectarse
      socket.emit("jugadoresActivos", jugadores);
      socket.emit("usuariosDesconectados", usuariosDesconectados);
      
      // Calcular usuarios disponibles (no conectados actualmente)
      const usuariosConectados = jugadores.map(j => j.username);
      const usuariosDisponibles = USUARIOS_REGISTRADOS.filter(
        u => !usuariosConectados.includes(u.username)
      );
      socket.emit("usuariosDisponibles", usuariosDisponibles);
      
      socket.emit("estadoJuego", { 
        activo: juegoActivo,
        modoCartonLleno,
        bingoEnVerificacion 
      });
      
      // Si hay números anunciados, enviarlos
      if (numerosAnunciados.length > 0) {
        socket.emit("numerosAnunciados", numerosAnunciados);
      }
      
      // Registrar nuevo jugador con validación de usuario
      socket.on("registrarJugador", (datosJugador) => {
        const { username, carton } = datosJugador;
        console.log("📝 Intento de registro:", username);
        
        // Verificar que el usuario existe en la lista
        const usuarioValido = USUARIOS_REGISTRADOS.find(u => u.username === username);
        if (!usuarioValido) {
          socket.emit("errorRegistro", { mensaje: "Usuario no válido" });
          return;
        }
        
        // Verificar si el usuario ya está conectado
        const jugadorExistente = jugadores.find(j => j.username === username);
        if (jugadorExistente) {
          // Si el jugador ya existe (p.ej. reconexión o cambio de cartón), actualizamos sus datos
          console.log(`🔄 Actualizando cartón para ${jugadorExistente.nombre}`);
          jugadorExistente.carton = carton;
          jugadorExistente.numerosMarcados = []; // Resetear números marcados al cambiar de cartón
          jugadorExistente.id = socket.id; // Actualizar el socket ID en caso de reconexión
          
          // Notificar a todos sobre los jugadores activos (aunque no cambie la lista, puede que el cartón sí)
          io.emit("jugadoresActivos", jugadores);
          
          // Confirmar al cliente que la actualización fue exitosa
          socket.emit("registroExitoso", {
            jugador: {
              nombre: jugadorExistente.nombre,
              username: jugadorExistente.username
            }
          });
          // No continuamos para no crear un jugador duplicado
          return; 
        }
        
        const nuevoJugador = {
          id: socket.id,
          nombre: usuarioValido.nombre,
          username: username,
          carton: carton,
          numerosMarcados: [],
          tieneBingo: false,
          cartonLleno: false
        };
        
        jugadores.push(nuevoJugador);
        
        // Remover de desconectados si estaba ahí
        usuariosDesconectados = usuariosDesconectados.filter(u => u.username !== username);
        
        // Confirmar registro exitoso
        socket.emit("registroExitoso", {
          jugador: {
            nombre: usuarioValido.nombre,
            username: username
          }
        });
        
        // Actualizar usuarios disponibles para todos
        const usuariosConectados = jugadores.map(j => j.username);
        const nuevosUsuariosDisponibles = USUARIOS_REGISTRADOS.filter(
          u => !usuariosConectados.includes(u.username)
        );
        
        // Notificar a todos los clientes
        io.emit("jugadoresActivos", jugadores);
        io.emit("usuariosDesconectados", usuariosDesconectados);
        io.emit("usuariosDisponibles", nuevosUsuariosDisponibles);
        
        console.log("Jugadores actuales:", jugadores.map(j => j.nombre));
      });

      // Manejar nuevo número generado por el host
      socket.on("nuevoNumero", (numero) => {
        if (!juegoActivo && !modoCartonLleno) return;
        
        console.log("🎲 Nuevo número anunciado:", numero);
        
        // Agregar a la lista de números anunciados si no está ya
        if (!numerosAnunciados.includes(numero)) {
          numerosAnunciados.push(numero);
          
          // Enviar a todos los clientes
          io.emit("numeroAnunciado", numero);
          console.log("📋 Números anunciados:", numerosAnunciados);
        }
      });

      // Manejar cuando un jugador marca un número
      socket.on("marcarNumero", (numero) => {
        const jugador = jugadores.find(j => j.id === socket.id);
        if (jugador && (juegoActivo || modoCartonLleno)) {
          if (!jugador.numerosMarcados.includes(numero)) {
            jugador.numerosMarcados.push(numero);
            console.log(`✅ ${jugador.nombre} marcó el número ${numero}`);
            
            // Verificar si completó el cartón
            if (modoCartonLleno) {
              const cartonCompleto = verificarCartonLleno(jugador.carton, jugador.numerosMarcados);
              if (cartonCompleto) {
                jugador.cartonLleno = true;
                io.emit("cartonLleno", {
                  ganador: jugador.nombre,
                  username: jugador.username
                });
              }
            }
          }
        }
      });

      // Manejar cuando un jugador desmarca un número
      socket.on("desmarcarNumero", (numero) => {
        const jugador = jugadores.find(j => j.id === socket.id);
        if (jugador && (juegoActivo || modoCartonLleno)) {
          const index = jugador.numerosMarcados.indexOf(numero);
          if (index > -1) {
            jugador.numerosMarcados.splice(index, 1);
            jugador.cartonLleno = false; // Reset cartón lleno
            console.log(`❌ ${jugador.nombre} desmarcó el número ${numero}`);
          }
        }
      });

      // Manejar cuando un jugador canta BINGO
      socket.on("bingo", () => {
        if (!juegoActivo || bingoEnVerificacion) return;
        
        console.log("🎉 Un jugador cantó BINGO:", socket.id);
        
        // Encontrar el jugador que cantó BINGO
        const jugadorGanador = jugadores.find(j => j.id === socket.id);
        
        if (jugadorGanador) {
          // Verificar si realmente tiene BINGO
          const resultadoVerificacion = verificarBingo(jugadorGanador.carton, jugadorGanador.numerosMarcados);
          
          if (resultadoVerificacion.valido) {
            console.log("✅ BINGO válido:", jugadorGanador.nombre, resultadoVerificacion);
            
            // Pausar el juego para verificación
            juegoActivo = false;
            bingoEnVerificacion = {
              ganador: jugadorGanador.nombre,
              username: jugadorGanador.username,
              carton: jugadorGanador.carton,
              numerosMarcados: jugadorGanador.numerosMarcados,
              tipoBingo: resultadoVerificacion.tipo,
              indiceBingo: resultadoVerificacion.indice
            };
            
            jugadorGanador.tieneBingo = true;
            
            // Notificar a todos sobre la verificación del BINGO
            io.emit("bingoEnVerificacion", bingoEnVerificacion);
            io.emit("estadoJuego", { 
              activo: false, 
              modoCartonLleno, 
              bingoEnVerificacion 
            });
          } else {
            console.log("❌ BINGO inválido:", jugadorGanador.nombre);
            socket.emit("bingoInvalido", {
              mensaje: "Tu cartón no tiene BINGO válido. Verifica los números marcados."
            });
          }
        }
      });

      // Confirmar BINGO y terminar partida
      socket.on("confirmarBingo", () => {
        if (!bingoEnVerificacion) return;
        
        console.log("🏆 BINGO confirmado");
        
        // Notificar a todos sobre el ganador confirmado
        io.emit("bingoCantado", bingoEnVerificacion);
        
        // Reset para nueva partida
        bingoEnVerificacion = null;
        modoCartonLleno = false;
        
        io.emit("estadoJuego", { 
          activo: false, 
          modoCartonLleno: false, 
          bingoEnVerificacion: null 
        });
      });

      // Continuar juego después de BINGO (modo cartón lleno)
      socket.on("continuarCartonLleno", () => {
        if (!bingoEnVerificacion) return;
        
        console.log("📋 Continuando hasta cartón lleno");
        
        // Reactivar juego en modo cartón lleno
        juegoActivo = false; // El juego principal terminó
        modoCartonLleno = true;
        
        // Notificar a todos
        io.emit("modoCartonLleno", {
          mensaje: "Continuando hasta que alguien complete todo el cartón",
          ganadorBingo: bingoEnVerificacion.ganador
        });
        
        bingoEnVerificacion = null;
        
        io.emit("estadoJuego", { 
          activo: false, 
          modoCartonLleno: true, 
          bingoEnVerificacion: null 
        });
      });

      // Rechazar BINGO y continuar partida normal
      socket.on("rechazarBingo", () => {
        if (!bingoEnVerificacion) return;
        
        console.log("❌ BINGO rechazado, continuando partida");
        
        // Reactivar juego normal
        juegoActivo = true;
        
        // Quitar marca de BINGO al jugador
        const jugador = jugadores.find(j => j.username === bingoEnVerificacion.username);
        if (jugador) {
          jugador.tieneBingo = false;
        }
        
        bingoEnVerificacion = null;
        
        io.emit("bingoRechazado", {
          mensaje: "El BINGO fue rechazado, la partida continúa"
        });
        
        io.emit("estadoJuego", { 
          activo: true, 
          modoCartonLleno: false, 
          bingoEnVerificacion: null 
        });
      });

      // Manejar reinicio de juego desde el host
      socket.on("juegoReiniciado", () => {
        console.log("🔄 Host reinició el juego - limpiando estado...");
        numerosAnunciados = [];
        juegoActivo = true;
        bingoEnVerificacion = null;
        modoCartonLleno = false;
        
        // Limpiar números marcados y estados de todos los jugadores
        jugadores.forEach(jugador => {
          jugador.numerosMarcados = [];
          jugador.tieneBingo = false;
          jugador.cartonLleno = false;
        });
        
        // Notificar a todos los jugadores
        io.emit("juegoReiniciado", {
          mensaje: "El juego ha sido reiniciado",
          timestamp: new Date().toISOString()
        });
        
        // Enviar estado limpio
        io.emit("numerosAnunciados", []);
        io.emit("estadoJuego", { 
          activo: true, 
          modoCartonLleno: false, 
          bingoEnVerificacion: null 
        });
        io.emit("jugadoresActivos", jugadores);
      });

      // Obtener lista de usuarios disponibles
      socket.on("obtenerUsuarios", () => {
        const usuariosConectados = jugadores.map(j => j.username);
        const usuariosDisponibles = USUARIOS_REGISTRADOS.filter(
          u => !usuariosConectados.includes(u.username)
        );
        socket.emit("usuariosDisponibles", usuariosDisponibles);
      });

      // Manejar desconexión
      socket.on("disconnect", () => {
        console.log("❌ Cliente desconectado:", socket.id);
        
        // Remover jugador de la lista
        const index = jugadores.findIndex(j => j.id === socket.id);
        if (index !== -1) {
          const jugadorRemovido = jugadores.splice(index, 1)[0];
          console.log("👋 Jugador removido:", jugadorRemovido.nombre);
          
          // Agregar a lista de desconectados con timestamp
          usuariosDesconectados.push({
            nombre: jugadorRemovido.nombre,
            username: jugadorRemovido.username,
            desconectadoEn: new Date().toISOString()
          });
          
          // Actualizar usuarios disponibles
          const usuariosConectados = jugadores.map(j => j.username);
          const usuariosDisponibles = USUARIOS_REGISTRADOS.filter(
            u => !usuariosConectados.includes(u.username)
          );
          
          // Notificar a todos sobre los cambios
          io.emit("jugadoresActivos", jugadores);
          io.emit("usuariosDesconectados", usuariosDesconectados);
          io.emit("usuariosDisponibles", usuariosDisponibles);
        }
      });

      // Evento para limpiar todo (opcional - para debugging)
      socket.on("limpiarTodo", () => {
        console.log("🧹 Limpiando todo el estado del servidor...");
        jugadores = [];
        usuariosDesconectados = [];
        numerosAnunciados = [];
        juegoActivo = true;
        bingoEnVerificacion = null;
        modoCartonLleno = false;
        io.emit("jugadoresActivos", []);
        io.emit("usuariosDesconectados", []);
        io.emit("numerosAnunciados", []);
        io.emit("estadoJuego", { 
          activo: true, 
          modoCartonLleno: false, 
          bingoEnVerificacion: null 
        });
        io.emit("estadoLimpiado");
      });
    });

    // Evento para que un cliente (como el host al recargar) solicite el estado completo
    io.on("connection", (socket) => {
      socket.on("solicitarEstado", () => {
        console.log(`ℹ️ Cliente ${socket.id} solicitó estado actual.`);
        socket.emit("jugadoresActivos", jugadores);
        socket.emit("usuariosDesconectados", usuariosDesconectados);
        socket.emit("numerosAnunciados", numerosAnunciados);
        socket.emit("estadoJuego", { 
          activo: juegoActivo,
          modoCartonLleno,
          bingoEnVerificacion 
        });
        const usuariosConectados = jugadores.map(j => j.username);
        const usuariosDisponibles = USUARIOS_REGISTRADOS.filter(
          u => !usuariosConectados.includes(u.username)
        );
        socket.emit("usuariosDisponibles", usuariosDisponibles);
      });
    });

    res.socket.server.io = io;
    console.log("✅ Socket.IO server inicializado correctamente");
  } else {
    console.log("♻️ Socket.IO server ya está activo");
  }
  
  res.end();
}