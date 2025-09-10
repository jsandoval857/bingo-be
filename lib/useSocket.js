"use client";
import { useEffect, useState } from "react";
import { io } from "socket.io-client";

export default function useSocket() {
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    console.log("🔄 Intentando conectar a Socket.IO...");
    
    // Obtener la URL base actual
    const serverUrl = process.env.NODE_ENV === 'production' 
      ? window.location.origin 
      : `${window.location.protocol}//${window.location.hostname}:3000`;
    
    console.log("🌐 URL del servidor:", serverUrl);

    const newSocket = io(serverUrl, {
      path: "/api/socket_io",
      transports: ["polling", "websocket"], // Polling primero
      timeout: 20000,
      forceNew: true,
    });

    newSocket.on("connect", () => {
      console.log("✅ Conectado:", newSocket.id);
      setConnected(true);
    });

    newSocket.on("disconnect", (reason) => {
      console.log("❌ Desconectado:", reason);
      setConnected(false);
    });

    newSocket.on("connect_error", (error) => {
      console.error("❌ Error de conexión:", error);
    });

    setSocket(newSocket);

    return () => {
      console.log("🧹 Limpiando socket");
      newSocket.disconnect();
    };
  }, []);

  return { socket, connected };
}