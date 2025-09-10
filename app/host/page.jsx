"use client";
import { useEffect, useState, useRef } from "react";
import useSocket from "@/lib/useSocket";

export default function HostPage() {
  const { socket, connected } = useSocket();
  const [jugadores, setJugadores] = useState([]);
  const [numeros, setNumeros] = useState([]);
  const [bingo, setBingo] = useState(null);
  const [ultimoNumero, setUltimoNumero] = useState(null);
  const [juegoIniciado, setJuegoIniciado] = useState(false);
  const [autoMode, setAutoMode] = useState(false);
  const [intervalo, setIntervalo] = useState(5);
  const [tiempoRestante, setTiempoRestante] = useState(0);
  const autoIntervalRef = useRef(null);
  const countdownRef = useRef(null);

  useEffect(() => {

    console.log("🎯 Estado del host:");
    console.log("- Socket:", socket);
    console.log("- Connected:", connected);
    console.log("- Jugadores:", jugadores);
    if (!socket || !connected) {
      console.error("❌ No hay conexión");
      alert("No hay conexión con el servidor");
      return;
    }

    socket.on("jugadoresActivos", setJugadores);
    socket.on("numeroAnunciado", (n) => {
      setNumeros((prev) => [...prev, n]);
      setUltimoNumero(n);
    });
    socket.on("bingoCantado", (ganador) => {
      setBingo(ganador);
      setAutoMode(false);
      clearInterval(autoIntervalRef.current);
      clearInterval(countdownRef.current);
    });

    return () => {
      socket.off("jugadoresActivos");
      socket.off("numeroAnunciado");
      socket.off("bingoCantado");
    };
  }, [socket, connected]);

  // Auto-generación de números
  useEffect(() => {
    if (autoMode && juegoIniciado) {
      autoIntervalRef.current = setInterval(() => {
        generarNumero();
      }, intervalo * 1000);

      // Countdown
      setTiempoRestante(intervalo);
      countdownRef.current = setInterval(() => {
        setTiempoRestante(prev => {
          if (prev <= 1) {
            return intervalo;
          }
          return prev - 1;
        });
      }, 1000);

      return () => {
        clearInterval(autoIntervalRef.current);
        clearInterval(countdownRef.current);
      };
    } else {
      clearInterval(autoIntervalRef.current);
      clearInterval(countdownRef.current);
      setTiempoRestante(0);
    }
  }, [autoMode, juegoIniciado, intervalo]);

  function generarNumero() {
    if (!socket || !connected) {
      alert("No hay conexión con el servidor");
      return;
    }

    let total = Array.from({ length: 75 }, (_, i) => i + 1);
    let restantes = total.filter((n) => !numeros.includes(n));
    
    if (restantes.length === 0) {
      alert("🎉 ¡Se terminaron todos los números! Juego completado");
      setAutoMode(false);
      return;
    }
    
    let elegido = restantes[Math.floor(Math.random() * restantes.length)];
    socket.emit("nuevoNumero", elegido);
  }

  function iniciarJuego() {
    setJuegoIniciado(true);
    setBingo(null);
    setNumeros([]);
    setUltimoNumero(null);
  }

  function reiniciarJuego() {
    setJuegoIniciado(false);
    setAutoMode(false);
    setBingo(null);
    setNumeros([]);
    setUltimoNumero(null);
    setJugadores([]);
    clearInterval(autoIntervalRef.current);
    clearInterval(countdownRef.current);
  }

  function toggleAutoMode() {
    setAutoMode(!autoMode);
  }

  function getLetraBingo(numero) {
    if (numero >= 1 && numero <= 15) return 'B';
    if (numero >= 16 && numero <= 30) return 'I';
    if (numero >= 31 && numero <= 45) return 'N';
    if (numero >= 46 && numero <= 60) return 'G';
    if (numero >= 61 && numero <= 75) return 'O';
    return '';
  }

  if (!connected) {
    return (
      <div style={{ padding: 20, textAlign: "center" }}>
        <h2>🔄 Conectando al servidor...</h2>
        <p>Espera mientras establecemos la conexión</p>
      </div>
    );
  }

  return (
    <div style={{ 
      padding: 20, 
      maxWidth: 1200, 
      margin: "0 auto",
      fontFamily: "Arial, sans-serif"
    }}>
      {/* Header */}
      <div style={{ 
        textAlign: "center", 
        marginBottom: 30,
        backgroundColor: "#2c5aa0",
        color: "white",
        padding: "20px",
        borderRadius: "10px",
        boxShadow: "0 4px 8px rgba(0,0,0,0.1)"
      }}>
        <h1 style={{ margin: 0, fontSize: "2.5em" }}>🎤 ANUNCIADOR DE BINGO 🎤</h1>
        <p style={{ margin: "10px 0 0 0", fontSize: "1.2em" }}>
          Panel de control del juego
        </p>
      </div>

      {/* Ganador BINGO */}
      {bingo && (
        <div style={{
          backgroundColor: "#4CAF50",
          color: "white",
          padding: "20px",
          borderRadius: "10px",
          textAlign: "center",
          marginBottom: "20px",
          fontSize: "24px",
          fontWeight: "bold",
          animation: "pulse 2s infinite"
        }}>
          🏆 ¡{bingo} ha cantado BINGO! 🏆
          <div style={{ marginTop: "10px", fontSize: "16px" }}>
            <button 
              onClick={reiniciarJuego}
              style={{
                backgroundColor: "white",
                color: "#4CAF50",
                border: "none",
                padding: "10px 20px",
                borderRadius: "5px",
                cursor: "pointer",
                fontWeight: "bold"
              }}
            >
              🔄 Nueva partida
            </button>
          </div>
        </div>
      )}

      <div style={{ display: "flex", gap: "20px", alignItems: "flex-start" }}>
        
        {/* Panel principal */}
        <div style={{ flex: 2 }}>
          
          {/* Último número */}
          <div style={{ 
            textAlign: "center", 
            marginBottom: 30,
            backgroundColor: "#f8f9fa",
            padding: "30px",
            borderRadius: "15px",
            border: "3px solid #dee2e6"
          }}>
            {ultimoNumero ? (
              <>
                <h2 style={{ margin: "0 0 15px 0", color: "#495057" }}>Último número cantado:</h2>
                <div style={{
                  display: "inline-block",
                  backgroundColor: "#ff6b6b",
                  color: "white",
                  width: "120px",
                  height: "120px",
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "48px",
                  fontWeight: "bold",
                  margin: "10px",
                  boxShadow: "0 8px 16px rgba(0,0,0,0.2)"
                }}>
                  <div>
                    <div style={{ fontSize: "24px" }}>{getLetraBingo(ultimoNumero)}</div>
                    <div>{ultimoNumero}</div>
                  </div>
                </div>
              </>
            ) : (
              <p style={{ fontSize: "24px", color: "#6c757d", margin: 0 }}>
                ⏳ Esperando primer número...
              </p>
            )}
          </div>

          {/* Controles del juego */}
          <div style={{ 
            backgroundColor: "white",
            padding: "25px",
            borderRadius: "10px",
            boxShadow: "0 2px 10px rgba(0,0,0,0.1)",
            marginBottom: 20
          }}>
            {!juegoIniciado ? (
              <div style={{ textAlign: "center" }}>
                <button 
                  onClick={iniciarJuego}
                  disabled={jugadores.length === 0}
                  style={{
                    padding: "15px 30px",
                    fontSize: "20px",
                    backgroundColor: jugadores.length > 0 ? "#28a745" : "#ccc",
                    color: "white",
                    border: "none",
                    borderRadius: "8px",
                    cursor: jugadores.length > 0 ? "pointer" : "not-allowed",
                    fontWeight: "bold"
                  }}
                >
                  🚀 Iniciar Juego
                </button>
                {jugadores.length === 0 && (
                  <p style={{ color: "#dc3545", marginTop: "10px" }}>
                    ⚠️ Esperando jugadores para iniciar
                  </p>
                )}
              </div>
            ) : (
              <div>
                <div style={{ 
                  display: "flex", 
                  gap: "15px", 
                  alignItems: "center",
                  flexWrap: "wrap",
                  justifyContent: "center"
                }}>
                  <button 
                    onClick={generarNumero}
                    disabled={autoMode || bingo}
                    style={{
                      padding: "15px 25px",
                      fontSize: "18px",
                      backgroundColor: autoMode || bingo ? "#ccc" : "#007bff",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: autoMode || bingo ? "not-allowed" : "pointer",
                      fontWeight: "bold"
                    }}
                  >
                    🎲 Generar Número
                  </button>

                  <button 
                    onClick={toggleAutoMode}
                    disabled={bingo}
                    style={{
                      padding: "15px 25px",
                      fontSize: "18px",
                      backgroundColor: bingo ? "#ccc" : (autoMode ? "#dc3545" : "#ffc107"),
                      color: autoMode ? "white" : "black",
                      border: "none",
                      borderRadius: "8px",
                      cursor: bingo ? "not-allowed" : "pointer",
                      fontWeight: "bold"
                    }}
                  >
                    {autoMode ? "⏹️ Detener Auto" : "⏯️ Modo Auto"}
                  </button>

                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <label>⏱️ Intervalo:</label>
                    <select 
                      value={intervalo}
                      onChange={(e) => setIntervalo(Number(e.target.value))}
                      disabled={autoMode}
                      style={{
                        padding: "8px",
                        borderRadius: "5px",
                        border: "2px solid #ddd"
                      }}
                    >
                      <option value={3}>3s</option>
                      <option value={5}>5s</option>
                      <option value={10}>10s</option>
                      <option value={15}>15s</option>
                      <option value={30}>30s</option>
                    </select>
                  </div>

                  <button 
                    onClick={reiniciarJuego}
                    style={{
                      padding: "15px 25px",
                      fontSize: "18px",
                      backgroundColor: "#6c757d",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: "bold"
                    }}
                  >
                    🔄 Reiniciar
                  </button>
                </div>

                {/* Countdown para modo automático */}
                {autoMode && tiempoRestante > 0 && (
                  <div style={{ 
                    textAlign: "center", 
                    marginTop: "15px",
                    fontSize: "20px",
                    color: "#dc3545"
                  }}>
                    ⏳ Próximo número en: <strong>{tiempoRestante}s</strong>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Historial de números */}
          {numeros.length > 0 && (
            <div style={{ 
              backgroundColor: "white",
              padding: "20px",
              borderRadius: "10px",
              boxShadow: "0 2px 10px rgba(0,0,0,0.1)"
            }}>
              <h3 style={{ marginTop: 0, color: "#495057" }}>
                📋 Números cantados ({numeros.length}/75):
              </h3>
              <div style={{ 
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(60px, 1fr))",
                gap: "5px",
                maxHeight: "200px",
                overflowY: "auto",
                padding: "10px",
                backgroundColor: "#f8f9fa",
                borderRadius: "5px"
              }}>
                {numeros.map((num, index) => (
                  <div 
                    key={index}
                    style={{
                      backgroundColor: num === ultimoNumero ? "#ff6b6b" : "#28a745",
                      color: "white",
                      padding: "8px",
                      borderRadius: "5px",
                      textAlign: "center",
                      fontSize: "14px",
                      fontWeight: "bold"
                    }}
                  >
                    {getLetraBingo(num)}-{num}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Panel lateral - Jugadores */}
        <div style={{ flex: 1, minWidth: "250px" }}>
          <div style={{ 
            backgroundColor: "white",
            padding: "20px",
            borderRadius: "10px",
            boxShadow: "0 2px 10px rgba(0,0,0,0.1)",
            position: "sticky",
            top: "20px"
          }}>
            <h3 style={{ marginTop: 0, color: "#495057" }}>
              👥 Jugadores activos ({jugadores.length}):
            </h3>
            
            {jugadores.length === 0 ? (
              <p style={{ 
                color: "#6c757d", 
                fontStyle: "italic",
                textAlign: "center",
                padding: "20px"
              }}>
                ⏳ Esperando jugadores...
              </p>
            ) : (
              <ul style={{ 
                listStyle: "none", 
                padding: 0,
                maxHeight: "300px",
                overflowY: "auto"
              }}>
                {jugadores.map((jugador, index) => (
                  <li 
                    key={index}
                    style={{
                      backgroundColor: "#f8f9fa",
                      margin: "8px 0",
                      padding: "12px 15px",
                      borderRadius: "8px",
                      border: "1px solid #dee2e6",
                      fontSize: "16px",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px"
                    }}
                  >
                    <span style={{ fontSize: "20px" }}>🎯</span>
                    <strong>{jugador.nombre}</strong>
                  </li>
                ))}
              </ul>
            )}

            {/* Estadísticas del juego */}
            <div style={{ 
              marginTop: "20px",
              padding: "15px",
              backgroundColor: "#f8f9fa",
              borderRadius: "8px"
            }}>
              <h4 style={{ margin: "0 0 10px 0", color: "#495057" }}>📊 Estadísticas:</h4>
              <p style={{ margin: "5px 0" }}>🔢 Números restantes: {75 - numeros.length}</p>
              <p style={{ margin: "5px 0" }}>⏱️ Estado: {juegoIniciado ? (autoMode ? "🟢 Automático" : "🟡 Manual") : "⏸️ En espera"}</p>
              {numeros.length > 0 && (
                <p style={{ margin: "5px 0" }}>📈 Progreso: {Math.round((numeros.length / 75) * 100)}%</p>
              )}
            </div>
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes pulse {
          0% { transform: scale(1); }
          50% { transform: scale(1.05); }
          100% { transform: scale(1); }
        }
      `}</style>
    </div>
  );
}