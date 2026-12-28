import { useEffect, useRef } from "react";

let audio: AudioContext | null = null;

/** Los navegadores no dejan sonar nada hasta que alguien toca la página: hay que llamarla desde ese toque. */
export function despertarTimbre() {
  try {
    audio ??= new AudioContext();
    // En iPhone, para que suene aunque esté en silencio.
    const sesion = (navigator as { audioSession?: { type: string } }).audioSession;
    if (sesion) sesion.type = "playback";
    if (audio.state !== "running") void audio.resume();
  } catch {
    // Sin audio quedan los avisos y lo que se ve en pantalla.
  }
}

/** Dos golpes de campana de mostrador. Devuelve si de verdad sonó. */
export function sonarTimbre() {
  if (audio?.state !== "running") return false;
  const salida = audio.createDynamicsCompressor();
  salida.connect(audio.destination);
  for (const [espera, nota] of [
    [0, 1318],
    [0.2, 1760],
  ])
    for (const [parcial, fuerza] of [
      [1, 0.6],
      [2.76, 0.22],
      [5.4, 0.1],
    ]) {
      const cuando = audio.currentTime + 0.02 + espera;
      const tono = audio.createOscillator();
      const volumen = audio.createGain();
      tono.frequency.value = nota * parcial;
      volumen.gain.setValueAtTime(0.0001, cuando);
      volumen.gain.exponentialRampToValueAtTime(fuerza, cuando + 0.006);
      volumen.gain.exponentialRampToValueAtTime(0.0001, cuando + 1.5);
      tono.connect(volumen).connect(salida);
      tono.start(cuando);
      tono.stop(cuando + 1.6);
    }
  return true;
}

/** Un minuto, con medio segundo de margen porque se revisa cada segundo. */
const CADA = 59_500;

/**
 * Suena en cuanto aparece un pedido nuevo en `llaman` y, si `insistir`, otra vez cada minuto mientras quede alguno.
 * Contestar uno no hace sonar a los demás ni les cambia el compás.
 */
export function useTimbre(llaman: number[], insistir: boolean) {
  const antes = useRef<string[]>([]);
  /** Cuándo vuelve a sonar; 0 es cuanto antes. */
  const proxima = useRef(0);
  const numeros = llaman.join();

  useEffect(() => {
    const ahora = numeros ? numeros.split(",") : [];
    if (ahora.some((n) => !antes.current.includes(n))) proxima.current = 0;
    antes.current = ahora;
    if (!ahora.length) return;
    // El audio tarda en despertar y una llamada lo puede interrumpir: si no sonó, se vuelve a intentar al segundo.
    const revisar = () => {
      const toca = proxima.current === 0 || (insistir && Date.now() >= proxima.current);
      if (toca && sonarTimbre()) proxima.current = Date.now() + CADA;
    };
    revisar();
    const t = setInterval(revisar, 1_000);
    return () => clearInterval(t);
  }, [numeros, insistir]);
}

/** Evita que la pantalla se apague mientras `activa`. */
export function usePantallaEncendida(activa: boolean) {
  useEffect(() => {
    if (!activa || !("wakeLock" in navigator)) return;
    let candado: WakeLockSentinel | null = null;
    let vivo = true;
    // El sistema lo suelta cada vez que la página deja de verse: hay que volver a pedirlo.
    const pedir = async () => {
      if (document.hidden) return;
      candado = await navigator.wakeLock.request("screen").catch(() => null);
      if (!vivo) void candado?.release();
    };
    void pedir();
    document.addEventListener("visibilitychange", pedir);
    return () => {
      vivo = false;
      document.removeEventListener("visibilitychange", pedir);
      void candado?.release();
    };
  }, [activa]);
}
