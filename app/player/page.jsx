"use client";
import { useState, useEffect } from "react";
import useSocket from "@/lib/useSocket";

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
  const [nombre, setNombre] = useState("");
  const [carton, setCarton] = useState(null);
  const [numeros, setNumeros] = useState([]);
  const [jugadores, setJugadores] = useState([]);
  const [ultimoNumero, setUltimoNumero] = useState(null);

  useEffect(() => {
    if (!socket || !connected) return;

    // Escuchar números anunciados
    socket.on("numeroAnunciado", (n) => {
      setNumeros((prev) => [...prev, n]);
      setUltimoNumero(n);
    });

    // Escuchar jugadores activos
    socket.on("jugadoresActivos", (lista) => {
      setJugadores(lista);
    });

    // Escuchar cuando alguien canta bingo
    socket.on("bingoCantado", (nombreGanador) => {
      alert(`¡${nombreGanador} ha cantado BINGO! 🎉`);
    });

    // Cleanup
    return () => {
      socket.off("numeroAnunciado");
      socket.off("jugadoresActivos");
      socket.off("bingoCantado");
    };
  }, [socket, connected]);

  function iniciar() {
    if (!nombre.trim()) {
      alert("Por favor ingresa tu nombre");
      return;
    }

    if (!socket || !connected) {
      alert("No hay conexión con el servidor");
      return;
    }

    const c = generarCarton();
    setCarton(c);
    socket.emit("registrarJugador", nombre.trim(), c);
  }

  function cantarBingo() {
    if (!socket || !connected) {
      alert("No hay conexión con el servidor");
      return;
    }

    const confirmacion = window.confirm("¿Estás seguro de que tienes BINGO?");
    if (confirmacion) {
      socket.emit("bingo");
    }
  }

  function verificarBingo() {
    if (!carton) return false;
    
    // Verificar líneas horizontales, verticales y diagonales
    // Aquí podrías agregar lógica de verificación automática
    // Por simplicidad, dejamos que el usuario decida
    return false;
  }

  // Estados de carga y conexión
  if (!connected) {
    return (
      <div style={{ padding: 20, textAlign: "center" }}>
        <h2>🔄 Conectando al juego...</h2>
        <p>Espera mientras nos conectamos al servidor</p>
      </div>
    );
  }

  return (
    <div style={{ padding: 20, maxWidth: 800, margin: "0 auto" }}>
      <h1 style={{ textAlign: "center", color: "#2c5aa0" }}>🎱 BINGO 🎱</h1>
      
      {!carton ? (
        <div style={{ textAlign: "center", marginTop: 50 }}>
          <h2>Únete al juego</h2>
          <div style={{ marginBottom: 20 }}>
            <input
              type="text"
              placeholder="Ingresa tu nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              onKeyPress={(e) => e.key === "Enter" && iniciar()}
              style={{
                padding: "10px 15px",
                fontSize: "16px",
                borderRadius: "5px",
                border: "2px solid #ccc",
                marginRight: "10px",
                width: "200px"
              }}
              maxLength={20}
            />
            <button 
              onClick={iniciar}
              disabled={!nombre.trim()}
              style={{
                padding: "10px 20px",
                fontSize: "16px",
                backgroundColor: nombre.trim() ? "#4CAF50" : "#ccc",
                color: "white",
                border: "none",
                borderRadius: "5px",
                cursor: nombre.trim() ? "pointer" : "not-allowed"
              }}
            >
              🎮 Unirse al juego
            </button>
          </div>
          
          {jugadores.length > 0 && (
            <div style={{ marginTop: 30 }}>
              <h3>👥 Jugadores conectados: {jugadores.length}</h3>
              <ul style={{ listStyle: "none", padding: 0 }}>
                {jugadores.map((jugador, index) => (
                  <li key={index} style={{ margin: "5px 0" }}>
                    🎯 {jugador.nombre}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
            <h2>🎯 Jugador: {nombre}</h2>
            <div style={{ textAlign: "center" }}>
              {ultimoNumero && (
                <div style={{ 
                  backgroundColor: "#ff6b6b", 
                  color: "white", 
                  padding: "10px 20px", 
                  borderRadius: "50%",
                  fontSize: "24px",
                  fontWeight: "bold",
                  minWidth: "60px",
                  display: "inline-block"
                }}>
                  {ultimoNumero}
                </div>
              )}
              <p style={{ margin: "5px 0 0 0", fontSize: "14px" }}>
                Último número
              </p>
            </div>
          </div>

          <div style={{ display: "flex", gap: "20px", alignItems: "flex-start" }}>
            {/* Cartón de bingo */}
            <div>
              <h3>📋 Tu cartón</h3>
              <table style={{ border: "2px solid #333", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    {["B", "I", "N", "G", "O"].map((letra, i) => (
                      <th 
                        key={letra}
                        style={{
                          backgroundColor: "#2c5aa0",
                          color: "white",
                          padding: "10px",
                          fontSize: "18px",
                          fontWeight: "bold",
                          width: "60px",
                          height: "50px",
                          textAlign: "center"
                        }}
                      >
                        {letra}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: 5 }, (_, fila) => (
                    <tr key={fila}>
                      {Array.from({ length: 5 }, (_, col) => {
                        let val = carton[col][fila];
                        let marcado = val === "★" || numeros.includes(val);
                        return (
                          <td
                            key={col}
                            style={{
                              background: marcado ? "#90EE90" : "white",
                              width: "60px",
                              height: "60px",
                              textAlign: "center",
                              fontSize: "18px",
                              fontWeight: "bold",
                              border: "1px solid #333",
                              color: marcado ? "#006400" : "#333"
                            }}
                          >
                            {val}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              
              <div style={{ textAlign: "center", marginTop: 20 }}>
                <button 
                  onClick={cantarBingo}
                  style={{
                    padding: "15px 30px",
                    fontSize: "24px",
                    backgroundColor: "#FF4500",
                    color: "white",
                    border: "none",
                    borderRadius: "10px",
                    cursor: "pointer",
                    fontWeight: "bold",
                    boxShadow: "0 4px 8px rgba(0,0,0,0.3)"
                  }}
                  onMouseOver={(e) => e.target.style.backgroundColor = "#FF6347"}
                  onMouseOut={(e) => e.target.style.backgroundColor = "#FF4500"}
                >
                  🎉 ¡BINGO! 🎉
                </button>
              </div>
            </div>

            {/* Panel lateral */}
            <div style={{ minWidth: "200px" }}>
              <div style={{ marginBottom: 20 }}>
                <h3>📊 Estadísticas</h3>
                <p>📍 Números cantados: {numeros.length}</p>
                <p>👥 Jugadores: {jugadores.length}</p>
              </div>

              {numeros.length > 0 && (
                <div>
                  <h4>🔢 Últimos números:</h4>
                  <div style={{ 
                    maxHeight: "200px", 
                    overflowY: "auto",
                    border: "1px solid #ccc",
                    padding: "10px",
                    borderRadius: "5px",
                    backgroundColor: "#f9f9f9"
                  }}>
                    {numeros.slice(-10).reverse().map((num, index) => (
                      <div key={index} style={{ 
                        padding: "5px",
                        backgroundColor: index === 0 ? "#ffffcc" : "transparent",
                        borderRadius: "3px",
                        fontWeight: index === 0 ? "bold" : "normal"
                      }}>
                        {num}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}