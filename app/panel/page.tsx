import { Suspense } from "react";
import { Entrar } from "@/components/panel/Entrar";
import { Panel } from "@/components/panel/Panel";
import { llavePublica } from "@/lib/servidor/avisos";
import { hayBase } from "@/lib/servidor/bd";
import { claveGuardada, sesionActual } from "@/lib/servidor/sesion";
import { tablero } from "@/lib/servidor/tablero";

export default function Pagina() {
  return (
    <Suspense fallback={<div className="entrar" aria-busy="true" />}>
      <Cargar />
    </Suspense>
  );
}

async function Cargar() {
  if (!hayBase()) return <Entrar hayClave={false} />;
  if (!(await sesionActual())) return <Entrar hayClave={Boolean(await claveGuardada())} />;
  const [inicial, llave] = await Promise.all([tablero(), llavePublica()]);
  return <Panel inicial={inicial} llave={llave} />;
}
