"use client";
import { useEffect, useState, useRef } from "react";
import useSocket from "@/lib/useSocket";

export default function HomePage() {
  const { socket, connected } = useSocket();
  const [jugadores, setJugadores] = useState([]);
  const [numeros, setNumeros] = useState([]);
  const [bingo, setBingo] = useState(null);
  const [ultimoNumero, setUltimoNumero] = useState(null);
  const [juegoIniciado, setJuegoIniciado] = useState(false);
  const [juegoActivo, setJuegoActivo] = useState(true);
  const [autoMode, setAutoMode] = useState(false);
  const [intervalo, setIntervalo] = useState(5);
  const [tiempoRestante, setTiempoRestante] = useState(0);
  const autoIntervalRef = useRef(null);
  const countdownRef = useRef(null);
  const setupDone = useRef(false);

  useEffect(() => {
    console.log("🎯 Estado del host:");
    console.log("- Socket:", socket);
    console.log("- Connected:", connected);
    console.log("- Jugadores:", jugadores);
    
    if (!socket || !connected || setupDone.current) {
      if (!socket || !connected) {
        console.log("⏳ Esperando conexión...");
      }
      return;
    }

    console.log("✅ Configurando eventos del host...");
    setupDone.current = true;

    socket.on("jugadoresActivos", (lista) => {
      console.log("📝 Jugadores recibidos:", lista);
      setJugadores(lista);
    });

    socket.on("numeroAnunciado", (n) => {
      console.log("🎲 Número anunciado:", n);
      setNumeros((prev) => {
        if (!prev.includes(n)) {
          return [...prev, n];
        }
        return prev;
      });
      setUltimoNumero(n);
    });

    socket.on("numerosAnunciados", (nums) => {
      console.log("📋 Números históricos recibidos:", nums);
      setNumeros(nums);
      if (nums.length > 0) {
        setUltimoNumero(nums[nums.length - 1]);
      }
    });

    socket.on("bingoCantado", (data) => {
      console.log("🏆 BINGO cantado por:", data);
      setBingo(data);
      setJuegoActivo(false);
      setAutoMode(false);
      clearInterval(autoIntervalRef.current);
      clearInterval(countdownRef.current);
    });

    socket.on("estadoJuego", (estado) => {
      console.log("🎮 Estado del juego:", estado);
      setJuegoActivo(estado.activo);
    });

    return () => {
      console.log("🧹 Limpiando eventos del host");
      socket.off("jugadoresActivos");
      socket.off("numeroAnunciado");
      socket.off("numerosAnunciados");
      socket.off("bingoCantado");
      socket.off("estadoJuego");
      setupDone.current = false;
    };
  }, [socket, connected]);

  useEffect(() => {
    if (autoMode && juegoIniciado && juegoActivo) {
      autoIntervalRef.current = setInterval(() => {
        generarNumero();
      }, intervalo * 1000);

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
  }, [autoMode, juegoIniciado, juegoActivo, intervalo]);

  function generarNumero() {
    if (!socket || !connected) {
      console.error("❌ No hay conexión para generar número");
      alert("No hay conexión con el servidor");
      return;
    }

    if (!juegoActivo) {
      console.log("⏸️ Juego no activo, no se puede generar número");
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
    console.log("🎲 Enviando número:", elegido);
    socket.emit("nuevoNumero", elegido);
  }

  function iniciarJuego() {
    console.log("🚀 Iniciando juego...");
    setJuegoIniciado(true);
    setBingo(null);
    setJuegoActivo(true);
    
    if (socket && connected) {
      socket.emit("juegoReiniciado");
    }
  }

  function reiniciarJuego() {
    console.log("🔄 Reiniciando juego...");
    setJuegoIniciado(false);
    setAutoMode(false);
    setBingo(null);
    setNumeros([]);
    setUltimoNumero(null);
    setJuegoActivo(true);
    clearInterval(autoIntervalRef.current);
    clearInterval(countdownRef.current);
    
    if (socket && connected) {
      socket.emit("juegoReiniciado");
    }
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
      <div style={{ 
        padding: 20, 
        textAlign: "center",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#f8f9fa"
      }}>
        <div style={{
          backgroundColor: "white",
          padding: "40px",
          borderRadius: "15px",
          boxShadow: "0 4px 8px rgba(0,0,0,0.1)"
        }}>
          <h2 style={{ color: "#2c5aa0", marginBottom: "20px" }}>🔄 Conectando al servidor...</h2>
          <p style={{ color: "#6c757d" }}>Espera mientras establecemos la conexión</p>
          <div style={{
            width: "50px",
            height: "50px",
            border: "5px solid #f3f3f3",
            borderTop: "5px solid #2c5aa0",
            borderRadius: "50%",
            animation: "spin 1s linear infinite",
            margin: "20px auto"
          }}></div>
        </div>
        <style jsx>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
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
        boxShadow: "0 4px 8px rgba(0,0,0,0.1)",
        position: "relative"
      }}>
        <h1 style={{ margin: 0, fontSize: "2.5em" }}>🎤 BINGO - ANUNCIADOR 🎤</h1>
        <p style={{ margin: "10px 0 0 0", fontSize: "1.2em" }}>
          Panel de control del juego
        </p>
        
        {/* Botón para ir a jugador */}
        <div style={{ 
          position: "absolute", 
          top: "10px", 
          left: "20px" 
        }}>
          <a 
            href="/player"
            style={{
              backgroundColor: "#28a745",
              color: "white",
              padding: "8px 16px",
              borderRadius: "20px",
              textDecoration: "none",
              fontSize: "14px",
              fontWeight: "bold"
            }}
          >
            🎯 Soy Jugador
          </a>
        </div>
        
        {/* Indicador de conexión */}
        <div style={{
          position: "absolute",
          top: "10px",
          right: "20px",
          padding: "5px 10px",
          backgroundColor: connected ? "#28a745" : "#dc3545",
          borderRadius: "15px",
          fontSize: "12px",
          fontWeight: "bold"
        }}>
          {connected ? "🟢 CONECTADO" : "🔴 DESCONECTADO"}
        </div>
      </div>

      {/* Ganador BINGO */}
      {bingo && (
        <div style={{
          backgroundColor: "#4CAF50",
          color: "white",
          padding: "25px",
          borderRadius: "15px",
          textAlign: "center",
          marginBottom: "20px",
          fontSize: "24px",
          fontWeight: "bold",
          animation: "pulse 2s infinite",
          boxShadow: "0 8px 16px rgba(76, 175, 80, 0.3)"
        }}>
          <div style={{ marginBottom: "15px" }}>
            🏆 ¡{bingo.ganador} ha cantado BINGO! 🏆
          </div>
          <div style={{ fontSize: "16px", marginBottom: "15px", opacity: 0.9 }}>
            Usuario: @{bingo.username}
          </div>
          <div style={{ marginTop: "15px" }}>
            <button 
              onClick={reiniciarJuego}
              style={{
                backgroundColor: "white",
                color: "#4CAF50",
                border: "none",
                padding: "12px 25px",
                borderRadius: "8px",
                cursor: "pointer",
                fontWeight: "bold",
                fontSize: "16px",
                boxShadow: "0 4px 8px rgba(0,0,0,0.2)"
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

          {/* Estado del juego */}
          {!juegoActivo && bingo && (
            <div style={{
              backgroundColor: "#fff3cd",
              border: "1px solid #ffeaa7",
              color: "#856404",
              padding: "15px",
              borderRadius: "8px",
              marginBottom: "20px",
              textAlign: "center"
            }}>
              ⏸️ Juego pausado - Un jugador ha cantado BINGO
            </div>
          )}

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
                  disabled={jugadores.length === 0 || !connected}
                  style={{
                    padding: "15px 30px",
                    fontSize: "20px",
                    backgroundColor: (jugadores.length > 0 && connected) ? "#28a745" : "#ccc",
                    color: "white",
                    border: "none",
                    borderRadius: "8px",
                    cursor: (jugadores.length > 0 && connected) ? "pointer" : "not-allowed",
                    fontWeight: "bold"
                  }}
                >
                  🚀 Iniciar Juego
                </button>
                {(jugadores.length === 0 || !connected) && (
                  <p style={{ color: "#dc3545", marginTop: "10px" }}>
                    ⚠️ {!connected ? "Sin conexión al servidor" : "Esperando jugadores para iniciar"}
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
                    disabled={autoMode || !juegoActivo || !connected}
                    style={{
                      padding: "15px 25px",
                      fontSize: "18px",
                      backgroundColor: (autoMode || !juegoActivo || !connected) ? "#ccc" : "#007bff",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: (autoMode || !juegoActivo || !connected) ? "not-allowed" : "pointer",
                      fontWeight: "bold"
                    }}
                  >
                    🎲 Generar Número
                  </button>

                  <button 
                    onClick={toggleAutoMode}
                    disabled={!juegoActivo || !connected}
                    style={{
                      padding: "15px 25px",
                      fontSize: "18px",
                      backgroundColor: (!juegoActivo || !connected) ? "#ccc" : (autoMode ? "#dc3545" : "#ffc107"),
                      color: autoMode ? "white" : "black",
                      border: "none",
                      borderRadius: "8px",
                      cursor: (!juegoActivo || !connected) ? "not-allowed" : "pointer",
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

                {autoMode && tiempoRestante > 0 && juegoActivo && (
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
                      fontWeight: "bold",
                      border: num === ultimoNumero ? "2px solid #333" : "none"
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
                      fontSize: "16px"
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "5px" }}>
                      <span style={{ fontSize: "20px" }}>🎯</span>
                      <strong>{jugador.nombre}</strong>
                    </div>
                    <div style={{ fontSize: "12px", color: "#666", paddingLeft: "28px" }}>
                      @{jugador.username}
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div style={{ 
              marginTop: "20px",
              padding: "15px",
              backgroundColor: "#f8f9fa",
              borderRadius: "8px"
            }}>
              <h4 style={{ margin: "0 0 10px 0", color: "#495057" }}>📊 Estadísticas:</h4>
              <p style={{ margin: "5px 0" }}>🔢 Números restantes: {75 - numeros.length}</p>
              <p style={{ margin: "5px 0" }}>
                ⏱️ Estado: {juegoIniciado ? 
                  (juegoActivo ? 
                    (autoMode ? "🟢 Automático" : "🟡 Manual") : 
                    "🔴 BINGO cantado") : 
                  "⏸️ En espera"}
              </p>
              <p style={{ margin: "5px 0" }}>🔗 Conexión: {connected ? "🟢 Activa" : "🔴 Perdida"}</p>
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