import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createDecipheriv, createECDH, createHmac, randomBytes, randomUUID } from "node:crypto";
import { after, before, beforeEach, describe, it } from "node:test";
import { porConfirmar } from "@/lib/horario";
import { avisarCliente, avisarPanel, llavePublica, suscribirCliente, suscribirPanel, suscripcionValida } from "@/lib/servidor/avisos";
import { ejecutar, fila, filas } from "@/lib/servidor/bd";
import { intentosDe, anotarIntento } from "@/lib/servidor/limites";
import { avisoDePedido, avisoParaCliente, cambiarHora, cancelarComoCliente, corregirPedido, crearPedido, moverPedido, pedidoDelCliente, pedidosDelDia, pedidosEnCurso, pedidosSinAtender, ponerAlDia, registrarPedido } from "@/lib/servidor/pedidos";
import { cobrarMesa, deshacerCobro, pasarAMesa } from "@/lib/servidor/mesas";
import { cifrarClave, claveCorrecta, claveGuardada, enlaceVigente, equipos, estrenarClave, huella } from "@/lib/servidor/sesion";
import { ajustarTienda, consultarTienda } from "@/lib/servidor/tienda";
import { revisar, revisarRegistro, type Registro, type Solicitud } from "@/lib/solicitud";
import { tiendaApagada, type Tienda } from "@/lib/tienda";

const jueves = new Date("2026-12-31T19:07:00-06:00");
const tienda: Tienda = { ...tiendaApagada, lista: true, envio: 40 };

function solicitud(cambios: Partial<Solicitud> = {}) {
  const { pedido, errores } = revisar(
    {
      intento: randomUUID(),
      renglones: [{ clave: "casa:ragazza", cantidad: 2 }],
      subtotal: 560,
      entrega: "llevar",
      para: null,
      nombre: "Ana",
      telefono: "3431112233",
      direccion: "Hidalgo 12",
      referencias: "",
      ubicacion: null,
      pago: "efectivo",
      pagaCon: null,
      nota: "",
      ...cambios,
    },
    tienda,
    jueves,
  );
  assert.deepEqual(errores, undefined);
  return pedido!;
}
const crear = async (cambios?: Partial<Solicitud>) => (await crearPedido(solicitud(cambios), tienda)).pedido;
const falla = (estado: number) => (e: unknown) => (e as { estado?: number }).estado === estado;

before(async () => {
  await ejecutar("drop schema public cascade");
  await ejecutar("create schema public");
  execFileSync(process.execPath, ["scripts/migrar.mjs"], { env: process.env });
});
beforeEach(() => ejecutar("truncate pedidos, avisos, sesiones, enlaces, intentos restart identity cascade"));
after(() => (globalThis as { ragazzaBD?: { end(): Promise<void> } }).ragazzaBD?.end());

