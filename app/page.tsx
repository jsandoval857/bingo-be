"use client";
import { useEffect, useState, useRef } from "react";
import useSocket from "@/lib/useSocket";
import type { Socket } from "socket.io-client";

interface Jugador {
  username: string;
  nombre: string;
  carton: (number | string)[][];
  tieneBingo?: boolean;
  cartonLleno?: boolean;
}

interface BingoData {
  ganador: string;
  username: string;
  tipoBingo?: string;
  indiceBingo?: number;
}

interface UsuarioDesconectado extends Jugador {
  desconectadoEn: number;
}

interface GameState {
  activo: boolean;
  modoCartonLleno?: boolean;
  bingoEnVerificacion?: BingoData | null;
}

/**
 * Obtiene la letra de BINGO correspondiente a un número.
 * @param {number} numero - El número del bingo (1-75).
 * @returns {string} La letra 'B', 'I', 'N', 'G', 'O' o un string vacío.
 */
function getLetraBingo(numero: number): 'B' | 'I' | 'N' | 'G' | 'O' | ''  {
  if (numero >= 1 && numero <= 15) return 'B';
  if (numero >= 16 && numero <= 30) return 'I';
  if (numero >= 31 && numero <= 45) return 'N';
  if (numero >= 46 && numero <= 60) return 'G';
  if (numero >= 61 && numero <= 75) return 'O';
  return '';
}

/**
 * Utiliza la API de Síntesis de Voz del navegador para anunciar un número.
 * @param {number} numero - El número a anunciar.
 */
function cantarNumeroEnVoz({ numero, voice, rate = 1.5 }: {
  numero: number;
  voice: SpeechSynthesisVoice | undefined;
  rate?: number;
}) {
  if ('speechSynthesis' in window) {
    // Si hay una síntesis en curso, la cancelamos para evitar que se solapen.
    window.speechSynthesis.cancel();

    const texto = `${getLetraBingo(numero)}. ${numero}`;
    const utterance = new SpeechSynthesisUtterance(texto);
    utterance.rate = rate;

    // Asigna la voz y el idioma correspondientes.
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = 'es-MX'; // Idioma por defecto si no se encuentra la voz
    }
    window.speechSynthesis.speak(utterance);
  } else {
    console.warn("La API de síntesis de voz no es compatible con este navegador.");
  }
}

