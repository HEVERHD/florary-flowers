/** Ilustraciones botánicas de trazo (como el logo), definidas una vez y reutilizadas con <use>. */
export function SpriteBotanico() {
  return (
    <svg className="sprite" width="0" height="0" aria-hidden="true">
      <defs>
        <symbol id="rama" viewBox="0 0 100 100">
          <g fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 94 C 30 74, 52 50, 92 8" />
            <path d="M26 76 c -12 0 -19 -8 -20 -17 c 11 0 18 7 20 17 z" /><path d="M23 70 l -10 -6" />
            <path d="M30 72 c 2 -12 11 -18 20 -18 c -1 11 -9 17 -20 18 z" /><path d="M36 66 l 8 -6" />
            <path d="M44 56 c -11 -3 -16 -12 -15 -21 c 10 2 16 10 15 21 z" /><path d="M40 50 l -6 -8" />
            <path d="M50 52 c 4 -11 13 -15 22 -14 c -3 10 -12 15 -22 14 z" /><path d="M57 47 l 9 -4" />
            <path d="M63 36 c -9 -6 -11 -15 -8 -23 c 8 4 11 13 8 23 z" /><path d="M61 30 l -3 -9" />
            <path d="M70 32 c 6 -9 15 -10 22 -7 c -5 8 -14 11 -22 7 z" />
          </g>
        </symbol>
        <symbol id="rosa" viewBox="0 0 100 100">
          <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M26 38 C 26 60 37 71 50 71 C 63 71 74 60 74 38" />
            <path d="M26 38 C 20 27 27 17 37 19 C 33 26 33 33 37 40" />
            <path d="M74 38 C 80 27 73 17 63 19 C 67 26 67 33 63 40" />
            <path d="M35 42 C 35 54 42 61 50 61 C 58 61 65 54 65 42" />
            <path d="M40 36 C 39 25 45 18 52 19 C 59 20 62 27 59 35 C 56 42 46 44 42 37" />
            <path d="M47 29 C 51 26 56 29 54 34 C 52 37 48 36 48 33" />
            <path d="M37 19 C 42 14 50 13 55 16" />
            <path d="M50 71 L 50 97" />
            <path d="M50 86 c 9 -7 18 -7 25 -3 c -7 7 -16 8 -25 3 z" />
            <path d="M50 80 c -8 -6 -16 -6 -22 -2 c 6 6 14 7 22 2 z" />
          </g>
        </symbol>
        <g id="florecita">
          <path d="M0 -7 c 4 0 6 3 6 7 c -4 0 -6 -3 -6 -7 z M7 0 c 0 4 -3 6 -7 6 c 0 -4 3 -6 7 -6 z M0 7 c -4 0 -6 -3 -6 -7 c 4 0 6 3 6 7 z M-7 0 c 0 -4 3 -6 7 -6 c 0 4 -3 6 -7 6 z" />
          <circle r="1.2" fill="currentColor" />
        </g>
        <symbol id="hortensia" viewBox="0 0 100 100">
          <g fill="none" stroke="currentColor" strokeWidth="1.3">
            {[[50, 22], [36, 30], [64, 30], [28, 45], [50, 40], [72, 45], [38, 58], [62, 58], [50, 70]].map(([x, y]) => (
              <use key={`${x}-${y}`} href="#florecita" x={x} y={y} />
            ))}
            <path d="M50 78 L 50 97" strokeLinecap="round" />
          </g>
        </symbol>
        <symbol id="eucalipto" viewBox="0 0 100 100">
          <g fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
            <path d="M50 97 C 48 70, 54 40, 50 4" />
            <circle cx="40" cy="84" r="8" /><circle cx="61" cy="74" r="8" /><circle cx="40" cy="62" r="7.5" />
            <circle cx="60" cy="52" r="7" /><circle cx="42" cy="40" r="6.5" /><circle cx="58" cy="30" r="6" />
            <circle cx="45" cy="19" r="5" /><circle cx="55" cy="10" r="4" />
          </g>
        </symbol>
        <symbol id="anillo" viewBox="0 0 100 100">
          <g fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
            <circle cx="40" cy="58" r="22" /><circle cx="62" cy="58" r="22" />
            <path d="M34 30 l6 -10 l6 10 z" /><path d="M56 30 l6 -10 l6 10 z" />
          </g>
        </symbol>
        <symbol id="copa" viewBox="0 0 100 100">
          <g fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M30 14 h40 c0 24 -8 36 -20 36 c -12 0 -20 -12 -20 -36 z" /><path d="M50 50 v30" /><path d="M36 86 h28" /><path d="M34 26 h32" />
          </g>
        </symbol>
      </defs>
    </svg>
  );
}

export type NombreIlustracion = 'rama' | 'rosa' | 'hortensia' | 'eucalipto' | 'anillo' | 'copa';

export function Ilus({ nombre, className }: { nombre: NombreIlustracion; className?: string }) {
  return <svg className={className} aria-hidden="true"><use href={`#${nombre}`} /></svg>;
}

export function IconoWhatsApp() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 12a8 8 0 0 1-11.8 7L4 20l1-4.1A8 8 0 1 1 20 12z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 1c-1 0-2-1-2-2l1-1-1-2z" fill="currentColor" />
    </svg>
  );
}