describe("pedidos", () => {
  it("guarda el pedido con los precios del momento y un código que no se adivina", async () => {
    const p = await crear();
    assert.equal(p.numero, 101);
    assert.equal(p.subtotal, 560);
    assert.equal(p.envio, 0);
    assert.match(p.codigo, /^[\w-]{22}$/);
    assert.equal(p.renglones[0].nombre, "Ragazza");
  });

  it("reintentar no lo duplica, ni siquiera al mismo tiempo", async () => {
    const s = solicitud();
    const todos = await Promise.all(Array.from({ length: 5 }, () => crearPedido(s, tienda)));
    assert.equal(new Set(todos.map((r) => r.pedido.codigo)).size, 1);
    assert.equal(todos.filter((r) => r.nuevo).length, 1);
    assert.equal((await fila<{ n: number }>("select count(*) as n from pedidos"))!.n, 1);
  });

  it("al cliente no le regresa teléfono, ubicación ni referencias", async () => {
    const p = await crear({ entrega: "domicilio", ubicacion: { lat: 19.9, lng: -103.7 }, referencias: "Portón verde" });
    const visto = JSON.stringify(await pedidoDelCliente(p.codigo));
    for (const privado of ["3431112233", "19.9", "Portón"]) assert.ok(!visto.includes(privado), privado);
    assert.equal(await pedidoDelCliente("x' or '1'='1"), null);
  });

  it("recorre un pedido a domicilio y calcula hora y total", async () => {
    const p = await crear({ entrega: "domicilio" });
    assert.equal(p.envio, 40);
    await assert.rejects(moverPedido(p.numero, "aceptar", { minutos: 45 }, jueves), falla(400));
    const a = await moverPedido(p.numero, "aceptar", { desde: "nuevo", minutos: 45, envio: 60 }, jueves);
    assert.equal(a.estado, "preparando");
    assert.equal(a.envio, 60);
    assert.equal(a.listaA, new Date("2026-12-31T19:55:00-06:00").toISOString());
    assert.equal((await cambiarHora(p.numero, 60, jueves)).listaA, new Date("2026-12-31T20:10:00-06:00").toISOString());
    await moverPedido(p.numero, "lista", {}, jueves);
    const camino = await moverPedido(p.numero, "salio", {}, jueves);
    assert.ok(camino.enCaminoEn);
    assert.equal((await moverPedido(p.numero, "regresar", {}, jueves)).enCaminoEn, null);
    await moverPedido(p.numero, "salio", {}, jueves);
    const fin = await moverPedido(p.numero, "entregar", {}, jueves);
    assert.equal(fin.estado, "entregado");
    assert.ok(fin.terminadoEn);
  });

  it("si dos equipos tocan el mismo pedido, solo gana uno", async () => {
    const p = await crear();
    const r = await Promise.allSettled([
      moverPedido(p.numero, "aceptar", { desde: "nuevo", minutos: 30 }, jueves),
      moverPedido(p.numero, "cancelar", { desde: "nuevo", motivo: "Ya vamos a cerrar" }, jueves),
    ]);
    assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
    assert.ok(r.some((x) => x.status === "rejected" && falla(409)(x.reason)));
  });

  it("cancelar exige un motivo", async () => {
    const p = await crear();
    await assert.rejects(moverPedido(p.numero, "cancelar", { motivo: "  " }, jueves), falla(400));
    assert.equal((await moverPedido(p.numero, "cancelar", { motivo: "Ya vamos a cerrar" }, jueves)).canceladoPor, "negocio");
  });

  it("el cliente cancela mientras no lo preparen", async () => {
    const uno = await crear();
    assert.equal((await cancelarComoCliente(uno.codigo)).pedido.estado, "cancelado");
    await assert.rejects(moverPedido(uno.numero, "aceptar", { minutos: 30 }, jueves), falla(409));
    const dos = await crear();
    await moverPedido(dos.numero, "aceptar", { minutos: 30 }, jueves);
    await assert.rejects(cancelarComoCliente(dos.codigo), falla(409));
  });

  it("uno para más tarde se acepta sin escoger minutos", async () => {
    const para = new Date("2026-12-31T20:30:00-06:00").toISOString();
    const p = await crear({ para });
    const a = await moverPedido(p.numero, "aceptar", {}, jueves);
    assert.equal(a.estado, "aceptado");
    assert.equal(a.listaA, para);
  });

  it("cuenta los que un teléfono tiene sin atender", async () => {
    await crear();
    const p = await crear();
    await moverPedido(p.numero, "aceptar", { minutos: 30 }, jueves);
    assert.equal(await pedidosSinAtender("3431112233"), 1);
  });

  it("cada pedido cuenta en el día de Tapalpa para el que era", async () => {
    const p = await crear();
    await ejecutar("update pedidos set creado_en = '2026-12-31T23:30:00-06:00' where id = $1", [p.numero]);
    assert.equal((await pedidosDelDia("2026-12-31")).length, 1);
    assert.equal((await pedidosDelDia("2027-01-01")).length, 0);
    await assert.rejects(pedidosDelDia("2026-13-45"), falla(400));
    await assert.rejects(pedidosDelDia("2026-02-31"), falla(400));
  });

  it("cierra lo olvidado y borra datos personales a los 90 días", async () => {
    const [nuevo, aceptado, futuro, viejo] = [await crear(), await crear(), await crear(), await crear()];
    await moverPedido(aceptado.numero, "aceptar", { minutos: 30 }, jueves);
    await ejecutar("update pedidos set creado_en = now() - interval '7 hours', actualizado_en = now() - interval '7 hours', lista_a = null");
    await ejecutar("update pedidos set para = now() + interval '1 day' where id = $1", [futuro.numero]);
    await ejecutar("update pedidos set creado_en = now() - interval '91 days' where id = $1", [viejo.numero]);
    await ponerAlDia(Date.now());
    const quedo = Object.fromEntries((await filas<{ id: number; estado: string; telefono: string | null }>("select id, estado, telefono from pedidos")).map((f) => [f.id, f]));
    assert.equal(quedo[nuevo.numero].estado, "cancelado");
    assert.equal(quedo[aceptado.numero].estado, "entregado");
    assert.equal(quedo[futuro.numero].estado, "nuevo");
    assert.equal(quedo[viejo.numero].telefono, null);
    assert.ok(quedo[nuevo.numero].telefono);
    assert.ok((await pedidosEnCurso()).some((p) => p.numero === futuro.numero));
  });
});