export default function HomePage() {
  // const { socket, connected } = useSocket();
  const { socket, connected } = useSocket() as { socket: Socket | null; connected: boolean };

  const [jugadores, setJugadores] = useState<Jugador[]>([]);
  const [usuariosDesconectados, setUsuariosDesconectados] = useState<UsuarioDesconectado[]>([]);
  const [numeros, setNumeros] = useState<number[]>([]);
  const [bingo, setBingo] = useState<BingoData | null>(null);
  const [bingoEnVerificacion, setBingoEnVerificacion] = useState<BingoData | null>(null);
  const [modoCartonLleno, setModoCartonLleno] = useState(false);
  const [ultimoNumero, setUltimoNumero] = useState<number | null>(null);
  const [juegoIniciado, setJuegoIniciado] = useState(false);
  const [juegoActivo, setJuegoActivo] = useState(true);
  const [autoMode, setAutoMode] = useState(false);
  const [intervalo, setIntervalo] = useState(5);
  const [tiempoRestante, setTiempoRestante] = useState(0);
  const autoIntervalRef = useRef<NodeJS.Timeout | null>(null);
  // --- Estados para la síntesis de voz ---
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('');
  const [speechRate, setSpeechRate] = useState(0.8);

  const countdownRef = useRef<NodeJS.Timeout | null>(null);
  // --- Ref para el sonido de BINGO ---
  const bingoSoundRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!socket || !connected) {
      console.log("⏳ Esperando conexión...");
      return;
    }

    console.log("✅ Configurando eventos del host...");

    const handleJugadoresActivos = (lista: Jugador[]) => setJugadores(lista);
    const handleUsuariosDesconectados = (lista: UsuarioDesconectado[]) => setUsuariosDesconectados(lista);
    const handleNumeroAnunciado = (n: number) => {
      const selectedVoice = voices.find(v => v.voiceURI === selectedVoiceURI);
      cantarNumeroEnVoz({ numero: n, voice: selectedVoice, rate: speechRate });
      setNumeros((prev) => !prev.includes(n) ? [...prev, n] : prev);
      setUltimoNumero(n);
    };
    const handleNumerosAnunciados = (nums: number[]) => {
      // Si recibimos una lista de números, significa que el juego ya ha comenzado.
      setNumeros(nums);
      if (nums.length > 0) {
        setUltimoNumero(nums[nums.length - 1]);
        setJuegoIniciado(true); // Clave para restaurar el estado visual
      }
    };
    const handleBingoEnVerificacion = (data: BingoData) => {
      // Si hay un bingo en verificación, el juego ya está iniciado.
      setJuegoIniciado(true);
      bingoSoundRef.current?.play();
      setBingoEnVerificacion(data);
      setJuegoActivo(false);
      setAutoMode(false);
      if (autoIntervalRef.current) clearInterval(autoIntervalRef.current);
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
    const handleBingoCantado = (data: BingoData) => {
      // Si se cantó un bingo, el juego ya está iniciado.
      setJuegoIniciado(true);
      setBingo(data);
      setBingoEnVerificacion(null);
      setJuegoActivo(false);
      setAutoMode(false);
      setModoCartonLleno(false);
    };
    const handleModoCartonLleno = () => {
      setJuegoIniciado(true);
      setModoCartonLleno(true);
      setBingoEnVerificacion(null);
      setAutoMode(false);
    };
    const handleCartonLleno = (data: { ganador: string }) => alert(`🎉 ${data.ganador} completó todo su cartón!`);
    const handleBingoRechazado = () => {
      setBingoEnVerificacion(null);
      setJuegoActivo(true);
    };
    const handleEstadoJuego = (estado: GameState) => {
      setJuegoActivo(estado.activo);
      setModoCartonLleno(estado.modoCartonLleno || false);
      setBingoEnVerificacion(estado.bingoEnVerificacion || null);
      // Si el juego no está activo (pausado/finalizado) o hay un bingo en verificación, el juego ya había iniciado.
      if (!estado.activo || estado.bingoEnVerificacion) {
        setJuegoIniciado(true);
      }
    };

    socket.on("jugadoresActivos", handleJugadoresActivos);
    socket.on("usuariosDesconectados", handleUsuariosDesconectados);
    socket.on("numeroAnunciado", handleNumeroAnunciado);
    socket.on("numerosAnunciados", handleNumerosAnunciados);
    socket.on("bingoEnVerificacion", handleBingoEnVerificacion);
    socket.on("bingoCantado", handleBingoCantado);
    socket.on("modoCartonLleno", handleModoCartonLleno);
    socket.on("cartonLleno", handleCartonLleno);
    socket.on("bingoRechazado", handleBingoRechazado);
    socket.on("estadoJuego", handleEstadoJuego);

    // Solicitar el estado actual al servidor al conectar/reconectar
    socket.emit("solicitarEstado");

    return () => {
      console.log("🧹 Limpiando eventos del host");
      socket.off("jugadoresActivos", handleJugadoresActivos);
      socket.off("usuariosDesconectados", handleUsuariosDesconectados);
      socket.off("numeroAnunciado", handleNumeroAnunciado);
      socket.off("numerosAnunciados", handleNumerosAnunciados);
      socket.off("bingoEnVerificacion", handleBingoEnVerificacion);
      socket.off("bingoCantado", handleBingoCantado);
      socket.off("modoCartonLleno", handleModoCartonLleno);
      socket.off("cartonLleno", handleCartonLleno);
      socket.off("bingoRechazado", handleBingoRechazado);
      socket.off("estadoJuego", handleEstadoJuego);
    };
  }, [socket, connected, voices, selectedVoiceURI, speechRate]);

  useEffect(() => {
    if (autoMode && juegoIniciado && (juegoActivo || modoCartonLleno) && !bingoEnVerificacion) {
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
        if (autoIntervalRef.current) clearInterval(autoIntervalRef.current);
        if (countdownRef.current) clearInterval(countdownRef.current);
      };
    } else {
      if (autoIntervalRef.current) clearInterval(autoIntervalRef.current);
      if (countdownRef.current) clearInterval(countdownRef.current);
      setTiempoRestante(0);
    }
  }, [autoMode, juegoIniciado, juegoActivo, modoCartonLleno, bingoEnVerificacion, intervalo]);

  // Efecto para cargar las voces de síntesis de voz
  useEffect(() => {
    function loadVoices() {
      const availableVoices = window.speechSynthesis.getVoices();
      setVoices(availableVoices);
      // Si no hay una voz seleccionada, intentamos establecer una por defecto.
      if (availableVoices.length > 0 && !selectedVoiceURI) {
        // Damos prioridad a una voz en español si existe.
        const defaultVoice = availableVoices.find(voice => voice.lang.startsWith('es-')) || availableVoices[0];
        if (defaultVoice) {
          setSelectedVoiceURI(defaultVoice.voiceURI);
        }
      }
    }
    // Las voces se cargan de forma asíncrona
    window.speechSynthesis.onvoiceschanged = loadVoices;
    loadVoices(); // Llamada inicial por si ya están cargadas
  }, []);

  // Efecto para inicializar el audio de BINGO
  useEffect(() => {
    // Asegúrate de tener un archivo de sonido en /public/sounds/bingo-sound.mp3
    if (typeof window !== 'undefined') {
      bingoSoundRef.current = new Audio('/sounds/bingo-sound.mp3');
    }
  }, []);

  function generarNumero() {
    if (!socket || !connected) {
      console.error("❌ No hay conexión para generar número");
      alert("No hay conexión con el servidor");
      return;
    }

    if (!juegoActivo && !modoCartonLleno) {
      console.log("⏸️ Juego no activo, no se puede generar número");
      return;
    }

    if (bingoEnVerificacion) {
      console.log("⏸️ BINGO en verificación, no se puede generar número");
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
    setBingoEnVerificacion(null);
    setJuegoActivo(true);
    setModoCartonLleno(false);
    
    if (socket && connected) {
      socket.emit("juegoReiniciado");
    }
  }

  function reiniciarJuego() {
    console.log("🔄 Reiniciando juego...");
    setJuegoIniciado(false);
    setAutoMode(false);
    setBingo(null);
    setBingoEnVerificacion(null);
    setNumeros([]);
    setUltimoNumero(null);
    setJuegoActivo(true);
    setModoCartonLleno(false);
    if (autoIntervalRef.current) clearInterval(autoIntervalRef.current);
    if (countdownRef.current) clearInterval(countdownRef.current);
    
    if (socket && connected) {
      socket.emit("juegoReiniciado");
    }
  }

  function confirmarBingo() {
    if (socket && connected && bingoEnVerificacion) {
      socket.emit("confirmarBingo");
    }
  }

  function rechazarBingo() {
    if (socket && connected && bingoEnVerificacion) {
      socket.emit("rechazarBingo");
    }
  }

  function continuarCartonLleno() {
    if (socket && connected && bingoEnVerificacion) {
      socket.emit("continuarCartonLleno");
    }
  }

  function toggleAutoMode() {
    setAutoMode(!autoMode);
  }

  function formatearTiempoDesconexion(timestamp: number) {
    const ahora = new Date();
    const desconexion = new Date(timestamp);
    const diferencia = Math.floor((ahora.getTime() - desconexion.getTime()) / 1000);
    
    if (diferencia < 60) return `hace ${diferencia}s`;
    if (diferencia < 3600) return `hace ${Math.floor(diferencia / 60)}m`;
    return `hace ${Math.floor(diferencia / 3600)}h`;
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

      {/* BINGO en verificación */}
      {bingoEnVerificacion && (
        <div style={{
          backgroundColor: "#ffc107",
          color: "#000",
          padding: "25px",
          borderRadius: "15px",
          textAlign: "center",
          marginBottom: "20px",
          fontSize: "20px",
          fontWeight: "bold",
          boxShadow: "0 8px 16px rgba(255, 193, 7, 0.3)"
        }}>
          <div style={{ marginBottom: "15px" }}>
            🔍 ¡{bingoEnVerificacion.ganador} ha cantado BINGO! 🔍
          </div>
          <div style={{ fontSize: "16px", marginBottom: "10px", opacity: 0.9 }}>
            Usuario: @{bingoEnVerificacion.username}
          </div>
          <div style={{ fontSize: "14px", marginBottom: "20px", opacity: 0.8 }}>
            Tipo: {bingoEnVerificacion.tipoBingo} {bingoEnVerificacion.indiceBingo ? `#${bingoEnVerificacion.indiceBingo}` : ''}
          </div>
          <div style={{ 
            display: "flex", 
            gap: "15px", 
            justifyContent: "center",
            flexWrap: "wrap"
          }}>
            <button 
              onClick={confirmarBingo}
              style={{
                backgroundColor: "#28a745",
                color: "white",
                border: "none",
                padding: "12px 25px",
                borderRadius: "8px",
                cursor: "pointer",
                fontWeight: "bold",
                fontSize: "16px",
                boxShadow: "0 4px 8px rgba(0,0,0,0.2)"
              }}
            >
              ✅ Confirmar BINGO
            </button>
            <button 
              onClick={continuarCartonLleno}
              style={{
                backgroundColor: "#17a2b8",
                color: "white",
                border: "none",
                padding: "12px 25px",
                borderRadius: "8px",
                cursor: "pointer",
                fontWeight: "bold",
                fontSize: "16px",
                boxShadow: "0 4px 8px rgba(0,0,0,0.2)"
              }}
            >
              📋 Continuar (Cartón Lleno)
            </button>
            <button 
              onClick={rechazarBingo}
              style={{
                backgroundColor: "#dc3545",
                color: "white",
                border: "none",
                padding: "12px 25px",
                borderRadius: "8px",
                cursor: "pointer",
                fontWeight: "bold",
                fontSize: "16px",
                boxShadow: "0 4px 8px rgba(0,0,0,0.2)"
              }}
            >
              ❌ Rechazar y Continuar
            </button>
          </div>
        </div>
      )}

      {/* Ganador BINGO confirmado */}
      {bingo && !bingoEnVerificacion && (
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
            🏆 ¡{bingo.ganador} ha ganado el BINGO! 🏆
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

      {/* Modo Cartón Lleno */}
      {modoCartonLleno && !bingoEnVerificacion && (
        <div style={{
          backgroundColor: "#17a2b8",
          color: "white",
          padding: "15px",
          borderRadius: "10px",
          textAlign: "center",
          marginBottom: "20px",
          fontSize: "18px",
          fontWeight: "bold"
        }}>
          📋 Modo Cartón Lleno Activo - Continúa cantando números hasta que alguien complete todo su cartón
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
                    <div style={{ fontSize: "36px", marginBottom: "-10px" }}>{getLetraBingo(ultimoNumero)}</div>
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
          {!juegoActivo && !modoCartonLleno && bingo && (
            <div style={{
              backgroundColor: "#fff3cd",
              border: "1px solid #ffeaa7",
              color: "#856404",
              padding: "15px",
              borderRadius: "8px",
              marginBottom: "20px",
              textAlign: "center"
            }}>
              ⏸️ Juego finalizado - {bingo.ganador} ganó el BINGO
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
                    disabled={autoMode || (!juegoActivo && !modoCartonLleno) || !connected || bingoEnVerificacion !== null}
                    style={{
                      padding: "15px 25px",
                      fontSize: "18px",
                      backgroundColor: (autoMode || (!juegoActivo && !modoCartonLleno) || !connected || bingoEnVerificacion) ? "#ccc" : "#007bff",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: (autoMode || (!juegoActivo && !modoCartonLleno) || !connected || bingoEnVerificacion) ? "not-allowed" : "pointer",
                      fontWeight: "bold"
                    }}
                  >
                    🎲 Generar Número
                  </button>

                  <button 
                    onClick={toggleAutoMode}
                    disabled={(!juegoActivo && !modoCartonLleno) || !connected || bingoEnVerificacion !== null}
                    style={{
                      padding: "15px 25px",
                      fontSize: "18px",
                      backgroundColor: ((!juegoActivo && !modoCartonLleno) || !connected || bingoEnVerificacion) ? "#ccc" : (autoMode ? "#dc3545" : "#ffc107"),
                      color: autoMode ? "white" : "black",
                      border: "none",
                      borderRadius: "8px",
                      cursor: ((!juegoActivo && !modoCartonLleno) || !connected || bingoEnVerificacion) ? "not-allowed" : "pointer",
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

                {autoMode && tiempoRestante > 0 && (juegoActivo || modoCartonLleno) && !bingoEnVerificacion && (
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
            marginBottom: "20px"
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
                      backgroundColor: jugador.tieneBingo ? "#d4edda" : 
                                      jugador.cartonLleno ? "#cce5ff" : "#f8f9fa",
                      margin: "8px 0",
                      padding: "2px 15px",
                      borderRadius: "8px",
                      border: jugador.tieneBingo ? "2px solid #28a745" :
                             jugador.cartonLleno ? "2px solid #007bff" : "1px solid #dee2e6",
                      fontSize: "16px"
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "5px" }}>
                      <span style={{ fontSize: "20px" }}>
                        {jugador.tieneBingo ? "🏆" : jugador.cartonLleno ? "📋" : "🎯"}
                      </span>
                      <strong>{jugador.nombre} [@{jugador.username}]</strong>
                    </div>
                    <div style={{ fontSize: "12px", color: "#666", paddingLeft: "28px" }}>
                      {jugador.tieneBingo && <span> - BINGO!</span>}
                      {jugador.cartonLleno && <span> - Cartón Lleno</span>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Panel de usuarios desconectados */}
          {usuariosDesconectados.length > 0 && (
            <div style={{ 
              backgroundColor: "white",
              padding: "20px",
              borderRadius: "10px",
              boxShadow: "0 2px 10px rgba(0,0,0,0.1)",
              marginBottom: "20px"
            }}>
              <h3 style={{ marginTop: 0, color: "#dc3545" }}>
                🔌 Desconectados ({usuariosDesconectados.length}):
              </h3>
              <ul style={{ 
                listStyle: "none", 
                padding: 0,
                maxHeight: "200px",
                overflowY: "auto"
              }}>
                {usuariosDesconectados.map((usuario, index) => (
                  <li 
                    key={index}
                    style={{
                      backgroundColor: "#ffebee",
                      margin: "8px 0",
                      padding: "10px 12px",
                      borderRadius: "8px",
                      border: "1px solid #ffcdd2",
                      fontSize: "14px"
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span>{usuario.nombre} [@{usuario.username}]</span>
                      <span style={{ fontSize: "11px", color: "#999" }}>
                        {formatearTiempoDesconexion(usuario.desconectadoEn)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Estadísticas */}
          <div style={{ 
            backgroundColor: "white",
            padding: "20px",
            borderRadius: "10px",
            boxShadow: "0 2px 10px rgba(0,0,0,0.1)"
          }}>
            <h4 style={{ margin: "0 0 10px 0", color: "#495057" }}>📊 Estadísticas:</h4>
            <p style={{ margin: "5px 0" }}>🔢 Números restantes: {75 - numeros.length}</p>
            <p style={{ margin: "5px 0" }}>
              ⏱️ Estado: {
                bingoEnVerificacion ? "🔍 Verificando BINGO" :
                modoCartonLleno ? "📋 Cartón Lleno" :
                juegoIniciado ? 
                  (juegoActivo ? 
                    (autoMode ? "🟢 Automático" : "🟡 Manual") : 
                    "🏆 BINGO confirmado") : 
                  "⏸️ En espera"
              }
            </p>
            <p style={{ margin: "5px 0" }}>🔗 Conexión: {connected ? "🟢 Activa" : "🔴 Perdida"}</p>
            {numeros.length > 0 && (
              <p style={{ margin: "5px 0" }}>📈 Progreso: {Math.round((numeros.length / 75) * 100)}%</p>
            )}
            <p style={{ margin: "5px 0" }}>👥 Total usuarios: {jugadores.length + usuariosDesconectados.length}</p>
          </div>
        </div>
      </div>

          {/* Controles de Voz */}
          <div style={{
            backgroundColor: "white",
            padding: "20px", marginTop: "20px",
            borderRadius: "10px",
            boxShadow: "0 2px 10px rgba(0,0,0,0.1)",
            marginBottom: 20
          }}>
            <h3 style={{ marginTop: 0, color: "#495057" }}>📢 Control de Voz</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
              <div>
                <label htmlFor="voice-select" style={{ display: "block", marginBottom: "5px" }}>Voz (acento):</label>
                <select
                  id="voice-select"
                  value={selectedVoiceURI}
                  onChange={(e) => setSelectedVoiceURI(e.target.value)}
                  style={{ width: "100%", padding: "8px", borderRadius: "5px", border: "2px solid #ddd" }}
                >
                  {voices.length > 0 ? voices.map(voice => (
                    <option key={voice.voiceURI} value={voice.voiceURI}>
                      {`${voice.name} (${voice.lang})`}
                    </option>
                  )) : <option>No hay voces en español disponibles</option>}
                </select>
              </div>
              <div>
                <label htmlFor="rate-slider" style={{ display: "block", marginBottom: "5px" }}>
                  Velocidad: {speechRate}
                </label>
                <input
                  type="range"
                  id="rate-slider"
                  min="0.5"
                  max="2"
                  step="0.1"
                  value={speechRate}
                  onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
                  style={{ width: "100%" }}
                />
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