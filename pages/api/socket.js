import { Server } from "socket.io";

// Lista predefinida de usuarios
const USUARIOS_REGISTRADOS = [
  { nombre: "Jose Sandoval", username: "jsandov2" },
  { nombre: "Gabriel Marchant", username: "gmarchan" },
  { nombre: "Guido Olave", username: "golave" },
  { nombre: "Ninoska Dorante", username: "ndorante" }
];

let jugadores = [];
let numerosAnunciados = [];
let juegoActivo = true;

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
      socket.emit("usuariosDisponibles", USUARIOS_REGISTRADOS);
      socket.emit("estadoJuego", { activo: juegoActivo });
      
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
          socket.emit("errorRegistro", { mensaje: "Este usuario ya está conectado" });
          return;
        }
        
        const nuevoJugador = {
          id: socket.id,
          nombre: usuarioValido.nombre,
          username: username,
          carton: carton,
          numerosMarcados: [] // Para tracking de números marcados
        };
        
        jugadores.push(nuevoJugador);
        
        // Confirmar registro exitoso
        socket.emit("registroExitoso", {
          jugador: {
            nombre: usuarioValido.nombre,
            username: username
          }
        });
        
        // Notificar a todos los clientes sobre la lista actualizada
        io.emit("jugadoresActivos", jugadores);
        console.log("📊 Jugadores actuales:", jugadores.map(j => j.nombre));
      });

      // Manejar nuevo número generado por el host
      socket.on("nuevoNumero", (numero) => {
        if (!juegoActivo) return;
        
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
        if (jugador && juegoActivo) {
          if (!jugador.numerosMarcados.includes(numero)) {
            jugador.numerosMarcados.push(numero);
            console.log(`✅ ${jugador.nombre} marcó el número ${numero}`);
          }
        }
      });

      // Manejar cuando un jugador desmarca un número
      socket.on("desmarcarNumero", (numero) => {
        const jugador = jugadores.find(j => j.id === socket.id);
        if (jugador && juegoActivo) {
          const index = jugador.numerosMarcados.indexOf(numero);
          if (index > -1) {
            jugador.numerosMarcados.splice(index, 1);
            console.log(`❌ ${jugador.nombre} desmarcó el número ${numero}`);
          }
        }
      });

      // Manejar cuando un jugador canta BINGO
      socket.on("bingo", () => {
        if (!juegoActivo) return;
        
        console.log("🎉 Un jugador cantó BINGO:", socket.id);
        
        // Encontrar el jugador que cantó BINGO
        const jugadorGanador = jugadores.find(j => j.id === socket.id);
        
        if (jugadorGanador) {
          console.log("🏆 Ganador:", jugadorGanador.nombre);
          
          // Desactivar el juego
          juegoActivo = false;
          
          // Notificar a todos sobre el ganador
          io.emit("bingoCantado", {
            ganador: jugadorGanador.nombre,
            username: jugadorGanador.username,
            carton: jugadorGanador.carton,
            numerosMarcados: jugadorGanador.numerosMarcados
          });
          
          // Actualizar estado del juego
          io.emit("estadoJuego", { activo: false });
        }
      });

      // Manejar reinicio de juego desde el host
      socket.on("juegoReiniciado", () => {
        console.log("🔄 Host reinició el juego - limpiando estado...");
        numerosAnunciados = [];
        juegoActivo = true;
        
        // Limpiar números marcados de todos los jugadores
        jugadores.forEach(jugador => {
          jugador.numerosMarcados = [];
        });
        
        // Notificar a todos los jugadores
        io.emit("juegoReiniciado", {
          mensaje: "El juego ha sido reiniciado",
          timestamp: new Date().toISOString()
        });
        
        // Enviar estado limpio
        io.emit("numerosAnunciados", []);
        io.emit("estadoJuego", { activo: true });
        io.emit("jugadoresActivos", jugadores);
      });

      // Obtener lista de usuarios disponibles
      socket.on("obtenerUsuarios", () => {
        socket.emit("usuariosDisponibles", USUARIOS_REGISTRADOS);
      });

      // Manejar desconexión
      socket.on("disconnect", () => {
        console.log("❌ Cliente desconectado:", socket.id);
        
        // Remover jugador de la lista
        const index = jugadores.findIndex(j => j.id === socket.id);
        if (index !== -1) {
          const jugadorRemovido = jugadores.splice(index, 1)[0];
          console.log("👋 Jugador removido:", jugadorRemovido.nombre);
          
          // Notificar a todos sobre la lista actualizada
          io.emit("jugadoresActivos", jugadores);
        }
      });

      // Evento para limpiar todo (opcional - para debugging)
      socket.on("limpiarTodo", () => {
        console.log("🧹 Limpiando todo el estado del servidor...");
        jugadores = [];
        numerosAnunciados = [];
        juegoActivo = true;
        io.emit("jugadoresActivos", []);
        io.emit("numerosAnunciados", []);
        io.emit("estadoJuego", { activo: true });
        io.emit("estadoLimpiado");
      });
    });

    res.socket.server.io = io;
    console.log("✅ Socket.IO server inicializado correctamente");
  } else {
    console.log("♻️ Socket.IO server ya está activo");
  }
  
  res.end();
}