describe("pedidos que registra la pizzería", () => {
  const registro = (cambios: Partial<Registro> = {}) => {
    const { pedido, errores } = revisarRegistro(
      { intento: randomUUID(), renglones: [{ clave: "casa:hawaiana", cantidad: 1 }], subtotal: 220, entrega: "llevar", para: null, minutos: 20, pago: "efectivo", ...cambios },
      jueves,
    );
    assert.deepEqual(errores, undefined);
    return pedido!;
  };
  const registrar = (cambios?: Partial<Registro>) => registrarPedido(registro(cambios), jueves);
  const cuantos = async () => (await fila<{ n: number }>("select count(*) as n from pedidos"))!.n;

  it("entra directo a preparación, con su hora y sin esperar respuesta", async () => {
    const p = await registrar();
    assert.equal(p.origen, "panel");
    assert.equal(p.estado, "preparando");
    assert.equal(p.nombre, "Mostrador");
    assert.equal(p.listaA, new Date("2026-12-31T19:30:00-06:00").toISOString());
    assert.equal(p.aceptadoEn, jueves.toISOString());
    assert.ok((await pedidosEnCurso()).some((x) => x.numero === p.numero));
    assert.equal((await crear()).origen, "pagina");
  });

  it("si es para más tarde queda apartado, y a domicilio suma el envío que escribieron", async () => {
    const para = new Date("2027-01-02T20:00:00-06:00").toISOString();
    const p = await registrar({ para, entrega: "domicilio", direccion: "Matamoros 87", envio: 55, telefono: "343 555 0101" });
    assert.deepEqual([p.estado, p.para, p.listaA, p.envio, p.telefono], ["aceptado", para, para, 55, "3435550101"]);
    assert.equal((await moverPedido(p.numero, "empezar", {}, jueves)).estado, "preparando");
  });

  it("lo que ya se entregó cuenta en el día sin pasar por la cocina, y se puede regresar", async () => {
    const p = await registrar({ entregado: true, entrega: "domicilio", direccion: "Matamoros 87", envio: 40 });
    assert.deepEqual([p.estado, p.terminadoEn, p.enCaminoEn], ["entregado", jueves.toISOString(), jueves.toISOString()]);
    assert.ok((await pedidosDelDia("2026-12-31")).some((x) => x.numero === p.numero));
    assert.equal((await moverPedido(p.numero, "regresar", {}, jueves)).estado, "en_camino");
  });

  it("si se repite el envío actualiza el mismo pedido en lugar de duplicarlo", async () => {
    const intento = randomUUID();
    const todos = await Promise.all(Array.from({ length: 5 }, () => registrar({ intento })));
    assert.equal(new Set(todos.map((p) => p.numero)).size, 1);
    const otra = await registrar({ intento, renglones: [{ clave: "casa:hawaiana", cantidad: 1 }, { clave: "bebida:refresco", cantidad: 2 }], subtotal: 270 });
    assert.deepEqual([otra.numero, otra.subtotal, await cuantos()], [todos[0].numero, 270, 1]);
    // Si mientras tanto avanzó, no lo regresa.
    await moverPedido(otra.numero, "lista", {}, jueves);
    assert.deepEqual([(await registrar({ intento })).estado, (await registrar({ intento })).subtotal], ["listo", 270]);
  });

  it("se corrige sin moverlo de donde va", async () => {
    const p = await moverPedido((await registrar()).numero, "lista", {}, jueves);
    const c = await corregirPedido(p, registro({ entrega: "aqui", nombre: "Mesa 3", renglones: [{ clave: "otra:260:Mitad y mitad", cantidad: 1 }], subtotal: 260, pago: "tarjeta" }), jueves);
    assert.deepEqual([c.numero, c.estado, c.nombre, c.entrega, c.subtotal, c.pago, c.listaA], [p.numero, "listo", "Mesa 3", "aqui", 260, "tarjeta", p.listaA]);
  });

  it("a un apartado también se le cambia la hora", async () => {
    const [ocho, nueve] = ["20", "21"].map((h) => new Date(`2026-12-31T${h}:00:00-06:00`).toISOString());
    const p = await registrar({ para: ocho });
    const c = await corregirPedido(p, registro({ para: nueve }), jueves);
    assert.deepEqual([c.estado, c.para, c.listaA], ["aceptado", nueve, nueve]);
  });

  it("no corrige lo que mandó un cliente, lo entregado ni lo que otro equipo ya movió", async () => {
    const delCliente = await moverPedido((await crear()).numero, "aceptar", { minutos: 30 }, jueves);
    await assert.rejects(corregirPedido(delCliente, registro(), jueves), falla(409));
    const p = await registrar();
    const listo = await moverPedido(p.numero, "lista", {}, jueves);
    await assert.rejects(corregirPedido(p, registro(), jueves), falla(409));
    await assert.rejects(corregirPedido(await moverPedido(listo.numero, "entregar", {}, jueves), registro(), jueves), falla(409));
    assert.equal((await fila<{ subtotal: number }>("select subtotal from pedidos where id = $1", [delCliente.numero]))!.subtotal, 560);
  });

  it("a los 90 días también borra los datos de quien no dejó teléfono", async () => {
    const p = await registrar({ nombre: "Don Chuy", entrega: "domicilio", direccion: "Matamoros 87", envio: 40, nota: "Tocar fuerte" });
    await ejecutar("update pedidos set creado_en = now() - interval '91 days'");
    await ponerAlDia(Date.now() + 60 * 60_000);
    const f = await fila<Record<string, unknown>>("select nombre, direccion, nota, subtotal from pedidos where id = $1", [p.numero]);
    assert.deepEqual(f, { nombre: "Cliente", direccion: null, nota: null, subtotal: 220 });
  });
});

