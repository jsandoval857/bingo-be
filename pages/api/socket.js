import { Server } from "socket.io";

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
      
      // Tus eventos del bingo aquí...
      socket.on("registrarJugador", (nombre, carton) => {
        console.log("📝 Jugador registrado:", nombre);
        // ... resto del código
      });
    });

    res.socket.server.io = io;
  }
  
  res.end();
}