import { useEffect, useId, useRef } from "react";
import { Icono } from "../Iconos";

type Props = {
  titulo: string;
  alCerrar: () => void;
  /** Dice si ya se puede cerrar. */
  alAceptar?: (campos: FormData) => boolean;
  children: React.ReactNode;
};

/**
 * Una pregunta corta encima de todo. Se cierra sola al aceptar, y así el foco regresa a la tecla que la abrió.
 * Un campo con `data-primero` recibe el foco al abrir, y con él sale el teclado de la tablet.
 */
export function Ventana({ titulo, alCerrar, alAceptar, children }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    dialogo.current?.showModal();
    dialogo.current?.querySelector<HTMLElement>("[data-primero]")?.focus();
  }, []);
  return (
    <dialog ref={dialogo} className="aviso" aria-labelledby={id} onClose={alCerrar} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
      <form
        method="dialog"
        onSubmit={(e) => {
          if (!alAceptar || alAceptar(new FormData(e.currentTarget))) return;
          e.preventDefault();
          requestAnimationFrame(() => dialogo.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
        }}
      >
        <header>
          <h2 id={id}>{titulo}</h2>
          <button type="button" className="hoja-cerrar" aria-label="Cerrar" onClick={() => dialogo.current?.close()}>
            <Icono de="cerrar" />
          </button>
        </header>
        {children}
      </form>
    </dialog>
  );
}