describe("mesas", () => {
  const pedir = (mesa: number | null, cambios: Partial<Registro> = {}, ahora = jueves) => {
    const { pedido, errores } = revisarRegistro(
      { intento: randomUUID(), renglones: [{ clave: "casa:hawaiana", cantidad: 1 }], subtotal: 220, entrega: "aqui", mesa, minutos: 20, pago: "efectivo", ...cambios },
      ahora,
    );
    assert.deepEqual(errores, undefined);
    return registrarPedido(pedido!, ahora);
  };
  const refrescos = { renglones: [{ clave: "bebida:refresco", cantidad: 2 }], subtotal: 50, entregado: true };
  const numeros = (l: { numero: number }[]) => l.map((p) => p.numero).sort((a, b) => a - b);

  it("cada cosa que piden va aparte a la cocina, y se cobra todo junto", async () => {
    const pizza = await pedir(3);
    const tomar = await pedir(3, refrescos);
    const otraMesa = await pedir(4);
    assert.deepEqual([pizza.mesa, pizza.estado, tomar.estado, tomar.cobradoEn], [3, "preparando", "entregado", null]);
    const cobrados = await cobrarMesa(3, "tarjeta", 270, jueves);
    assert.deepEqual(numeros(cobrados), [pizza.numero, tomar.numero]);
    for (const p of cobrados) assert.deepEqual([p.pago, p.cobradoEn], ["tarjeta", jueves.toISOString()]);
    // Si pagan antes de que salga, la cocina todavía lo ve.
    assert.equal((await moverPedido(pizza.numero, "lista", {}, jueves)).estado, "listo");
    assert.equal((await fila<{ n: number }>("select count(*) as n from pedidos where cobrado_en is null"))!.n, 1);
    assert.equal(otraMesa.cobradoEn, null);
  });

  it("no cobra otra cantidad que la que se vio, ni dos veces", async () => {
    await pedir(3);
    await assert.rejects(cobrarMesa(3, "efectivo", 200, jueves), falla(409));
    await pedir(3, refrescos);
    await assert.rejects(cobrarMesa(3, "efectivo", 220, jueves), falla(409));
    const intentos = await Promise.allSettled(Array.from({ length: 4 }, () => cobrarMesa(3, "efectivo", 270, jueves)));
    assert.equal(intentos.filter((r) => r.status === "fulfilled").length, 1);
    await assert.rejects(cobrarMesa(3, "efectivo", 0, jueves), falla(409));
    for (const [mesa, pago, total] of [[0, "efectivo", 1], [61, "efectivo", 1], ["3", "efectivo", 1], [3, "vales", 1], [3, "efectivo", "1"], [3, "efectivo", 1.5]]) await assert.rejects(cobrarMesa(mesa, pago, total, jueves), falla(400));
  });

  it("un cobro se deshace, si no han llegado otros a esa mesa", async () => {
    await pedir(3);
    const cobrados = numeros(await cobrarMesa(3, "efectivo", 220, jueves));
    const abiertos = await deshacerCobro(3, cobrados, jueves);
    assert.deepEqual([numeros(abiertos), abiertos[0].cobradoEn], [cobrados, null]);
    await cobrarMesa(3, "efectivo", 220, jueves);
    await pedir(3);
    await assert.rejects(deshacerCobro(3, cobrados, jueves), falla(409));
    await assert.rejects(deshacerCobro(4, cobrados, jueves), falla(409));
    for (const malos of [[], "101", [1.5], ["101"], null]) await assert.rejects(deshacerCobro(3, malos, jueves), falla(400));
    await assert.rejects(pasarAMesa(3, [Number.MAX_SAFE_INTEGER], jueves), falla(409));
  });

  it("se cambian de mesa, se juntan y se sienta a quien pidió en la página", async () => {
    const [a, b] = [await pedir(3), await pedir(5)];
    const web = await moverPedido((await crear({ entrega: "aqui" })).numero, "aceptar", { minutos: 30 }, jueves);
    assert.equal((await pasarAMesa(5, [a.numero], jueves))[0].mesa, 5);
    assert.equal((await pasarAMesa(5, [web.numero], jueves))[0].mesa, 5);
    assert.deepEqual(numeros(await cobrarMesa(5, "efectivo", 220 + 220 + 560, jueves)), numeros([a, b, web]));
    await assert.rejects(pasarAMesa(6, [a.numero], jueves), falla(409));
  });

  it("no sienta lo que es para llevar, lo que falta contestar ni lo que ya se comieron", async () => {
    const llevar = await pedir(null, { entrega: "llevar" });
    const nuevo = await crear({ entrega: "aqui" });
    const comido = await pedir(null, { entregado: true });
    for (const p of [llevar, nuevo, comido]) await assert.rejects(pasarAMesa(3, [p.numero], jueves), falla(409));
    await assert.rejects(pasarAMesa(undefined, [llevar.numero], jueves), falla(400));
    // Se puede deshacer: vuelve a quedar sin mesa.
    const suelto = await pedir(null);
    await pasarAMesa(3, [suelto.numero], jueves);
    assert.equal((await pasarAMesa(null, [suelto.numero], jueves))[0].mesa, null);
  });

  it("si se repite el envío no se duplica en la cuenta, aunque ya se haya servido o cobrado", async () => {
    const intento = randomUUID();
    const p = await pedir(3, { ...refrescos, intento });
    const otra = await pedir(3, { ...refrescos, intento, renglones: [{ clave: "bebida:refresco", cantidad: 3 }], subtotal: 75 });
    assert.deepEqual([otra.numero, otra.subtotal], [p.numero, 75]);
    await cobrarMesa(3, "efectivo", 75, jueves);
    const tarde = await pedir(3, { ...refrescos, intento });
    assert.deepEqual([tarde.numero, tarde.subtotal, tarde.cobradoEn], [p.numero, 75, jueves.toISOString()]);
  });

  it("lo servido se corrige o se quita mientras no paguen", async () => {
    const [a, b] = [await pedir(3, refrescos), await pedir(3, refrescos)];
    const { pedido } = revisarRegistro({ intento: a.intento, renglones: [{ clave: "bebida:refresco", cantidad: 1 }], subtotal: 25, entrega: "aqui", mesa: 9, minutos: 20, pago: "efectivo" }, jueves, a);
    const c = await corregirPedido(a, pedido!, jueves);
    // Corregir no lo cambia de mesa ni de estado.
    assert.deepEqual([c.subtotal, c.mesa, c.estado], [25, 3, "entregado"]);
    assert.equal((await moverPedido(b.numero, "cancelar", { motivo: "Se registró por error" }, jueves)).estado, "cancelado");
    // Si al final se lo llevan, deja de estar en la mesa.
    const { pedido: llevar } = revisarRegistro({ intento: randomUUID(), renglones: refrescos.renglones, subtotal: 50, entrega: "llevar", minutos: 20, pago: "efectivo" }, jueves);
    assert.equal((await corregirPedido(await pedir(3), llevar!, jueves)).mesa, null);
    await cobrarMesa(3, "efectivo", 25, jueves);
    await assert.rejects(corregirPedido(c, pedido!, jueves), falla(409));
    await assert.rejects(moverPedido(c.numero, "cancelar", { motivo: "Se registró por error" }, jueves), falla(409));
  });

  it("una cuenta que se quedó abierta no se cierra sola ni se pierde de vista", async () => {
    const [debe, pago] = [await pedir(3), await pedir(4)];
    await cobrarMesa(4, "efectivo", 220, jueves);
    await ejecutar("update pedidos set creado_en = now() - interval '1 day', actualizado_en = now() - interval '1 day', lista_a = now() - interval '1 day', cobrado_en = cobrado_en - interval '30 days'");
    await ponerAlDia(new Date("2035-01-01T12:00:00-06:00").getTime());
    await ejecutar("update pedidos set terminado_en = now() - interval '1 hour'");
    const [quedo, ...nadaMas] = await pedidosEnCurso();
    assert.deepEqual([quedo.numero, quedo.estado, quedo.cobradoEn, nadaMas], [debe.numero, "entregado", null, []]);
    assert.notEqual(pago.numero, debe.numero);
  });

  it("en Ajustes se dice cuántas hay", async () => {
    assert.equal((await ajustarTienda({ mesas: 8 }, jueves)).mesas, 8);
    assert.equal((await consultarTienda()).mesas, 8);
    for (const mesas of [-1, 61, 2.5, "8", null]) await assert.rejects(ajustarTienda({ mesas }, jueves), falla(400));
    assert.equal((await ajustarTienda({ mesas: 0 }, jueves)).mesas, 0);
  });
});

