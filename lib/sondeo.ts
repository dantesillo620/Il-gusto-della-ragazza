import { useEffect, useEffectEvent } from "react";

/**
 * Vuelve a consultar cada tantos milisegundos: `visible` mientras la página se ve y `oculta` mientras no.
 * Con null no se repite, pero siempre consulta al volver a verse, al recuperar la conexión o al llegar un aviso.
 */
export function useSondeo(consultar: () => Promise<void>, visible: number | null, oculta: number | null = null) {
  const alTocar = useEffectEvent(consultar);

  useEffect(() => {
    let turno: ReturnType<typeof setTimeout> | undefined;
    let ocupado = false;
    let vivo = true;

    const programar = () => {
      clearTimeout(turno);
      const cada = document.hidden ? oculta : visible;
      if (vivo && cada !== null) turno = setTimeout(ya, cada);
    };
    const ya = async () => {
      if (ocupado) return;
      ocupado = true;
      clearTimeout(turno);
      await alTocar();
      ocupado = false;
      programar();
    };
    const alCambiar = () => (document.hidden ? programar() : ya());

    programar();
    document.addEventListener("visibilitychange", alCambiar);
    window.addEventListener("online", ya);
    navigator.serviceWorker?.addEventListener("message", ya);
    return () => {
      vivo = false;
      clearTimeout(turno);
      document.removeEventListener("visibilitychange", alCambiar);
      window.removeEventListener("online", ya);
      navigator.serviceWorker?.removeEventListener("message", ya);
    };
  }, [visible, oculta]);
}
