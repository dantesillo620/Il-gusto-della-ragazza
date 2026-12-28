import { memo } from "react";
import { acomodo } from "@/lib/acomodo";
import type { Ingrediente } from "@/lib/datos";

/** Orden de abajo hacia arriba: lo grande primero, lo pequeño encima. */
const capas: Ingrediente[] = [
  "jamon",
  "salami",
  "pepperoni",
  "jitomate",
  "salchicha",
  "champinon",
  "cebolla",
  "tocino",
  "pina",
  "pimiento",
  "jalapeno",
  "chorizo",
  "carne",
  "aceituna",
];

const tamano: Record<Ingrediente, number> = {
  jamon: 1.45,
  salami: 1.5,
  pepperoni: 1.45,
  jitomate: 1.5,
  salchicha: 1.35,
  champinon: 1.4,
  cebolla: 1.5,
  tocino: 1.35,
  pina: 1.3,
  pimiento: 1.5,
  jalapeno: 1.45,
  chorizo: 1.25,
  carne: 1.25,
  aceituna: 1.2,
};

/** Símbolos compartidos. Se incluyen una sola vez, en el layout. */
export function IngredientesSVG() {
  return (
    <svg className="oculto" aria-hidden="true" width="0" height="0">
      <defs>
        <symbol id="i-pepperoni" viewBox="-40 -40 80 80" overflow="visible">
          <circle r="34" fill="#a3201d" />
          <circle r="31" fill="#cf3a2c" />
          <path d="M-20-14A25 25 0 0 1 4-25" fill="none" stroke="#ea6b52" strokeWidth="5" strokeLinecap="round" />
          <g fill="#a3201d">
            <circle cx="9" cy="-9" r="4" />
            <circle cx="-10" cy="5" r="4.5" />
            <circle cx="10" cy="12" r="3.5" />
            <circle cx="-4" cy="19" r="2.5" />
            <circle cx="20" cy="0" r="2.5" />
          </g>
        </symbol>
        <symbol id="i-salami" viewBox="-40 -40 80 80" overflow="visible">
          <circle r="37" fill="#8d2f35" />
          <circle r="33" fill="#c25a5c" />
          <g fill="#f3cfc4">
            <ellipse cx="-14" cy="-12" rx="6" ry="4" />
            <ellipse cx="8" cy="-18" rx="4" ry="5" />
            <ellipse cx="16" cy="2" rx="6" ry="4" />
            <ellipse cx="-3" cy="2" rx="5" ry="4" />
            <ellipse cx="-18" cy="11" rx="4" ry="5" />
            <ellipse cx="4" cy="19" rx="6" ry="4" />
            <circle cx="20" cy="17" r="3" />
            <circle cx="-7" cy="-25" r="2.5" />
          </g>
        </symbol>
        <symbol id="i-jamon" viewBox="-40 -40 80 80" overflow="visible">
          <path d="M-30-22Q-4-34 28-26 36 0 28 26 0 34-28 27-36 2-30-22Z" fill="#e58f92" />
          <path d="M-27-19Q-4-30 25-23 31 0 24 21 0 28-25 22-31 2-27-19Z" fill="#f4b3b1" />
          <path d="M-18-6Q0-14 18-6M-14 9Q2 3 16 10" fill="none" stroke="#e58f92" strokeWidth="4" strokeLinecap="round" />
        </symbol>
        <symbol id="i-tocino" viewBox="-40 -40 80 80" overflow="visible">
          <path d="M-36-9Q-24-23-12-11T12-11 36-13L36 11Q24 23 12 11T-12 11-36 13Z" fill="#9e2f27" />
          <path d="M-36-1Q-24-14-12-2T12-2 36-4" fill="none" stroke="#f6d3ba" strokeWidth="6" />
          <path d="M-36 9Q-24-3-12 8T12 8 36 6" fill="none" stroke="#d2685a" strokeWidth="3" />
        </symbol>
        <symbol id="i-chorizo" viewBox="-40 -40 80 80" overflow="visible">
          <g fill="#7e1f16">
            <circle cx="-9" cy="-5" r="13" />
            <circle cx="9" cy="-7" r="11" />
            <circle cx="3" cy="10" r="13" />
          </g>
          <g fill="#b23a22">
            <circle cx="-10" cy="-7" r="9" />
            <circle cx="9" cy="-9" r="7" />
            <circle cx="3" cy="8" r="9" />
          </g>
          <circle cx="-12" cy="-10" r="3" fill="#e27a4a" />
          <circle cx="5" cy="5" r="2.5" fill="#e27a4a" />
        </symbol>
        <symbol id="i-carne" viewBox="-40 -40 80 80" overflow="visible">
          <g fill="#4b2a1c">
            <circle cx="-10" cy="-2" r="12" />
            <circle cx="6" cy="-10" r="11" />
            <circle cx="9" cy="8" r="12" />
            <circle cx="-5" cy="13" r="8" />
          </g>
          <g fill="#7d4a30">
            <circle cx="-11" cy="-4" r="8" />
            <circle cx="6" cy="-12" r="7" />
            <circle cx="9" cy="6" r="8" />
          </g>
        </symbol>
        <symbol id="i-salchicha" viewBox="-40 -40 80 80" overflow="visible">
          <circle r="27" fill="#c65e4b" />
          <circle r="23" fill="#ee9c86" />
          <path d="M-13-8A16 16 0 0 1 3-16" fill="none" stroke="#fbc9b8" strokeWidth="5" strokeLinecap="round" />
        </symbol>
        <symbol id="i-champinon" viewBox="-40 -40 80 80" overflow="visible">
          <path d="M-36 2C-36-24-18-32 0-32S36-24 36 2C36 12 22 12 13 9L12 28Q0 36-12 28L-13 9C-22 12-36 12-36 2Z" fill="#a88668" />
          <path d="M-31 0C-31-20-16-27 0-27S31-20 31 0C31 6 18 5 9 3L8 25Q0 30-8 25L-9 3C-18 5-31 6-31 0Z" fill="#f6ead8" />
          <path d="M-22 1Q-14-9-4-3M22 1Q14-9 4-3" fill="none" stroke="#8a664b" strokeWidth="4" strokeLinecap="round" />
        </symbol>
        <symbol id="i-pimiento" viewBox="-40 -40 80 80" overflow="visible">
          <path d="M-32 12C-34-18-12-30 6-26 26-22 36-6 31 14" fill="none" stroke="#236b2f" strokeWidth="14" strokeLinecap="round" />
          <path d="M-31 9C-32-16-11-27 6-23 24-19 33-5 29 11" fill="none" stroke="#54ad45" strokeWidth="7" strokeLinecap="round" />
        </symbol>
        <symbol id="i-jalapeno" viewBox="-40 -40 80 80" overflow="visible">
          <ellipse rx="25" ry="22" fill="#2f6a2a" />
          <ellipse rx="19" ry="16" fill="#a8cf6a" />
          <path d="M-13 0H13M0-11V11" stroke="#5f9a3c" strokeWidth="4" strokeLinecap="round" />
          <g fill="#fbf3c9">
            <circle cx="-7" cy="-6" r="2.8" />
            <circle cx="8" cy="-6" r="2.8" />
            <circle cx="-7" cy="7" r="2.8" />
            <circle cx="8" cy="6" r="2.8" />
          </g>
        </symbol>
        <symbol id="i-jitomate" viewBox="-40 -40 80 80" overflow="visible">
          <circle r="38" fill="#c9281f" />
          <circle r="33" fill="#f2694f" />
          <g fill="#c9281f">
            <path d="M-4-6L-20-20A28 28 0 0 1-3-27Z" />
            <path d="M5-5L6-27A28 28 0 0 1 24-13Z" />
            <path d="M7 4L27-2A28 28 0 0 1 16 22Z" />
            <path d="M0 8L8 26A28 28 0 0 1-14 23Z" />
            <path d="M-8 2L-22 17A28 28 0 0 1-26-8Z" />
          </g>
          <g fill="#ffd9a0">
            <circle cx="-9" cy="-19" r="2.4" />
            <circle cx="14" cy="-16" r="2.4" />
            <circle cx="19" cy="8" r="2.4" />
            <circle cx="-3" cy="20" r="2.4" />
            <circle cx="-20" cy="3" r="2.4" />
          </g>
        </symbol>
        <symbol id="i-cebolla" viewBox="-40 -40 80 80" overflow="visible">
          <path d="M-32 14A33 33 0 0 1 30 10" fill="none" stroke="#96457d" strokeWidth="9" strokeLinecap="round" />
          <path d="M-31 13A32 32 0 0 1 29 9" fill="none" stroke="#f5e2f0" strokeWidth="5" strokeLinecap="round" />
          <path d="M-18 21A19 19 0 0 1 18 18" fill="none" stroke="#b978a6" strokeWidth="6" strokeLinecap="round" />
          <path d="M-17 20A18 18 0 0 1 17 17" fill="none" stroke="#fdf3fa" strokeWidth="3" strokeLinecap="round" />
        </symbol>
        <symbol id="i-aceituna" viewBox="-40 -40 80 80" overflow="visible">
          <circle r="13" fill="none" stroke="#1d1a26" strokeWidth="12" />
          <path d="M-10-10A14 14 0 0 1 3-14" fill="none" stroke="#6b6480" strokeWidth="3.5" strokeLinecap="round" />
        </symbol>
        <symbol id="i-pina" viewBox="-40 -40 80 80" overflow="visible">
          <path d="M-24 18Q0 27 24 18L14-18Q0-23-14-18Z" fill="#d99a1c" />
          <path d="M-20 14Q0 21 20 14L11-15Q0-19-11-15Z" fill="#ffdb58" />
          <path d="M-6-14L-9 14M6-14L9 14" stroke="#e8b22f" strokeWidth="3.5" strokeLinecap="round" />
        </symbol>
        <symbol id="i-base" viewBox="-400 -400 800 800">
          <path
            d="M8-392C82-396 160-372 226-326 300-276 356-206 378-122 398-48 394 34 364 110 336 188 282 262 212 312 142 364 58 392-30 390-118 388-200 356-264 300-332 242-378 162-390 76-400-6-384-92-344-166-304-240-246-306-172-348-116-380-56-390 8-392Z"
            fill="#c9782c"
          />
          <path
            d="M6-380C80-382 154-360 218-316 290-268 344-200 366-118 384-46 380 32 352 106 326 182 274 252 206 302 138 352 56 380-30 378-114 376-194 344-256 290-322 234-366 158-378 74-388-6-372-90-332-162-294-232-238-296-166-338-112-368-54-378 6-380Z"
            fill="#eba94e"
          />
          <g fill="#b5611f" opacity=".75">
            <ellipse cx="-300" cy="-176" rx="24" ry="11" transform="rotate(-52 -300 -176)" />
            <ellipse cx="120" cy="-341" rx="30" ry="10" transform="rotate(20 120 -341)" />
            <ellipse cx="354" cy="22" rx="9" ry="28" />
            <ellipse cx="236" cy="262" rx="26" ry="11" transform="rotate(-46 236 262)" />
            <ellipse cx="-96" cy="348" rx="32" ry="9" transform="rotate(15 -96 348)" />
            <ellipse cx="-352" cy="96" rx="9" ry="22" transform="rotate(-10 -352 96)" />
          </g>
          <circle r="336" fill="#d8442f" />
          <path
            d="M10-326C92-328 170-296 226-240 290-180 326-98 322-12 326 74 286 166 226 226 168 288 84 324 0 322-88 326-172 288-232 226-292 168-326 84-322-4-326-90-288-176-226-232-166-290-76-324 10-326Z"
            fill="#ffd673"
          />
          <g fill="#ffe7a3">
            <ellipse cx="-150" cy="-130" rx="96" ry="58" transform="rotate(-30 -150 -130)" />
            <ellipse cx="140" cy="-160" rx="80" ry="46" transform="rotate(24 140 -160)" />
            <ellipse cx="50" cy="70" rx="120" ry="66" transform="rotate(-12 50 70)" />
            <ellipse cx="-170" cy="150" rx="76" ry="50" transform="rotate(36 -170 150)" />
            <ellipse cx="190" cy="180" rx="56" ry="40" transform="rotate(-40 190 180)" />
          </g>
          <g fill="#f0b040">
            <circle cx="-60" cy="-220" r="13" />
            <circle cx="240" cy="-40" r="16" />
            <circle cx="-240" cy="20" r="12" />
            <circle cx="-30" cy="230" r="15" />
            <circle cx="130" cy="-30" r="9" />
          </g>
        </symbol>
      </defs>
    </svg>
  );
}