describe("días que se cambian en el panel", () => {
  const lunes = new Date("2026-12-28T12:00:00-06:00");
  const poner = async (dias: unknown, otros = {}) => (await ajustarTienda({ dias, ...otros }, lunes)).dias;
  beforeEach(() => ejecutar("update ajustes set dias = '{}', modo = 'horario', modo_hasta = null"));

  it("se bloquean y se vuelven a abrir, cada uno por su cuenta", async () => {
    assert.deepEqual(await poner({ "2026-12-31": "cerrado" }), { "2026-12-31": "cerrado" });
    assert.deepEqual(await poner({ "2027-01-04": { abre: 14, cierra: 22 } }), { "2026-12-31": "cerrado", "2027-01-04": { abre: 14, cierra: 22 } });
    // El 2 de enero es sábado: abrir a las 2 es lo de siempre y no hace falta guardarlo.
    assert.deepEqual(await poner({ "2027-01-02": "cerrado" }), { "2026-12-31": "cerrado", "2027-01-02": "cerrado", "2027-01-04": { abre: 14, cierra: 22 } });
    assert.deepEqual(await poner({ "2027-01-02": { abre: 14, cierra: 22 } }), { "2026-12-31": "cerrado", "2027-01-04": { abre: 14, cierra: 22 } });
    assert.deepEqual(await poner({ "2027-01-04": "cerrado" }), { "2026-12-31": "cerrado" });
    assert.deepEqual((await consultarTienda()).dias, { "2026-12-31": "cerrado" });
  });

  it("en un festivo guarda también que sí abren como siempre", async () => {
    assert.deepEqual(await poner({ "2026-12-31": { abre: 17, cierra: 22 } }), { "2026-12-31": { abre: 17, cierra: 22 } });
  });

  it("un festivo ya contestado puede volver a quedar por confirmar", async () => {
    const finDeAnio = new Date("2026-12-31T12:00:00-06:00");
    for (const respuesta of ["cerrado", { abre: 17, cierra: 22 }, { abre: 12, cierra: 18 }]) {
      await poner({ "2026-12-31": respuesta, "2027-01-04": { abre: 14, cierra: 22 } });
      assert.ok(!porConfirmar(await consultarTienda(), finDeAnio));
      assert.deepEqual(await poner({ "2026-12-31": null }), { "2027-01-04": { abre: 14, cierra: 22 } });
      assert.ok(porConfirmar(await consultarTienda(), finDeAnio));
    }
    // Un día en el que normalmente no hay servicio vuelve a quedar cerrado.
    assert.deepEqual(await poner({ "2027-01-04": null }), {});
  });

  it("dos equipos pueden cambiar días distintos al mismo tiempo", async () => {
    const fechas = Array.from({ length: 12 }, (_, i) => `2027-01-${String(7 + 7 * Math.floor(i / 4) + (i % 4)).padStart(2, "0")}`);
    await Promise.all(fechas.map((f) => poner({ [f]: "cerrado" })));
    assert.deepEqual(Object.keys((await consultarTienda()).dias).sort(), fechas);
  });

  it("junto con el modo, en un solo paso", async () => {
    await ajustarTienda({ modo: "cerrado" }, lunes);
    const t = await ajustarTienda({ dias: { "2026-12-28": { abre: 12, cierra: 23 } }, modo: "horario" }, lunes);
    assert.equal(t.modo, "horario");
    assert.equal(t.hasta, null);
    assert.deepEqual(t.dias, { "2026-12-28": { abre: 12, cierra: 23 } });
  });

  it("no acepta fechas ni horas que no existen", async () => {
    for (const dias of [
      { "2026-12-27": "cerrado" }, // Ya pasó.
      { "2028-03-02": "cerrado" }, // Falta demasiado.
      { "2027-02-30": "cerrado" },
      { "31/12/2026": "cerrado" },
      { "2026-12-31T00:00": "cerrado" },
      { __proto__x: "cerrado" },
      { "2026-12-31": false },
      { "2026-12-31": "abierto" },
      { "2026-12-31": { abre: 17 } },
      { "2026-12-31": { abre: 17, cierra: 17 } },
      { "2026-12-31": { abre: 22, cierra: 17 } },
      { "2026-12-31": { abre: 17.5, cierra: 22 } },
      { "2026-12-31": { abre: 3, cierra: 22 } },
      { "2026-12-31": { abre: 17, cierra: 24 } },
      { "2026-12-31": { abre: "17", cierra: "22" } },
      { "2026-12-31": "cerrado", "2026-02-31": "cerrado" },
      "cerrado",
      ["cerrado"],
      null,
    ])
      await assert.rejects(poner(dias), falla(400), JSON.stringify(dias));
    assert.deepEqual((await consultarTienda()).dias, {});
  });

  it("olvida los que ya pasaron", async () => {
    await ejecutar("update ajustes set dias = '{\"2026-12-25\": \"cerrado\", \"2026-12-28\": \"cerrado\", \"2026-12-31\": \"cerrado\"}'");
    // La limpieza corre a lo más cada diez minutos, contados desde la anterior.
    await ponerAlDia(new Date("2036-12-28T23:30:00-06:00").getTime());
    assert.deepEqual((await consultarTienda()).dias, {});
    await ejecutar("update ajustes set dias = '{\"2036-12-27\": \"cerrado\", \"2036-12-28\": \"cerrado\", \"2036-12-31\": {\"abre\": 17, \"cierra\": 22}}'");
    await ponerAlDia(new Date("2036-12-28T23:45:00-06:00").getTime());
    assert.deepEqual((await consultarTienda()).dias, { "2036-12-28": "cerrado", "2036-12-31": { abre: 17, cierra: 22 } });
  });
});

