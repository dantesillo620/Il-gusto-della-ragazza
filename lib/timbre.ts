import { useEffect } from "react";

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

/** Dos golpes de campana de mostrador. */
export function sonarTimbre() {
  if (audio?.state !== "running") return;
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
}

/** Suena una vez al empezar y, si `insistir`, cada cuatro segundos hasta que `sonando` sea falso. */
export function useTimbre(sonando: boolean, insistir: boolean) {
  useEffect(() => {
    if (!sonando) return;
    sonarTimbre();
    if (!insistir) return;
    const t = setInterval(sonarTimbre, 4_000);
    return () => clearInterval(t);
  }, [sonando, insistir]);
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
