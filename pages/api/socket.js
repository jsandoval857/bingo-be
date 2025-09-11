import { Server } from "socket.io";

let jugadores = [];
let numerosAnunciados = [];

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
      
      // Enviar jugadores activos al conectarse
      socket.emit("jugadoresActivos", jugadores);
      
      // Registrar nuevo jugador
      socket.on("registrarJugador", (nombre, carton) => {
        console.log("📝 Jugador registrado:", nombre);
        
        // Verificar si el jugador ya existe
        const jugadorExistente = jugadores.find(j => j.nombre === nombre);
        if (!jugadorExistente) {
          const nuevoJugador = {
            id: socket.id,
            nombre: nombre,
            carton: carton
          };
          
          jugadores.push(nuevoJugador);
          
          // Notificar a todos los clientes sobre la lista actualizada
          io.emit("jugadoresActivos", jugadores);
          console.log("📊 Jugadores actuales:", jugadores.map(j => j.nombre));
        }
      });

      // Manejar nuevo número generado por el host
      socket.on("nuevoNumero", (numero) => {
        console.log("🎲 Nuevo número anunciado:", numero);
        
        // Agregar a la lista de números anunciados si no está ya
        if (!numerosAnunciados.includes(numero)) {
          numerosAnunciados.push(numero);
          
          // Enviar a todos los clientes
          io.emit("numeroAnunciado", numero);
          console.log("📋 Números anunciados:", numerosAnunciados);
        }
      });

      // Manejar cuando un jugador canta BINGO
      socket.on("bingo", () => {
        console.log("🎉 Un jugador cantó BINGO:", socket.id);
        
        // Encontrar el jugador que cantó BINGO
        const jugadorGanador = jugadores.find(j => j.id === socket.id);
        
        if (jugadorGanador) {
          console.log("🏆 Ganador:", jugadorGanador.nombre);
          
          // Notificar a todos sobre el ganador
          io.emit("bingoCantado", jugadorGanador.nombre);
        }
      });

      // MEJORA 2: Manejar reinicio de juego desde el host
      socket.on("juegoReiniciado", () => {
        console.log("🔄 Host reinició el juego - notificando a jugadores...");
        numerosAnunciados = [];
        
        // Notificar a todos los jugadores que deben recargar/reingresar
        io.emit("juegoReiniciado", {
          mensaje: "El anunciador ha reiniciado el juego. Por favor, vuelve a ingresar.",
          timestamp: new Date().toISOString()
        });
        
        // Limpiar la lista de jugadores para forzar re-registro
        jugadores = [];
        io.emit("jugadoresActivos", []);
      });

      // Manejar actualización de cartón de jugador
      socket.on("actualizarCarton", (nuevoCarton) => {
        console.log("🔄 Jugador actualizó cartón:", socket.id);
        
        // Encontrar y actualizar el cartón del jugador
        const jugador = jugadores.find(j => j.id === socket.id);
        if (jugador) {
          jugador.carton = nuevoCarton;
          console.log(`📝 Cartón actualizado para ${jugador.nombre}`);
          
          // Opcional: notificar que el cartón se actualizó
          socket.emit("cartonActualizado", {
            mensaje: "Cartón actualizado exitosamente",
            carton: nuevoCarton
          });
        }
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
        io.emit("jugadoresActivos", []);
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