describe("acceso al panel", () => {
  it("cifra la contraseña y la reconoce", async () => {
    const guardada = await cifrarClave("tres palabras juntas");
    assert.ok(!guardada.includes("palabras"));
    assert.equal(await claveCorrecta("tres palabras juntas", guardada), true);
    assert.equal(await claveCorrecta("tres palabras", guardada), false);
    assert.equal(await claveCorrecta("", null), false);
  });

  it("el enlace sirve una vez, no vencido, y cierra las sesiones anteriores", async () => {
    const guardar = (token: string, vence: string) => ejecutar(`insert into enlaces (huella, vence_en) values ($1, now() + interval '${vence}')`, [huella(token)]);
    await guardar("bueno", "1 day");
    await guardar("vencido", "-1 minute");
    await ejecutar("insert into sesiones (huella, equipo, vence_en) values ('vieja', 'x', now() + interval '1 day')");
    assert.equal(await estrenarClave("vencido", "tres palabras juntas"), false);
    assert.equal(await estrenarClave("inventado", "tres palabras juntas"), false);
    assert.equal(await claveGuardada(), null);
    const usos = await Promise.all([estrenarClave("bueno", "tres palabras juntas"), estrenarClave("bueno", "otra cosa distinta")]);
    assert.deepEqual(usos.sort(), [false, true]);
    assert.equal(await enlaceVigente("bueno"), false);
    assert.equal((await filas("select 1 from sesiones")).length, 0);
    await ejecutar("update ajustes set clave = null");
  });

  it("cuenta los intentos sin guardar quién fue", async () => {
    await anotarIntento("entrar", "203.0.113.9");
    await anotarIntento("entrar", "203.0.113.9");
    assert.equal(await intentosDe("entrar", "203.0.113.9", 60), 2);
    assert.equal(await intentosDe("entrar", "203.0.113.8", 60), 0);
    assert.ok(!JSON.stringify(await filas("select * from intentos")).includes("203.0.113"));
  });

  it("un pedido aceptado deja de contar contra los demás que usan la misma conexión", async () => {
    const [uno, dos] = [await crear(), await crear()];
    for (const p of [uno, dos]) await anotarIntento("pedido", "203.0.113.9", p.numero);
    await moverPedido(uno.numero, "aceptar", { minutos: 30 }, new Date());
    assert.equal(await intentosDe("pedido", "203.0.113.9", 60), 1);
    await moverPedido(dos.numero, "cancelar", { motivo: "Es una broma" }, new Date());
    assert.equal(await intentosDe("pedido", "203.0.113.9", 60), 1);
  });
});

