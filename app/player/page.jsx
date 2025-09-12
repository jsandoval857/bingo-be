"use client";
import { useState, useEffect } from "react";
import useSocket from "@/lib/useSocket";
import BingoCard from "@/app/components/BingoCard";

function generarCarton() {
  let carton = [];
  for (let col = 0; col < 5; col++) {
    let min = col * 15 + 1;
    let max = min + 14;
    let nums = [];
    while (nums.length < 5) {
      let n = Math.floor(Math.random() * (max - min + 1)) + min;
      if (!nums.includes(n)) nums.push(n);
    }
    carton.push(nums);
  }
  carton[2][2] = "★"; // Centro libre
  return carton;
}

export default function PlayerPage() {
  const { socket, connected } = useSocket();
  const [selectedUser, setSelectedUser] = useState("");
  const [usuariosDisponibles, setUsuariosDisponibles] = useState([]);
  const [jugadorData, setJugadorData] = useState(null);
  const [carton, setCarton] = useState(null);
  const [numeros, setNumeros] = useState([]);
  const [numerosMarcados, setNumerosMarcados] = useState([]);
  const [jugadores, setJugadores] = useState([]);
  const [ultimoNumero, setUltimoNumero] = useState(null);
  const [bingoGanador, setBingoGanador] = useState(null);
  const [bingoEnVerificacion, setBingoEnVerificacion] = useState(null);
  const [modoCartonLleno, setModoCartonLleno] = useState(false);
  const [juegoActivo, setJuegoActivo] = useState(true);
  const [error, setError] = useState("");
  const [bingoInvalido, setBingoInvalido] = useState(false);

  useEffect(() => {
    if (!socket || !connected) return;

    // Intentar reconectar si hay datos guardados en localStorage
    const savedDataJSON = localStorage.getItem("bingoPlayerData");
    if (savedDataJSON) {
      try {
        const { username, carton: savedCarton } = JSON.parse(savedDataJSON);
        if (username && savedCarton) {
          // Establecer el estado desde localStorage para una UI más rápida
          setCarton(savedCarton);
          // Re-registrar al jugador en el servidor para que se una a la partida activa
          socket.emit("registrarJugador", {
            username: username,
            carton: savedCarton,
          });
        }
      } catch (e) {
        console.error("Error al parsear datos de localStorage:", e);
        localStorage.removeItem("bingoPlayerData");
      }
    }

    // Escuchar usuarios disponibles
    socket.on("usuariosDisponibles", (usuarios) => {
      setUsuariosDisponibles(usuarios);
    });

    // Escuchar confirmación de registro
    socket.on("registroExitoso", (data) => {
      setJugadorData(data.jugador);
      setError("");
    });

    // Escuchar errores de registro
    socket.on("errorRegistro", (data) => {
      setError(data.mensaje);
    });

    // Escuchar números anunciados
    socket.on("numeroAnunciado", (n) => {
      setNumeros((prev) => {
        if (!prev.includes(n)) {
          return [...prev, n];
        }
        return prev;
      });
      setUltimoNumero(n);
    });

    // Escuchar histórico de números al conectarse
    socket.on("numerosAnunciados", (nums) => {
      setNumeros(nums);
      if (nums.length > 0) {
        setUltimoNumero(nums[nums.length - 1]);
      }
    });

    // Escuchar jugadores activos
    socket.on("jugadoresActivos", (lista) => {
      setJugadores(lista);
    });

    // Escuchar BINGO en verificación
    socket.on("bingoEnVerificacion", (data) => {
      setBingoEnVerificacion(data);
      setJuegoActivo(false);
    });

    // Escuchar cuando alguien canta bingo
    socket.on("bingoCantado", (data) => {
      setBingoGanador(data);
      setJuegoActivo(false);
    });

    // Escuchar modo cartón lleno
    socket.on("modoCartonLleno", (data) => {
      setModoCartonLleno(true);
      setBingoEnVerificacion(null);
      setJuegoActivo(false);
    });

    // Escuchar cartón lleno completado
    socket.on("cartonLleno", (data) => {
      if (data.username === jugadorData?.username) {
        alert("🎉 ¡Felicidades! ¡Completaste todo tu cartón!");
      } else {
        alert(`🎯 ${data.ganador} completó todo su cartón!`);
      }
    });

    // Escuchar BINGO rechazado
    socket.on("bingoRechazado", (data) => {
      setBingoEnVerificacion(null);
      setJuegoActivo(true);
      setModoCartonLleno(false);
    });

    // Escuchar BINGO inválido
    socket.on("bingoInvalido", (data) => {
      // Ya no usamos alert, el estado controlará un componente visual
      setBingoInvalido(true);
      setTimeout(() => setBingoInvalido(false), 5000);
    });

    // Escuchar estado del juego
    socket.on("estadoJuego", (estado) => {
      setJuegoActivo(estado.activo);
      setModoCartonLleno(estado.modoCartonLleno || false);
      setBingoEnVerificacion(estado.bingoEnVerificacion || null);
      // Las siguientes líneas se pueden eliminar si el estado no se usa en el cliente
      // setModoCartonLleno(estado.modoCartonLleno || false);
      // setBingoEnVerificacion(estado.bingoEnVerificacion || null);
    });

    // Escuchar reinicio de juego
    socket.on("juegoReiniciado", (data) => {
      // Limpiar el estado del juego para el jugador
      setNumeros([]);
      setNumerosMarcados([]);
      setUltimoNumero(null);
      setBingoGanador(null);
      setBingoEnVerificacion(null);
      setModoCartonLleno(false);
      // setCarton(null);
      // setJugadorData(null);
      setJuegoActivo(true);
      setBingoInvalido(false);
      // Opcional: mostrar notificación de reinicio
      // alert("🔄 " + data.mensaje);
    });

    // Pedir usuarios disponibles al conectar
    // Solicitar el estado completo del juego (incluye números, jugadores, etc.)
    socket.emit("solicitarEstado");

    // Cleanup
    return () => {
      socket.off("usuariosDisponibles");
      socket.off("registroExitoso");
      socket.off("errorRegistro");
      socket.off("numeroAnunciado");
      socket.off("numerosAnunciados");
      socket.off("jugadoresActivos");
      socket.off("bingoEnVerificacion");
      socket.off("bingoCantado");
      socket.off("modoCartonLleno");
      socket.off("cartonLleno");
      socket.off("bingoRechazado");
      socket.off("bingoInvalido");
      socket.off("estadoJuego");
      socket.off("juegoReiniciado");
    };
  }, [socket, connected]);

  function iniciarJuego() {
    if (!selectedUser) {
      setError("Por favor selecciona un usuario");
      return;
    }

    if (!socket || !connected) {
      setError("No hay conexión con el servidor");
      return;
    }

    const c = generarCarton();
    setCarton(c);
    setNumerosMarcados([]); // Resetear números marcados

    // Guardar datos del jugador y cartón en localStorage
    localStorage.setItem(
      "bingoPlayerData",
      JSON.stringify({ username: selectedUser, carton: c })
    );

    // Registrar jugador con el servidor
    socket.emit("registrarJugador", {
      username: selectedUser,
      carton: c
    });
  }

  function marcarNumero(numero) {
    if (!juegoActivo || numero === "★") return;

    // Solo permitir marcar números que han sido anunciados
    if (!numeros.includes(numero)) {
      return;
    }

    const yaEstaMarcado = numerosMarcados.includes(numero);
    
    if (yaEstaMarcado) {
      // Desmarcar número
      setNumerosMarcados(prev => prev.filter(n => n !== numero));
      if (socket) {
        socket.emit("desmarcarNumero", numero);
      }
    } else {
      // Marcar número
      setNumerosMarcados(prev => [...prev, numero]);
      if (socket) {
        socket.emit("marcarNumero", numero);
      }
    }
  }

  function cantarBingo() {
    if (!socket || !connected || !juegoActivo) {
      alert("No se puede cantar BINGO en este momento");
      return;
    }

    const confirmacion = window.confirm("¿Estás seguro de que tienes BINGO?");
    if (confirmacion) {
      socket.emit("bingo");
    }
  }

  function generarNuevoCarton() {
    if (!jugadorData || !socket || !connected) return;

    const confirmacion = window.confirm(
      "¿Estás seguro de que quieres un nuevo cartón? Perderás todos los números que ya marcaste."
    );

    if (confirmacion) {
      const nuevoCarton = generarCarton();
      setCarton(nuevoCarton);
      setNumerosMarcados([]); // Esencial resetear los números marcados

      // Actualizar localStorage con el nuevo cartón
      localStorage.setItem(
        "bingoPlayerData",
        JSON.stringify({ username: jugadorData.username, carton: nuevoCarton })
      );

      // Notificar al servidor del cambio de cartón
      socket.emit("registrarJugador", { username: jugadorData.username, carton: nuevoCarton });
    }
  }

  function desconectar() {
    // Limpiar localStorage para evitar la reconexión automática
    localStorage.removeItem("bingoPlayerData");

    // Resetear todo el estado del componente para volver a la pantalla de selección
    setJugadorData(null);
    setCarton(null);
    setSelectedUser("");
    setNumeros([]);
    setNumerosMarcados([]);
    setUltimoNumero(null);
    setBingoGanador(null);
    setBingoEnVerificacion(null);
    setError("");
    setBingoInvalido(false);
  }

  function getLetraBingo(numero) {
    if (numero >= 1 && numero <= 15) return 'B';
    if (numero >= 16 && numero <= 30) return 'I';
    if (numero >= 31 && numero <= 45) return 'N';
    if (numero >= 46 && numero <= 60) return 'G';
    if (numero >= 61 && numero <= 75) return 'O';
    return '';
  }

  function estaEnCarton(numero) {
    if (!carton || numero === "★") return false;
    
    for (let col = 0; col < 5; col++) {
      for (let fila = 0; fila < 5; fila++) {
        if (carton[col][fila] === numero) {
          return true;
        }
      }
    }
    return false;
  }

  // Estados de carga y conexión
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
          <h2 style={{ color: "#2c5aa0", marginBottom: "20px" }}>🔄 Conectando al juego...</h2>
          <p style={{ color: "#6c757d" }}>Espera mientras nos conectamos al servidor</p>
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
      maxWidth: 1000, 
      margin: "0 auto",
      position: "relative"
    }}>
      {/* Overlay de BINGO ganador */}
      {bingoGanador && (
        <div style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: "rgba(0, 0, 0, 0.8)",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          zIndex: 1000
        }}>
          <div style={{
            backgroundColor: "white",
            padding: "40px",
            borderRadius: "20px",
            textAlign: "center",
            maxWidth: "500px",
            boxShadow: "0 10px 30px rgba(0,0,0,0.3)"
          }}>
            <h1 style={{ 
              color: "#4CAF50", 
              fontSize: "48px", 
              margin: "0 0 20px 0",
              animation: "pulse 2s infinite"
            }}>
              🏆 ¡BINGO! 🏆
            </h1>
            <h2 style={{ color: "#333", marginBottom: "20px" }}>
              {bingoGanador.ganador}
            </h2>
            <p style={{ color: "#666", fontSize: "18px", marginBottom: "30px" }}>
              {bingoGanador.ganador === jugadorData?.nombre ? 
                "¡Felicidades, has ganado!" : 
                "ha cantado BINGO y ganado la partida"}
            </p>
            <div style={{
              padding: "20px",
              backgroundColor: "#f8f9fa",
              borderRadius: "10px",
              marginBottom: "20px"
            }}>
              <p style={{ margin: 0, color: "#666" }}>
                El juego está pausado. Espera a que el anunciador inicie una nueva partida.
              </p>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        @keyframes pulse {
          0% { transform: scale(1); }
          50% { transform: scale(1.05); }
          100% { transform: scale(1); }
        }
      `}</style>

      {/* Overlay de BINGO en verificación */}
      {bingoEnVerificacion && !bingoGanador && (
        <div style={{
          position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: "rgba(0, 0, 0, 0.7)",
          display: "flex", justifyContent: "center", alignItems: "center", zIndex: 999
        }}>
          <div style={{
            backgroundColor: "white", padding: "30px", borderRadius: "15px", textAlign: "center",
            boxShadow: "0 5px 20px rgba(0,0,0,0.2)"
          }}>
            <h2 style={{ color: "#ffc107", margin: "0 0 15px 0" }}>
              🔍 Verificando BINGO...
            </h2>
            <p style={{ color: "#333", margin: 0 }}>
              <b>{bingoEnVerificacion.username}</b> ha cantado BINGO.
              <br />
              El juego está pausado mientras se verifica.
            </p>
          </div>
        </div>
      )}

      {/* Banner de Modo Cartón Lleno */}
      {modoCartonLleno && !bingoGanador && (
        <div style={{
          backgroundColor: "#17a2b8", color: "white", padding: "15px", textAlign: "center",
          borderRadius: "8px", marginBottom: "20px", fontWeight: "bold", fontSize: "18px"
        }}>
          🔥 ¡MODO CARTÓN LLENO ACTIVADO! 🔥
          <p style={{ fontSize: "14px", margin: "5px 0 0 0", fontWeight: "normal" }}>
            El objetivo ahora es marcar todos los números de tu cartón.
          </p>
        </div>
      )}

      {/* Notificación de BINGO inválido */}
      {bingoInvalido && (
        <div style={{
          position: "fixed",
          bottom: "20px",
          left: "50%",
          transform: "translateX(-50%)",
          backgroundColor: "#dc3545",
          color: "white",
          padding: "15px 25px",
          borderRadius: "10px",
          zIndex: 1001,
          boxShadow: "0 4px 10px rgba(0,0,0,0.25)",
          animation: "fadeInOut 5s forwards"
        }}>
          ❌ ¡BINGO Inválido! Sigue jugando.
        </div>
      )}

      <style jsx>{`
        @keyframes fadeInOut {
          0% { opacity: 0; transform: translate(-50%, 20px); }
          10% { opacity: 1; transform: translate(-50%, 0); }
          90% { opacity: 1; transform: translate(-50%, 0); }
          100% { opacity: 0; transform: translate(-50%, 20px); }
        }
        @keyframes pulse {
          0% { transform: scale(1); }
          50% { transform: scale(1.05); }
          100% { transform: scale(1); }
        }
      `}</style>
      {/* Header */}
      <div style={{ 
        textAlign: "center", 
        marginBottom: 20,
        backgroundColor: "#2c5aa0",
        color: "white",
        padding: "30px 20px 10px",
        borderRadius: "10px",
        boxShadow: "0 4px 8px rgba(0,0,0,0.1)",
        position: "relative"
      }}>
        <h1 style={{ margin: 0, fontSize: "2.0em" }}>🎯BINGO PLAYER🎯</h1>
        <p style={{ margin: "0 0 0 0", fontSize: "1.2em" }}>
          {jugadorData ? `¡Hola ${jugadorData.nombre}!` : "Selecciona tu usuario"}
        </p>
        
        {/* Botón para ir al host */}
        <div style={{ 
          position: "absolute", 
          top: "10px", 
          left: "20px" 
        }}>
          <a 
            href="/"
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
            🎤 Soy Host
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

        {jugadorData && (
          <div style={{
            position: "absolute",
            bottom: "10px",
            right: "20px"
          }}>
            <button
              onClick={desconectar}
              style={{
                backgroundColor: "#dc3545",
                color: "white",
                padding: "6px 12px",
                borderRadius: "15px",
                border: "none",
                cursor: "pointer",
                fontSize: "12px"
              }}>🚪 Salir</button>
          </div>
        )}
      </div>

      {!carton || !jugadorData ? (
        <div style={{ textAlign: "center", marginTop: 50,
              backgroundColor: "white",
              padding: "20px",
              borderRadius: "10px",
              boxShadow: "0 2px 10px rgba(0,0,0,0.1)" }}>
          <h2>Selecciona tu usuario</h2>
          
          {error && (
            <div style={{
              backgroundColor: "#ffebee",
              color: "#c62828",
              padding: "15px",
              borderRadius: "8px",
              marginBottom: "20px",
              border: "1px solid #ffcdd2"
            }}>
              ⚠️ {error}
            </div>
          )}
          
          <div style={{ marginBottom: 20 }}>
            <select
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.target.value)}
              style={{
                padding: "12px 20px",
                fontSize: "16px",
                borderRadius: "8px",
                border: "2px solid #ddd",
                margin: "10px",
                marginRight: "15px",
                minWidth: "250px",
                backgroundColor: "white"
              }}
            >
              <option value="">-- Selecciona un usuario --</option>
              {usuariosDisponibles.map((usuario) => (
                <option key={usuario.username} value={usuario.username}>
                  {usuario.nombre} ({usuario.username})
                </option>
              ))}
            </select>
            
            <button 
              onClick={iniciarJuego}
              disabled={!selectedUser}
              style={{
                padding: "12px 25px",
                fontSize: "16px",
                backgroundColor: selectedUser ? "#4CAF50" : "#ccc",
                color: "white",
                border: "none",
                borderRadius: "8px",
                cursor: selectedUser ? "pointer" : "not-allowed",
                fontWeight: "bold"
              }}
            >
              🎮 Generar Cartón
            </button>
          </div>
          
          {jugadores.length > 0 && (
            <div style={{ marginTop: 30 }}>
              <h3>👥 Jugadores conectados: {jugadores.length}</h3>
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                gap: "10px",
                maxWidth: "600px",
                margin: "0 auto"
              }}>
                {jugadores.map((jugador, index) => (
                  <div key={index} style={{
                    backgroundColor: "#f8f9fa",
                    padding: "10px",
                    borderRadius: "8px",
                    border: "1px solid #dee2e6"
                  }}>
                    🎯 {jugador.nombre}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div>
          {/* Panel superior con último número y números cantados */}
          <div style={{ 
            display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, 
              backgroundColor: "white",
              padding: "20px",
              borderRadius: "10px",
              boxShadow: "0 2px 10px rgba(0,0,0,0.1)" }}>

            <div style={{ textAlign: "center" }}>
              {ultimoNumero && (
                <div style={{ 
                  display: "inline-block",
                  backgroundColor: "#ff6b6b",
                  color: "white",
                  width: "60px",
                  height: "60px",
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "24px",
                  fontWeight: "bold",
                  margin: "10px",
                  boxShadow: "0 8px 16px rgba(0,0,0,0.2)"
                }}>
                  <div>
                    <div style={{ fontSize: "22px", marginBottom: "-10px" }}>{getLetraBingo(ultimoNumero)}</div>
                    <div>{ultimoNumero}</div>
                  </div>
                </div>
              )}
              <p style={{ margin: "5px 0 0 0", fontSize: "14px" }}>
                Último número
              </p>
            </div>

              {numeros.length > 0 && (
                <div>
                  <h4>🔢 Números cantados ({numeros.length}/75):</h4>
                  <div style={{
                    maxHeight: "120px", 
                    overflowY: "auto",
                    border: "1px solid #ccc",
                    padding: "10px",
                    borderRadius: "5px",
                    backgroundColor: "#f9f9f9"
                  }}>
                    <div style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(7, 1fr)",
                      gap: "5px"
                    }}>
                      {[...numeros].reverse().map((num, index) => {
                        const estaMarcado = numerosMarcados.includes(num);
                        const enCarton = estaEnCarton(num);
                        
                        return (
                          <div key={index} style={{ 
                            padding: "8px 4px",
                            backgroundColor: estaMarcado ? "#90EE90" : 
                                           (enCarton ? "#ffeb3b" : "#e3f2fd"),
                            borderRadius: "4px",
                            textAlign: "center",
                            fontSize: "12px",
                            fontWeight: "bold",
                            color: estaMarcado ? "#006400" : "#333",
                            border: num === ultimoNumero ? "2px solid #ff6b6b" : "1px solid #ddd"
                          }}>
                            {getLetraBingo(num)}-{num}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  
                  <div style={{ 
                    marginTop: 10, 
                    fontSize: "12px", 
                    color: "#666" 
                  }}>
                    <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "3px" }}>
                        <div style={{width: "12px", height: "12px", backgroundColor: "#90EE90", border: "1px solid #333"}}></div>
                        <span>Marcado</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "3px" }}>
                        <div style={{width: "12px", height: "12px", backgroundColor: "#ffeb3b", border: "1px solid #333"}}></div>
                        <span>En mi cartón</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "3px" }}>
                        <div style={{width: "12px", height: "12px", backgroundColor: "#e3f2fd", border: "1px solid #333"}}></div>
                        <span>No tengo</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
          </div>
          
          {/* Cartón de bingo */}
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", 
              backgroundColor: "white",
              padding: "20px",
              borderRadius: "10px",
              boxShadow: "0 2px 10px rgba(0,0,0,0.1)" }}>
            <div>
              <h3>📋 Tu cartón</h3>
              <p style={{ fontSize: "12px", color: "#666", marginBottom: "10px" }}>
                💡 Haz clic en los números anunciados para marcarlos
              </p>
              
              <BingoCard
                carton={carton}
                numeros={numeros}
                numerosMarcados={numerosMarcados}
                juegoActivo={juegoActivo}
                onMarcarNumero={marcarNumero}
              />
              
              <div style={{ textAlign: "center", marginTop: 20, display: "flex", justifyContent: "center", alignItems: "center", gap: "15px", flexWrap: "wrap" }}>
                <button 
                  onClick={cantarBingo}
                  disabled={!juegoActivo}
                  style={{
                    padding: "15px 30px",
                    fontSize: "24px",
                    backgroundColor: juegoActivo ? "#FF4500" : "#ccc",
                    color: "white",
                    border: "none",
                    borderRadius: "10px",
                    cursor: juegoActivo ? "pointer" : "not-allowed",
                    fontWeight: "bold",
                    boxShadow: juegoActivo ? "0 4px 8px rgba(0,0,0,0.3)" : "none",
                    opacity: juegoActivo ? 1 : 0.5
                  }}
                  onMouseOver={(e) => juegoActivo && (e.target.style.backgroundColor = "#FF6347")}
                  onMouseOut={(e) => juegoActivo && (e.target.style.backgroundColor = "#FF4500")}
                >
                  🎉 ¡BINGO! 🎉
                </button>

                <button
                  onClick={generarNuevoCarton}
                  style={{
                    padding: "10px 20px",
                    fontSize: "16px",
                    backgroundColor: "#007bff",
                    color: "white",
                    border: "none",
                    borderRadius: "8px",
                    cursor: "pointer",
                    fontWeight: "bold",
                    boxShadow: "0 2px 5px rgba(0,0,0,0.2)"
                  }}
                  title="Genera un nuevo cartón. Se reiniciarán tus números marcados."
                >
                  🔄 Nuevo Cartón
                </button>
              </div>
              
              <div style={{ marginTop: 15, textAlign: "center" }}>
                <div style={{ display: "flex", gap: "15px", justifyContent: "center", fontSize: "14px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                    <div style={{width: "20px", height: "20px", backgroundColor: "#90EE90", border: "1px solid #333"}}></div>
                    <span>Marcado</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                    <div style={{width: "20px", height: "20px", backgroundColor: "#ffeb3b", border: "1px solid #333"}}></div>
                    <span>Cantado</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                    <div style={{width: "20px", height: "20px", backgroundColor: "white", border: "1px solid #333"}}></div>
                    <span>Sin cantar</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Panel inferior */}
          <div style={{ minWidth: "250px", 
              backgroundColor: "white", marginTop: "20px",
              padding: "20px",
              borderRadius: "10px",
              boxShadow: "0 2px 10px rgba(0,0,0,0.1)" }}>
            <div style={{ marginBottom: 20 }}>
              <h3>📊 Estadísticas</h3>
              <p>📍 Números cantados: {numeros.length}</p>
              <p>✅ Números marcados: {numerosMarcados.length}</p>
              <p>👥 Jugadores: {jugadores.length}</p>
              <p>🎮 Estado: {juegoActivo ? "🟢 Activo" : "🔴 Pausado"}</p>
            </div>


            {/* Lista de otros jugadores */}
            {jugadores.length > 0 && (
              <div style={{ marginTop: 20 }}>
                <h4>👥 Otros jugadores:</h4>
                <div style={{
                  maxHeight: "150px",
                  overflowY: "auto"
                }}>
                  {jugadores
                    .filter(j => j.username !== jugadorData?.username)
                    .map((jugador, index) => (
                      <div key={index} style={{
                        backgroundColor: "#f8f9fa",
                        margin: "5px 0",
                        padding: "8px 12px",
                        borderRadius: "6px",
                        border: "1px solid #dee2e6",
                        fontSize: "14px"
                      }}>
                        🎯 {jugador.nombre} [@{jugador.username}]
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}