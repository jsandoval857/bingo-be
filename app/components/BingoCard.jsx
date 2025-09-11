import styles from './BingoCard.module.css';

export default function BingoCard({ carton, numeros, numerosMarcados, juegoActivo, onMarcarNumero }) {
  return (
    <table className={styles.bingoTable}>
      <thead>
        <tr>
          {["B", "I", "N", "G", "O"].map((letra) => (
            <th key={letra} className={styles.bingoHeader}>
              {letra}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: 5 }).map((_, fila) => (
          <tr key={fila}>
            {Array.from({ length: 5 }).map((_, col) => {
              const val = carton[col][fila];
              const esLibre = val === "★";
              const fueCantado = numeros.includes(val);
              const estaMarcado = numerosMarcados.includes(val) || esLibre;
              const puedeMarcar = fueCantado && !esLibre && juegoActivo;

              const cellClasses = [
                styles.bingoCell,
                estaMarcado ? styles.marcado : (fueCantado ? styles.cantado : ''),
                puedeMarcar ? styles.clickable : ''
              ].join(' ');

              const title = esLibre
                ? "Espacio libre"
                : fueCantado
                ? estaMarcado
                  ? "Clic para desmarcar"
                  : "Clic para marcar"
                : "Esperando que sea cantado";

              return (
                <td
                  key={col}
                  onClick={() => puedeMarcar && onMarcarNumero(val)}
                  className={cellClasses}
                  title={title}
                >
                  {val}
                  {estaMarcado && !esLibre && (
                    <div className={styles.checkMark}>
                      ✓
                    </div>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}