describe("avisos", () => {
  const navegador = () => {
    const llave = createECDH("prime256v1");
    const p256dh = llave.generateKeys("base64url");
    const auth = randomBytes(16).toString("base64url");
    return { llave, auth, suscripcion: { endpoint: `https://fcm.googleapis.com/fcm/send/${randomUUID()}`, keys: { p256dh, auth } } };
  };

  /** Descifra como lo haría el navegador (RFC 8291). */
  function descifrar(cuerpo: Buffer, { llave, auth }: ReturnType<typeof navegador>) {
    const hkdf = (sal: Buffer, ikm: Buffer, info: Buffer, largo: number) => {
      const prk = createHmac("sha256", sal).update(ikm).digest();
      return createHmac("sha256", prk).update(Buffer.concat([info, Buffer.from([1])])).digest().subarray(0, largo);
    };
    const sal = cuerpo.subarray(0, 16);
    const suya = cuerpo.subarray(21, 21 + cuerpo[20]);
    const cifrado = cuerpo.subarray(21 + cuerpo[20]);
    const ikm = hkdf(Buffer.from(auth, "base64url"), llave.computeSecret(suya), Buffer.concat([Buffer.from("WebPush: info\0"), llave.getPublicKey(), suya]), 32);
    const d = createDecipheriv("aes-128-gcm", hkdf(sal, ikm, Buffer.from("Content-Encoding: aes128gcm\0"), 16), hkdf(sal, ikm, Buffer.from("Content-Encoding: nonce\0"), 12));
    d.setAuthTag(cifrado.subarray(-16));
    const claro = Buffer.concat([d.update(cifrado.subarray(0, -16)), d.final()]);
    return JSON.parse(claro.subarray(0, claro.lastIndexOf(2)).toString());
  }

  const conFetch = async (estado: number, hacer: () => Promise<unknown>) => {
    const original = globalThis.fetch;
    const enviados: { url: string; cuerpo: Buffer; cabeceras: Record<string, string> }[] = [];
    globalThis.fetch = (async (url: string, o: RequestInit) => {
      enviados.push({ url, cuerpo: Buffer.from(o.body as Uint8Array), cabeceras: o.headers as Record<string, string> });
      return new Response(null, { status: estado });
    }) as typeof fetch;
    try {
      await hacer();
    } finally {
      globalThis.fetch = original;
    }
    return enviados;
  };
  const aviso = { titulo: "Pedido nuevo de $560, a domicilio", texto: "Ana: 2 Ragazza.", url: "/panel", etiqueta: "pedido-101" };
  const sesion = async (id: string) => {
    await ejecutar("insert into sesiones (huella, equipo, vence_en) values ($1, 'iPhone', now() + interval '1 day')", [id]);
    return id;
  };

  it("dice para qué día es y no repite el punto de «p.m.»", async () => {
    // El espacio de "8 p.m." es de los que no se parten.
    const dice = (texto: string, esperado: string) => assert.equal(texto.replaceAll("\u00a0", " "), esperado);
    const lunes = new Date("2026-12-28T10:00:00-06:00");
    const p = await crear({ para: "2026-12-31T20:00:00-06:00" });
    dice(avisoDePedido(p, 0, lunes).texto, "Ana: 2 Ragazza, para el jueves 31 de diciembre a las 8 p.m.");
    dice(avisoDePedido(p, 2, jueves).texto, "Hizo su pedido hace 2 minutos: $560, para llevar, para las 8 p.m.");
    const aceptado = await moverPedido(p.numero, "aceptar", {}, lunes);
    dice(avisoParaCliente(aceptado, "aceptar", lunes)!.texto, "Estará listo el jueves 31 de diciembre a las 8 p.m. Son $560.");
    dice(avisoParaCliente(aceptado, "aceptar", jueves)!.texto, "Estará listo a las 8 p.m. Son $560.");
    dice(avisoParaCliente(aceptado, "hora", jueves)!.texto, "Ahora estará listo a las 8 p.m.");
    dice(avisoDePedido(await crear()).texto, "Ana: 2 Ragazza.");
  });

  it("solo acepta los servicios de los navegadores", () => {
    const { suscripcion } = navegador();
    assert.ok(suscripcionValida(suscripcion));
    for (const endpoint of ["https://web.push.apple.com/abc", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://wns2-by3p.notify.windows.com/w/?token=x"]) assert.ok(suscripcionValida({ ...suscripcion, endpoint }), endpoint);
    for (const endpoint of ["http://fcm.googleapis.com/x", "https://localhost/x", "https://169.254.169.254/latest", "https://fcm.googleapis.com.malo.com/x", "https://malo.com/fcm.googleapis.com", "https://fcm.googleapis.com:8443/x", "https://xpush.apple.com/x", "x", null])
      assert.throws(() => suscripcionValida({ ...suscripcion, endpoint }), falla(400), String(endpoint));
    assert.throws(() => suscripcionValida({ ...suscripcion, keys: { p256dh: "corta", auth: "corta" } }), falla(400));
  });

  it("llega cifrado, firmado y legible a cada equipo del panel", async () => {
    const [uno, dos] = [navegador(), navegador()];
    await suscribirPanel(await sesion("a"), uno.suscripcion);
    await suscribirPanel(await sesion("b"), dos.suscripcion);
    const enviados = await conFetch(201, () => avisarPanel(aviso));
    assert.equal(enviados.length, 2);
    const deUno = enviados.find((e) => e.url === uno.suscripcion.endpoint)!;
    assert.deepEqual(descifrar(deUno.cuerpo, uno), aviso);
    assert.ok(!deUno.cuerpo.includes("Ragazza"));
    assert.match(deUno.cabeceras.Authorization, new RegExp(`^vapid t=.+, k=${await llavePublica()}$`));
    assert.equal(deUno.cabeceras.Urgency, "high");
  });

  it("la llave se crea una sola vez", async () => {
    assert.equal(new Set(await Promise.all([llavePublica(), llavePublica(), llavePublica()])).size, 1);
  });

  it("deja de escribirle a un navegador dado de baja, pero no por una falla pasajera", async () => {
    await suscribirPanel(await sesion("a"), navegador().suscripcion);
    await conFetch(500, () => avisarPanel(aviso));
    assert.equal((await conFetch(410, () => avisarPanel(aviso))).length, 1);
    assert.equal((await conFetch(201, () => avisarPanel(aviso))).length, 0);
    assert.equal((await equipos("a"))[0].avisos, false);
  });

  it("no acepta otra vez una dirección dada de baja: el navegador tiene que pedir una nueva", async () => {
    const [vieja, nueva] = [navegador(), navegador()];
    const p = await crear();
    await suscribirPanel(await sesion("a"), vieja.suscripcion);
    await suscribirCliente(p.numero, vieja.suscripcion);
    await conFetch(410, () => avisarPanel(aviso));
    await assert.rejects(suscribirPanel("a", vieja.suscripcion), falla(410));
    await assert.rejects(suscribirCliente(p.numero, vieja.suscripcion), falla(410));
    await suscribirPanel("a", nueva.suscripcion);
    const enviados = await conFetch(201, () => avisarPanel(aviso));
    assert.deepEqual(enviados.map((e) => e.url), [nueva.suscripcion.endpoint]);
  });

  it("el mismo navegador puede ser panel y cliente, y cada quien recibe lo suyo", async () => {
    const { suscripcion } = navegador();
    const p = await crear();
    const otro = await crear();
    await suscribirPanel(await sesion("a"), suscripcion);
    await suscribirPanel("a", suscripcion);
    await suscribirCliente(p.numero, suscripcion);
    await suscribirCliente(p.numero, suscripcion);
    assert.equal((await conFetch(201, () => avisarPanel(aviso))).length, 1);
    assert.equal((await conFetch(201, () => avisarCliente(p.numero, aviso))).length, 1);
    assert.equal((await conFetch(201, () => avisarCliente(otro.numero, aviso))).length, 0);
  });

  it("al cerrar la sesión deja de avisar", async () => {
    await suscribirPanel(await sesion("a"), navegador().suscripcion);
    await ejecutar("delete from sesiones where huella = 'a'");
    assert.equal((await conFetch(201, () => avisarPanel(aviso))).length, 0);
  });
});