/** Son decenas de piezas por pizza: mientras lleve lo mismo no se vuelve a calcular. */
export const PizzaDibujada = memo(function PizzaDibujada({
  lleva,
  quesoExtra = false,
  animar = false,
  className,
}: {
  lleva: readonly Ingrediente[];
  quesoExtra?: boolean;
  animar?: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="-400 -400 800 800" className={className} aria-hidden="true">
      <use href="#i-base" x="-400" y="-400" width="800" height="800" />
      {quesoExtra && (
        <g fill="#fff3cf" className={animar ? "cae" : undefined}>
          <path d="M-210-90C-160-190-60-170-30-110S70-60 40-10-110 20-160 0-240-40-210-90Z" />
          <path d="M60 60C120 10 230 40 240 110S150 230 90 200 10 110 60 60Z" />
          <path d="M80-240C140-270 210-220 200-170S110-120 80-150 40-220 80-240Z" />
          <path d="M-180 120C-130 90-70 130-80 180S-160 240-190 200-220 145-180 120Z" />
        </g>
      )}
      {capas
        .filter((c) => lleva.includes(c))
        .map((c) => (
          <g key={c}>
            {acomodo[c].map((p, i) => (
              <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${p.giro}) scale(${Math.round(p.escala * tamano[c] * 100) / 100})`}>
                <use
                  href={`#i-${c}`}
                  x="-40"
                  y="-40"
                  width="80"
                  height="80"
                  className={animar ? "cae" : undefined}
                  style={animar ? { animationDelay: `${i * 14}ms` } : undefined}
                />
              </g>
            ))}
          </g>
        ))}
    </svg>
  );
});

export function IconoIngrediente({ id }: { id: Ingrediente }) {
  return (
    <svg viewBox="-54 -54 108 108" aria-hidden="true" className="icono-ingrediente">
      <use href={`#i-${id}`} x="-40" y="-40" width="80" height="80" />
    </svg>
  );
}

