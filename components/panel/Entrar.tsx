"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { api, ErrorDeApi, mensajeDe } from "@/lib/cliente";
import { Logo } from "../Logo";

function Marco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <main className="entrar">
      <Logo forma="nombre" titulo="Il gusto della ragazza" />
      <h1>{titulo}</h1>
      {children}
    </main>
  );
}

function Clave({ nueva, etiqueta, boton, alMandar }: { nueva?: boolean; etiqueta: string; boton: string; alMandar: (clave: string) => Promise<void> }) {
  const [ver, setVer] = useState(false);
  const [falla, setFalla] = useState("");
  const [ocupado, mandar] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const clave = String(new FormData(e.currentTarget).get("clave"));
        if (ocupado) return;
        mandar(async () => {
          setFalla("");
          try {
            await alMandar(clave);
          } catch (e) {
            setFalla(mensajeDe(e));
          }
        });
      }}
    >
      {/* Para que el navegador ofrezca guardar la contraseña */}
      <input type="text" name="usuario" autoComplete="username" defaultValue="pizzeria" hidden readOnly />
      <div className="campo">
        <label htmlFor="clave">{etiqueta}</label>
        <div className="clave">
          <input
            id="clave"
            name="clave"
            type={ver ? "text" : "password"}
            autoComplete={nueva ? "new-password" : "current-password"}
            autoCapitalize="none"
            spellCheck={false}
            minLength={nueva ? 8 : undefined}
            required
            autoFocus
            aria-invalid={Boolean(falla)}
            aria-describedby="e-clave"
          />
          <button type="button" onClick={() => setVer(!ver)} aria-pressed={ver}>
            {ver ? "Ocultar" : "Ver"}
          </button>
        </div>
      </div>
      <p className="falla" id="e-clave" role="alert">
        {falla}
      </p>
      <button type="submit" className="boton" aria-disabled={ocupado}>
        {ocupado ? "Un momento…" : boton}
      </button>
    </form>
  );
}

export function Entrar({ hayClave }: { hayClave: boolean }) {
  const router = useRouter();
  if (!hayClave)
    return (
      <Marco titulo="Aún no hay contraseña">
        <p>El panel se estrena con un enlace de un solo uso. Pídeselo a quien hizo la página.</p>
      </Marco>
    );
  return (
    <Marco titulo="Pedidos de la pizzería">
      <Clave
        etiqueta="Contraseña"
        boton="Entrar"
        alMandar={async (clave) => {
          await api("panel/entrar", "POST", { clave });
          router.refresh();
        }}
      />
      <p className="entrar-ayuda">¿Se te olvidó? Pide otro enlace a quien hizo la página.</p>
    </Marco>
  );
}

/** Llega de un enlace de un solo uso; la llave viene después de # y nunca se manda en la dirección. */
export function Crear() {
  const [estado, setEstado] = useState<"revisando" | "sirve" | string>("revisando");
  useEffect(() => {
    api("panel/crear", "POST", { enlace: location.hash.slice(1) }).then(
      () => setEstado("sirve"),
      (e) => setEstado(e instanceof ErrorDeApi && e.estado === 410 ? "Este enlace ya se usó o venció. Pide uno nuevo a quien hizo la página." : mensajeDe(e)),
    );
  }, []);

  if (estado === "revisando") return <Marco titulo="Un momento">{null}</Marco>;
  if (estado !== "sirve")
    return (
      <Marco titulo="No se puede usar este enlace">
        <p role="alert">{estado}</p>
        <a className="boton" href="/panel">
          Ya tengo contraseña
        </a>
      </Marco>
    );
  return (
    <Marco titulo="Escoge la contraseña del panel">
      <p>La van a usar todos los que atiendan pedidos. Tres palabras juntas son fáciles de recordar y difíciles de adivinar.</p>
      <Clave
        nueva
        etiqueta="Contraseña nueva, de 8 letras o más"
        boton="Guardar y entrar"
        alMandar={async (clave) => {
          await api("panel/crear", "POST", { enlace: location.hash.slice(1), clave });
          location.replace("/panel");
        }}
      />
    </Marco>
  );
}
