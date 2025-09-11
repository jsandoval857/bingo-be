"use client";
import { useEffect, useState } from "react";
import { io, Socket } from 'socket.io-client';

export default function useSocket() {
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    console.log("🔄 Intentando conectar a Socket.IO...");
    
    // Obtener la URL base actual - simplificado
    const serverUrl = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    
    console.log("🌐 URL del servidor:", serverUrl);

    const newSocket = io(serverUrl, {
      path: "/api/socket_io",
      transports: ["polling", "websocket"],
      timeout: 20000,
      forceNew: true,
      autoConnect: true
    });

    newSocket.on("connect", () => {
      console.log("✅ Conectado con ID:", newSocket.id);
      setConnected(true);
    });

    newSocket.on("disconnect", (reason) => {
      console.log("❌ Desconectado:", reason);
      setConnected(false);
    });

    newSocket.on("connect_error", (error) => {
      console.error("❌ Error de conexión:", error);
      setConnected(false);
    });

    // Eventos de reconexión
    newSocket.on("reconnect", () => {
      console.log("🔄 Reconectado");
      setConnected(true);
    });

    newSocket.on("reconnect_error", (error) => {
      console.error("❌ Error de reconexión:", error);
    });

    setSocket(newSocket);

    return () => {
      console.log("🧹 Limpiando socket");
      newSocket.disconnect();
    };
  }, []);

  return { socket, connected };
}