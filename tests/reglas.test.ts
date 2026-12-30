import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { articulo, articuloLibre, claveArmada, claveLibre, ingredientesDe, resumenDe, totalDe, vaALaCocina, type Renglon } from "@/lib/carta";
import { pizzas } from "@/lib/datos";
import { alHacer, sePuedeCorregir, type Accion, type EstadoPedido, type PedidoPanel } from "@/lib/estados";
import { festivoDe } from "@/lib/festivos";
import horneadas from "@/lib/horneadas.json";
import { avisosDelHorario, claveDeDia, cuandoEs, deHoraAHora, diaDe, estadoEn, horaDe, momento, porConfirmar } from "@/lib/horario";
import { billetesPara, comoVa, cuentasDe, llegaron, mesasQueHay, quienEs, totalDeCuenta, ventasDe } from "@/lib/mesas";
import { revisar, revisarRegistro, sumar, telefonoLimpio, type Registro, type Solicitud } from "@/lib/solicitud";
import { disponibilidad, horasParaApartar, horaValida, porQueNo, tiendaApagada, vencimiento, type Tienda } from "@/lib/tienda";

/** Una fecha con la hora que marca el reloj en Tapalpa. */
const tapalpa = (texto: string) => new Date(`${texto}:00-06:00`);
const tienda: Tienda = { ...tiendaApagada, lista: true };
/** Compara lo que se lee, sin fijarse en que el espacio de "8 p.m." es de los que no se parten. */
const dice = (texto: string, esperado: string) => assert.equal(texto.replaceAll("\u00a0", " "), esperado);
const horas = (t: Tienda, ahora: Date) => {
  const d = disponibilidad(t, ahora);
  assert.ok(d.recibe);
  return d.horas.map((h) => horaDe(h).replaceAll("\u00a0", " "));
};

// En 2026, el 28 de diciembre es lunes y el 31 es jueves.
const lunes = tapalpa("2026-12-28T12:00");
const juevesAntes = tapalpa("2026-12-31T10:00");
const juevesAbierto = tapalpa("2026-12-31T19:07");
const juevesTarde = tapalpa("2026-12-31T21:50");

describe("precios", () => {
  it("cobra las pizzas de la casa y las bebidas como dice el menú", () => {
    assert.equal(articulo("casa:ragazza")?.precio, 280);
    assert.equal(articulo("bebida:refresco-familiar")?.precio, 60);
  });
  it("cobra las armadas por ingrediente y suma el queso", () => {
    assert.equal(articulo("armada:pepperoni")?.precio, 200);
    assert.equal(articulo("armada:pepperoni+salami+cebolla")?.precio, 240);
    assert.equal(articulo("armada:pepperoni+salami+cebolla:queso")?.precio, 270);
  });
  it("reconoce una pizza de la casa aunque se arme a mano", () => {
    for (const p of pizzas) {
      assert.equal(articulo(`armada:${[...p.lleva].reverse().join("+")}`)?.precio, p.precio);
      assert.equal(claveArmada([...p.lleva].reverse(), false), `casa:${p.id}`);
      assert.equal(articulo(claveArmada(p.lleva, true))?.precio, p.precio + 30);
    }
  });
  it("rechaza lo que no existe o viene alterado", () => {
    for (const clave of ["", "casa:", "casa:x", "casa:ragazza:queso", "bebida:x", "armada:", "armada:oro", "armada:jamon+jamon", "armada:jamon:gratis", "armada:jamon:queso:x", "otra:cosa", "casa:constructor"])
      assert.equal(articulo(clave), null, clave);
  });
  it("resume un pedido", () => {
    assert.equal(resumenDe([{ ...articulo("casa:ragazza")!, cantidad: 2 }, { ...articulo("bebida:refresco")!, cantidad: 1 }]), "2 Ragazza y 1 Refresco");
  });
});

describe("fotos del menú", () => {
  it("llevan lo mismo que la receta (si no, falta correr «npm run hornear»)", () => {
    assert.deepEqual(horneadas, Object.fromEntries(pizzas.map((p) => [p.id, p.lleva])));
  });
});

describe("horario", () => {
  it("dice la hora y el día como se dicen en Tapalpa", () => {
    dice(horaDe(tapalpa("2026-12-31T20:15")), "8:15 p.m.");
    dice(horaDe(tapalpa("2026-12-31T00:05")), "12:05 a.m.");
    dice(horaDe(tapalpa("2026-12-31T12:00")), "12 p.m.");
    assert.equal(diaDe(juevesAntes, lunes), "el jueves 31 de diciembre");
    assert.equal(diaDe(tapalpa("2026-12-29T00:10"), tapalpa("2026-12-28T23:50")), "mañana");
    dice(cuandoEs(tapalpa("2026-12-28T13:00"), lunes), "la 1 p.m.");
    dice(cuandoEs(tapalpa("2026-12-29T01:05"), lunes), "mañana a la 1:05 a.m.");
    dice(cuandoEs(tapalpa("2026-12-28T12:10"), lunes), "las 12:10 p.m.");
    dice(deHoraAHora({ abre: 17, cierra: 22 }), "de 5 a 10 p.m.");
    dice(deHoraAHora({ abre: 11, cierra: 18 }), "de 11 a.m. a 6 p.m.");
    dice(deHoraAHora({ abre: 12, cierra: 20 }), "de 12 a 8 p.m.");
    // A las 11 de la noche en Tapalpa ya es otro día en UTC.
    assert.equal(claveDeDia(tapalpa("2026-12-31T23:30")), "2026-12-31");
  });
  it("sabe si está abierto", () => {
    dice(estadoEn(tienda, lunes).texto, "Cerrado. Abre el jueves a las 5 p.m.");
    dice(estadoEn(tienda, juevesAntes).texto, "Hoy abre a las 5 p.m.");
    dice(estadoEn(tienda, juevesAbierto).texto, "Abierto hasta las 10 p.m.");
    dice(estadoEn(tienda, tapalpa("2026-12-31T22:00")).texto, "Cerrado. Abre mañana a las 5 p.m.");
  });
  it("obedece lo que se decida en el panel, hasta que venza", () => {
    const abierto = { ...tienda, modo: "abierto" as const, hasta: vencimiento("abierto", null, lunes)!.toISOString() };
    dice(estadoEn(abierto, lunes).texto, "Abierto hasta las 10 p.m.");
    dice(estadoEn(abierto, tapalpa("2026-12-28T22:01")).texto, "Cerrado. Abre el jueves a las 5 p.m.");
    const cerrado = { ...tienda, modo: "cerrado" as const, hasta: vencimiento("cerrado", null, juevesAntes)!.toISOString() };
    dice(estadoEn(cerrado, juevesAbierto).texto, "Cerrado. Abre mañana a las 5 p.m.");
    dice(estadoEn(cerrado, tapalpa("2027-01-01T18:00")).texto, "Abierto hasta las 10 p.m.");
    // Vence a medianoche: si mañana abren, desde temprano ya se puede pedir.
    assert.equal(disponibilidad(cerrado, tapalpa("2026-12-31T23:59")).recibe, false);
    assert.equal(disponibilidad(cerrado, tapalpa("2027-01-01T00:00")).recibe, true);
  });
});

describe("días distintos a los de siempre", () => {
  const con = (dias: Tienda["dias"]): Tienda => ({ ...tienda, dias });

  it("un día bloqueado no abre y se salta al siguiente", () => {
    const t = con({ "2026-12-31": "cerrado", "2027-01-01": "cerrado" });
    dice(estadoEn(t, juevesAbierto).texto, "Cerrado. Abre el sábado a las 2 p.m.");
    dice(estadoEn(t, tapalpa("2027-01-01T18:00")).texto, "Cerrado. Abre mañana a las 2 p.m.");
  });
  it("un día habilitado abre aunque normalmente no toque", () => {
    const t = con({ "2026-12-28": { abre: 11, cierra: 18 } });
    dice(estadoEn(t, tapalpa("2026-12-28T10:00")).texto, "Hoy abre a las 11 a.m.");
    dice(estadoEn(t, lunes).texto, "Abierto hasta las 6 p.m.");
    dice(estadoEn(t, tapalpa("2026-12-28T18:00")).texto, "Cerrado. Abre el jueves a las 5 p.m.");
  });
  it("si faltan siete días o más, dice la fecha completa", () => {
    const vacaciones = Object.fromEntries(["2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"].map((d) => [d, "cerrado" as const]));
    dice(estadoEn(con(vacaciones), lunes).texto, "Cerrado. Abre el jueves 7 de enero a las 5 p.m.");
    const siempre = Object.fromEntries(Array.from({ length: 366 }, (_, i) => [claveDeDia(new Date(lunes.getTime() + i * 86_400_000)), "cerrado" as const]));
    dice(estadoEn(con(siempre), lunes).texto, "Cerrado");
    dice(porQueNo("cerrado", con(siempre), lunes), "Está cerrado por ahora.");
  });
  it("lo que se pone a mano vale más que el calendario, solo ese día", () => {
    const t = { ...con({ "2026-12-31": "cerrado" }), modo: "abierto" as const, hasta: vencimiento("abierto", null, juevesAbierto)!.toISOString() };
    dice(estadoEn(t, juevesAbierto).texto, "Abierto hasta las 10 p.m.");
  });
  it("pregunta por los festivos en los que tocaría abrir, hasta que se decida", () => {
    assert.ok(porConfirmar(tienda, juevesAntes));
    assert.ok(!porConfirmar(tienda, lunes));
    assert.ok(!porConfirmar(con({ "2026-12-31": "cerrado" }), juevesAntes));
    assert.ok(!porConfirmar(con({ "2026-12-31": { abre: 17, cierra: 22 } }), juevesAntes));
    // La Navidad de 2028 y los puentes caen en lunes: de todos modos no abren.
    for (const dia of ["2028-12-25", "2027-02-01", "2027-03-15", "2027-11-15"]) assert.ok(festivoDe(dia) && !porConfirmar(tienda, tapalpa(`${dia}T12:00`)), dia);
    for (const dia of ["2027-03-25", "2027-03-26", "2027-05-01", "2027-06-06", "2027-09-16", "2027-12-12"]) assert.ok(porConfirmar(tienda, tapalpa(`${dia}T12:00`)), dia);
    // Si deciden abrir en un puente, la página lo anuncia como cualquier otro día.
    dice(avisosDelHorario(con({ "2027-02-01": { abre: 14, cierra: 22 } }), tapalpa("2027-01-25T12:00")).join(), "El lunes 1 de febrero abrimos de 2 a 10 p.m.");
  });
  it("conoce los festivos de cada año, también los que se mueven", () => {
    const de = (anio: number) =>
      Array.from({ length: 366 }, (_, i) => claveDeDia(momento(tapalpa(`${anio}-01-01T12:00`), i, 12 * 60)))
        .filter((d) => d.startsWith(`${anio}-`) && festivoDe(d))
        .map((d) => `${d.slice(5)} ${festivoDe(d)}`);
    assert.deepEqual(de(2027), [
      "01-01 Año Nuevo",
      "02-01 Puente de la Constitución",
      "03-15 Puente de Benito Juárez",
      "03-25 Jueves Santo",
      "03-26 Viernes Santo",
      "05-01 Día del Trabajo",
      "06-06 Elecciones",
      "09-16 Independencia",
      "11-15 Puente de la Revolución",
      "12-12 Virgen de Guadalupe",
      "12-24 Nochebuena",
      "12-25 Navidad",
      "12-31 Fin de año",
    ]);
    // Las elecciones federales son cada tres años.
    assert.deepEqual([2028, 2029, 2030, 2031].map((a) => de(a).length), [12, 12, 13, 12]);
    const mueven = { "2026-02-02": "Puente de la Constitución", "2026-03-16": "Puente de Benito Juárez", "2026-11-16": "Puente de la Revolución", "2028-11-20": "Puente de la Revolución", "2030-06-02": "Elecciones" };
    for (const [dia, nombre] of Object.entries(mueven)) assert.equal(festivoDe(dia), nombre);
    // El Viernes Santo de cada año, dos días antes de Pascua.
    for (const dia of ["2024-03-29", "2025-04-18", "2026-04-03", "2027-03-26", "2028-04-14", "2029-03-30", "2030-04-19", "2031-04-11", "2032-03-26", "2038-04-23"]) assert.equal(festivoDe(dia), "Viernes Santo", dia);
  });
  it("cuenta lo que cambia en los próximos días", () => {
    const cuenta = (t: Tienda, ahora: Date, esperado: string[]) => dice(avisosDelHorario(t, ahora).join("\n"), esperado.join("\n"));
    cuenta(tienda, lunes, []);
    cuenta(con({ "2026-12-31": "cerrado", "2027-01-01": "cerrado", "2027-01-04": { abre: 14, cierra: 22 } }), lunes, [
      "El jueves 31 de diciembre y el viernes 1 de enero no abrimos.",
      "El lunes 4 de enero abrimos de 2 a 10 p.m.",
    ]);
    cuenta(con({ "2026-12-29": { abre: 17, cierra: 22 }, "2026-12-31": "cerrado" }), lunes, ["Mañana abrimos de 5 a 10 p.m.", "El jueves 31 de diciembre no abrimos."]);
    // Unas vacaciones se dicen completas aunque terminen después de dos semanas.
    const vacaciones = Object.fromEntries(["07", "08", "09", "10", "14", "15", "16", "17"].map((d) => [`2027-01-${d}`, "cerrado" as const]));
    cuenta(con(vacaciones), lunes, ["Del jueves 7 de enero al domingo 17 de enero no abrimos."]);
    cuenta(con(vacaciones), tapalpa("2027-01-06T12:00"), ["De mañana al domingo 17 de enero no abrimos."]);
    // Hoy también cuenta, y se junta con lo que sigue.
    const puente = con({ "2026-12-31": "cerrado", "2027-01-01": "cerrado" });
    cuenta(puente, juevesAntes, ["Hoy y mañana no abrimos."]);
    cuenta({ ...puente, dias: { ...puente.dias, "2027-01-02": "cerrado" } }, juevesAntes, ["De hoy al sábado 2 de enero no abrimos."]);
    cuenta({ ...puente, modo: "abierto", hasta: vencimiento("abierto", null, juevesAntes)!.toISOString() }, juevesAntes, ["Hoy sí estamos. Abierto hasta las 10 p.m.", "Mañana no abrimos."]);
    cuenta({ ...tienda, modo: "cerrado", hasta: vencimiento("cerrado", null, juevesAntes)!.toISOString() }, juevesAntes, ["Hoy no abrimos."]);
    cuenta(tienda, juevesAntes, ["Hoy es día festivo y el horario puede cambiar. Llama antes de venir."]);
    // Lo de dentro de un mes todavía no.
    cuenta(con({ "2027-02-05": "cerrado" }), lunes, []);
  });
});

describe("cuándo se puede pedir", () => {
  it("un día cerrado no se puede pedir, ni para otro día", () => {
    assert.deepEqual(disponibilidad(tienda, lunes), { recibe: false, motivo: "cerrado" });
    dice(porQueNo("cerrado", tienda, lunes), "Está cerrado. Abrimos el jueves a las 5 p.m. Ese día puedes pedir aquí desde temprano.");
    assert.ok(!horaValida(tienda, tapalpa("2026-12-31T20:00"), lunes));
    assert.deepEqual(disponibilidad({ ...tienda, dias: { "2026-12-31": "cerrado" } }, juevesAbierto), { recibe: false, motivo: "cerrado" });
    // Aunque haya una pausa puesta, la razón es que está cerrado.
    assert.deepEqual(disponibilidad({ ...tienda, modo: "pausa" }, lunes), { recibe: false, motivo: "cerrado" });
  });
  it("el día que abren se puede pedir desde temprano, para ese mismo día", () => {
    const d = disponibilidad(tienda, juevesAntes);
    assert.ok(d.recibe && !d.inmediato);
    assert.deepEqual([...new Set(d.horas.map((h) => diaDe(h, juevesAntes)))], ["hoy"]);
    dice(horaDe(d.horas[0]), "5:30 p.m.");
    dice(horaDe(d.horas.at(-1)!), "9:45 p.m.");
    assert.ok(disponibilidad(tienda, tapalpa("2026-12-31T00:00")).recibe);
  });
  it("después de cerrar ya no, aunque mañana abran", () => {
    assert.ok(disponibilidad(tienda, tapalpa("2026-12-31T21:59")).recibe);
    assert.deepEqual(disponibilidad(tienda, tapalpa("2026-12-31T22:00")), { recibe: false, motivo: "cerrado" });
    assert.deepEqual(disponibilidad(tienda, tapalpa("2026-12-31T23:59")), { recibe: false, motivo: "cerrado" });
  });
  it("abierto: de inmediato o desde media hora después, en cuartos de hora", () => {
    const d = disponibilidad(tienda, juevesAbierto);
    assert.ok(d.recibe && d.inmediato);
    assert.deepEqual(horas(tienda, juevesAbierto).slice(0, 2), ["7:45 p.m.", "8 p.m."]);
  });
  it("a punto de cerrar ya no ofrece horas, pero sí de inmediato", () => {
    const d = disponibilidad(tienda, juevesTarde);
    assert.ok(d.recibe && d.inmediato);
    assert.equal(d.horas.length, 0);
  });
  it("en pausa o sin dueño no recibe", () => {
    assert.deepEqual(disponibilidad(tiendaApagada, juevesAbierto), { recibe: false, motivo: "apagada" });
    const pausa = { ...tienda, modo: "pausa" as const, hasta: vencimiento("pausa", 30, juevesAbierto)!.toISOString() };
    assert.equal(disponibilidad(pausa, juevesAbierto).recibe, false);
    assert.equal(disponibilidad(pausa, tapalpa("2026-12-31T19:38")).recibe, true);
    assert.equal(disponibilidad({ ...tienda, modo: "pausa" }, tapalpa("2027-03-04T18:00")).recibe, false);
  });
  it("le tiene paciencia a quien se tardó en llenar sus datos", () => {
    const hora = tapalpa("2026-12-31T19:45");
    assert.ok(horaValida(tienda, hora, juevesAbierto));
    assert.ok(horaValida(tienda, hora, tapalpa("2026-12-31T19:25")));
    assert.ok(!horaValida(tienda, hora, tapalpa("2026-12-31T19:40")));
    assert.ok(!horaValida(tienda, tapalpa("2026-12-31T20:07"), juevesAbierto));
    assert.ok(!horaValida(tienda, tapalpa("2026-12-30T20:00"), lunes));
  });
});

describe("datos del cliente", () => {
  const buena: Solicitud = {
    intento: "3f1c2c0e-6a53-4a2b-9a59-0a6f7c9d1e11",
    renglones: [{ clave: "casa:ragazza", cantidad: 1 }],
    subtotal: 280,
    entrega: "domicilio",
    para: null,
    nombre: "  Ana   López ",
    telefono: "+52 1 343 111 2233",
    direccion: "Hidalgo 12",
    referencias: "",
    ubicacion: { lat: 19.94, lng: -103.75 },
    pago: "efectivo",
    pagaCon: 500,
    nota: "Sin\u202e cebolla\n\npor favor",
  };
  const errores = (cambios: object, t = tienda, ahora = juevesAbierto) => Object.keys(revisar({ ...buena, ...cambios }, t, ahora).errores ?? {});

  it("acepta y limpia un pedido correcto", () => {
    const { pedido } = revisar(buena, tienda, juevesAbierto);
    assert.equal(pedido?.nombre, "Ana López");
    assert.equal(pedido?.telefono, "3431112233");
    assert.equal(pedido?.nota, "Sin cebolla por favor");
    assert.equal(pedido?.subtotal, 280);
  });
  it("señala cada dato que falta", () => {
    assert.deepEqual(errores({ nombre: " " }), ["nombre"]);
    assert.deepEqual(errores({ telefono: "343 688" }), ["telefono"]);
    assert.deepEqual(errores({ direccion: "x" }), ["direccion"]);
    assert.deepEqual(errores({ direccion: "", entrega: "llevar" }), []);
    assert.deepEqual(errores({ pagaCon: 100 }), ["pagaCon"]);
    assert.deepEqual(errores({ pago: "tarjeta" }), ["pago"]);
    assert.deepEqual(errores({ entrega: "dron" }), ["entrega"]);
    assert.deepEqual(errores({}, { ...tienda, domicilio: false }), ["entrega"]);
    assert.deepEqual(errores({ para: null }, tienda, juevesAntes), ["para"]);
    assert.deepEqual(errores({ para: "ayer" }), ["para"]);
  });
  it("no se fía del precio, la cantidad ni la forma de lo que recibe", () => {
    for (const cambios of [
      { subtotal: 1 },
      { renglones: [] },
      { renglones: "todo" },
      { renglones: [null] },
      { renglones: [{ clave: "casa:ragazza", cantidad: 0.5 }] },
      { renglones: [{ clave: "casa:ragazza", cantidad: -1 }] },
      { renglones: [{ clave: "casa:ragazza", cantidad: 21 }] },
      { renglones: [1, 2, 3].map(() => ({ clave: "casa:ragazza", cantidad: 20 })), subtotal: 16800 },
      { intento: "1" },
    ])
      assert.deepEqual(errores({ pagaCon: null, ...cambios }), ["pedido"], JSON.stringify(cambios));
    for (const basura of [null, undefined, 3, "x", []]) assert.ok(revisar(basura, tienda, juevesAbierto).errores);
  });
  it("entiende teléfonos escritos de varias formas", () => {
    assert.equal(telefonoLimpio("(343) 688-0161"), "3436880161");
    assert.equal(telefonoLimpio("52 343 688 0161"), "3436880161");
    assert.equal(telefonoLimpio("+1 415 555 0100"), "+14155550100");
    assert.equal(telefonoLimpio("12345"), null);
    assert.equal(telefonoLimpio(""), null);
  });
});

describe("lo que registra la pizzería", () => {
  const minimo: Registro = {
    intento: "3f1c2c0e-6a53-4a2b-9a59-0a6f7c9d1e11",
    renglones: [{ clave: "casa:hawaiana", cantidad: 1 }],
    subtotal: 220,
    entrega: "llevar",
    para: null,
    minutos: 20,
    entregado: false,
    nombre: "",
    telefono: "",
    direccion: "",
    referencias: "",
    envio: null,
    pago: "efectivo",
    pagaCon: null,
    nota: "",
  };
  const registrar = (cambios: object = {}, ahora = juevesAbierto, antes?: Parameters<typeof revisarRegistro>[2]) => revisarRegistro({ ...minimo, ...cambios }, ahora, antes);
  const errores = (cambios: object, ahora?: Date) => Object.keys(registrar(cambios, ahora).errores ?? {});
  const envio = { entrega: "domicilio", direccion: "Hidalgo 12", envio: 40 };

  it("basta con lo que pidió: lo demás es opcional", () => {
    const { pedido } = registrar();
    assert.equal(pedido?.nombre, "Mostrador");
    assert.equal(pedido?.telefono, null);
    assert.equal(pedido?.envio, 0);
    // 7:07 más 20 minutos, redondeado hacia arriba a cada cinco.
    assert.deepEqual(pedido?.listaA, tapalpa("2026-12-31T19:30"));
  });
  it("se puede aunque la página esté cerrada", () => {
    assert.equal(disponibilidad(tienda, lunes).recibe, false);
    assert.deepEqual(errores({}, lunes), []);
  });
  it("señala lo que no se entiende", () => {
    assert.deepEqual(errores({ telefono: "343 688" }), ["telefono"]);
    assert.deepEqual(errores({ entrega: "dron" }), ["entrega"]);
    assert.deepEqual(errores({ pago: "vales" }), ["pago"]);
    assert.deepEqual(errores({ minutos: 0 }), ["para"]);
    assert.deepEqual(errores({ entrega: "domicilio" }), ["direccion", "envio"]);
    assert.deepEqual(errores({ ...envio, envio: -5 }), ["envio"]);
    assert.deepEqual(errores({ ...envio, envio: 0 }), []);
    assert.deepEqual(errores({ ...envio, pagaCon: 250 }), ["pagaCon"]);
    assert.deepEqual(errores({ ...envio, pagaCon: 260 }), []);
    assert.deepEqual(errores({ renglones: [] }), ["pedido"]);
    assert.deepEqual(errores({ subtotal: 200 }), ["pedido"]);
    assert.deepEqual(errores({ renglones: [{ clave: "casa:hawaiana", cantidad: 100 }], subtotal: 22000 }), ["pedido"]);
    for (const basura of [null, undefined, 3, "x", []]) assert.ok(revisarRegistro(basura, lunes).errores);
  });
  it("acepta encargos más grandes que los de la página", () => {
    assert.deepEqual(errores({ renglones: [{ clave: "casa:hawaiana", cantidad: 60 }], subtotal: 13200 }), []);
  });
  it("aparta para más tarde u otro día, pero no para una hora que ya pasó", () => {
    const { pedido } = registrar({ para: tapalpa("2027-01-02T20:00").toISOString() });
    assert.deepEqual(pedido?.listaA, tapalpa("2027-01-02T20:00"));
    const pasada = tapalpa("2026-12-31T18:00");
    assert.deepEqual(errores({ para: pasada.toISOString() }), ["para"]);
    assert.deepEqual(errores({ para: tapalpa("2027-12-31T18:00").toISOString() }), ["para"]);
    assert.deepEqual(errores({ para: "luego" }), ["para"]);
    // Al corregir otra cosa de un pedido atrasado, su hora se respeta.
    assert.ok(registrar({ para: pasada.toISOString() }, juevesAbierto, { para: pasada.toISOString(), renglones: [] }).pedido);
  });
  it("lo que ya se entregó solo se apunta", () => {
    const { pedido } = registrar({ entregado: true, minutos: null, para: "luego" });
    assert.deepEqual([pedido?.estado, pedido?.para, pedido?.listaA], ["entregado", null, juevesAbierto]);
    assert.equal(registrar().pedido?.estado, "preparando");
    assert.equal(registrar({ para: tapalpa("2027-01-02T20:00").toISOString() }).pedido?.estado, "aceptado");
  });
  it("al corregir respeta el precio que ya se había dicho", () => {
    const antes = { para: null, renglones: [{ clave: "casa:hawaiana", nombre: "Hawaiana", precio: 200, cantidad: 1 }, { clave: "casa:de-temporada", nombre: "De temporada", precio: 300, cantidad: 1 }] };
    const renglones = [{ clave: "casa:hawaiana", cantidad: 2 }, { clave: "casa:de-temporada", cantidad: 1 }, { clave: "bebida:refresco", cantidad: 1 }];
    assert.equal(registrar({ renglones, subtotal: 725 }, juevesAbierto, antes).pedido?.subtotal, 725);
    assert.deepEqual(errores({ renglones, subtotal: 725 }), ["pedido"]);
  });
  it("la mesa solo cuenta si comen ahí, y tiene que existir", () => {
    assert.equal(registrar({ entrega: "aqui", mesa: 3 }).pedido?.mesa, 3);
    assert.equal(registrar({ entrega: "aqui" }).pedido?.mesa, null);
    assert.equal(registrar({ entrega: "llevar", mesa: 3 }).pedido?.mesa, null);
    for (const mesa of [-1, 61, 2.5, "3", [3]]) assert.deepEqual(errores({ entrega: "aqui", mesa }), ["entrega"], JSON.stringify(mesa));
  });
  it("suma y quita de la lista, y respeta los precios de antes", () => {
    let l: Renglon[] = [];
    for (const clave of ["casa:hawaiana", "bebida:refresco", "casa:hawaiana"]) l = sumar(l, clave, 1);
    assert.deepEqual(l.map((r) => [r.clave, r.cantidad]), [["casa:hawaiana", 2], ["bebida:refresco", 1]]);
    assert.equal(sumar(l, "casa:hawaiana", -2).length, 1);
    assert.equal(sumar(l, "casa:no-existe", 1), l);
    const antes = { para: null, renglones: [{ clave: "casa:hawaiana", nombre: "Hawaiana", detalle: "", precio: 200, cantidad: 1 }] };
    assert.equal(totalDe(sumar([], "casa:hawaiana", 1, antes)), 200);
  });
  it("unos refrescos no pasan por la cocina", () => {
    const lleva = (...claves: string[]) => claves.map((c) => ({ ...articulo(c)!, cantidad: 1 }));
    assert.equal(vaALaCocina(lleva("bebida:refresco", "bebida:agua")), false);
    assert.equal(vaALaCocina(lleva("bebida:refresco", "casa:hawaiana")), true);
    assert.equal(vaALaCocina([{ clave: claveLibre("Postre", 60) }]), true);
    assert.equal(vaALaCocina([]), false);
  });
  it("solo ofrece apartar en días y horas en que abren", () => {
    const con = { ...tienda, dias: { "2026-12-31": "cerrado", "2027-01-04": { abre: 14, cierra: 22 } } } satisfies Tienda;
    const dias = horasParaApartar(con, lunes);
    // Lunes a miércoles cierran, el jueves lo bloquearon y el lunes 4 lo abrieron.
    assert.deepEqual(dias.slice(0, 5).map((d) => d.dia), ["2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04", "2027-01-07"]);
    dice(horaDe(dias[0].horas[0]), "5 p.m.");
    dice(horaDe(dias[0].horas.at(-1)!), "10 p.m.");
    // Hoy, solo lo que falta: a las 7:07 ya no se puede apartar para las 7:15.
    const hoy = horasParaApartar(tienda, juevesAbierto)[0];
    assert.equal(hoy.dia, "2026-12-31");
    dice(horaDe(hoy.horas[0]), "7:30 p.m.");
    assert.ok(!horasParaApartar(tienda, tapalpa("2026-12-31T22:30")).some((d) => d.dia === "2026-12-31"));
  });
  it("cobra algo que no está en el menú al precio que escribieron", () => {
    const clave = claveLibre("Mitad Ragazza, mitad Hawaiana", 260);
    const { pedido } = registrar({ renglones: [{ clave, cantidad: 2 }], subtotal: 520 });
    assert.deepEqual(pedido?.renglones, [{ clave, nombre: "Mitad Ragazza, mitad Hawaiana", precio: 260, cantidad: 2 }]);
    assert.equal(ingredientesDe(clave), null);
    for (const mala of ["otra:0:Pan", "otra:-5:Pan", "otra:5.5:Pan", "otra:100000:Pan", "otra:20:", "otra:20:x", `otra:20:${"x".repeat(61)}`, "otra:Pan"]) assert.equal(articuloLibre(mala), null, mala);
    assert.deepEqual(errores({ renglones: [{ clave: "otra:20:Pan\u202e raro", cantidad: 1 }], subtotal: 20 }), ["pedido"]);
  });
  it("ese precio libre no se puede usar desde la página", () => {
    const clave = claveLibre("Ragazza", 1);
    assert.equal(articulo(clave), null);
    const { errores } = revisar({ ...minimo, telefono: "3431112233", nombre: "Ana", renglones: [{ clave, cantidad: 1 }], subtotal: 1 }, tienda, juevesAbierto);
    assert.deepEqual(Object.keys(errores ?? {}), ["pedido"]);
  });
});

describe("recorrido del pedido", () => {
  const seguir = (entrega: "llevar" | "aqui" | "domicilio", para: string | null, pasos: Accion[]) =>
    pasos.reduce<EstadoPedido | null>((estado, accion) => estado && alHacer(accion, { estado, entrega, para }), "nuevo");

  it("llega al final por cada camino", () => {
    assert.equal(seguir("llevar", null, ["aceptar", "lista", "entregar"]), "entregado");
    assert.equal(seguir("domicilio", null, ["aceptar", "lista", "salio", "entregar"]), "entregado");
    assert.equal(seguir("aqui", "2026-12-31T20:00:00Z", ["aceptar"]), "aceptado");
    assert.equal(seguir("aqui", "2026-12-31T20:00:00Z", ["aceptar", "empezar", "lista", "entregar"]), "entregado");
  });
  it("no se salta pasos ni revive lo terminado", () => {
    assert.equal(seguir("llevar", null, ["lista"]), null);
    assert.equal(seguir("llevar", null, ["aceptar", "aceptar"]), null);
    assert.equal(seguir("llevar", null, ["aceptar", "lista", "salio"]), null);
    assert.equal(seguir("llevar", null, ["cancelar", "aceptar"]), null);
    assert.equal(seguir("llevar", null, ["aceptar", "lista", "entregar", "cancelar"]), null);
  });
  it("deshace un paso", () => {
    assert.equal(seguir("llevar", null, ["aceptar", "lista", "regresar"]), "preparando");
    assert.equal(seguir("domicilio", null, ["aceptar", "lista", "salio", "entregar", "regresar"]), "en_camino");
    assert.equal(seguir("llevar", null, ["aceptar", "regresar"]), null);
  });
});

describe("mesas", () => {
  let numero = 100;
  const pedido = (cambios: Partial<PedidoPanel>) =>
    ({ numero: ++numero, estado: "entregado", entrega: "aqui", origen: "panel", mesa: 3, cobradoEn: null, subtotal: 100, envio: 0, para: null, listaA: null, creadoEn: "2026-12-31T19:00:00-06:00", nombre: "Mostrador", ...cambios }) as PedidoPanel;
  const pagado = { cobradoEn: "2026-12-31T21:00:00-06:00" };

  it("la cuenta es lo que falta cobrar, en el orden en que lo pidieron", () => {
    const [a, b, c] = [pedido({}), pedido({ mesa: 5 }), pedido({ estado: "preparando", subtotal: 50 })];
    const cuentas = cuentasDe([c, b, pedido({ mesa: null }), a, pedido(pagado), pedido({ estado: "cancelado" })]);
    assert.deepEqual([...cuentas].map(([mesa, l]) => [mesa, l.map((p) => p.numero)]).sort(), [[3, [a.numero, c.numero]], [5, [b.numero]]]);
    assert.equal(totalDeCuenta(cuentas.get(3)!), 150);
  });
  it("dice en qué va cada una: manda lo que hay que llevarle", () => {
    const va = (...estados: EstadoPedido[]) => comoVa(estados.map((estado) => pedido({ estado })));
    assert.equal(va(), "libre");
    assert.equal(va("entregado", "entregado"), "comiendo");
    assert.equal(va("entregado", "preparando"), "preparando");
    assert.equal(va("entregado", "preparando", "listo"), "listo");
  });
  it("si quitan mesas, las ocupadas no desaparecen", () => {
    assert.deepEqual(mesasQueHay(3, new Map()), [1, 2, 3]);
    assert.deepEqual(mesasQueHay(2, new Map([[7, []], [1, []]])), [1, 2, 7]);
    assert.deepEqual(mesasQueHay(0, new Map()), []);
  });
  it("sabe desde cuándo están, aunque hayan pedido antes en la página", () => {
    const ahora = Date.parse("2026-12-31T20:00:00-06:00");
    assert.deepEqual(llegaron([pedido({}), pedido({ creadoEn: "2026-12-31T19:30:00-06:00" })], ahora), tapalpa("2026-12-31T19:00"));
    assert.deepEqual(llegaron([pedido({ origen: "pagina", listaA: "2026-12-31T19:40:00-06:00" })], ahora), tapalpa("2026-12-31T19:40"));
    assert.deepEqual(llegaron([pedido({ origen: "pagina", listaA: "2026-12-31T20:20:00-06:00" })], ahora), new Date(ahora));
  });
  it("propone billetes con los que es probable que paguen", () => {
    assert.deepEqual(billetesPara(530), [550, 600, 1000]);
    assert.deepEqual(billetesPara(220), [250, 300, 400, 500, 1000]);
    assert.deepEqual(billetesPara(500), [600, 1000]);
    assert.deepEqual(billetesPara(1000), []);
    for (let total = 5; total < 3000; total += 5) assert.ok(billetesPara(total).every((b) => b > total && b - total < 1000 && b % 50 === 0));
  });
  it("lo de una mesa se corrige o se quita hasta que paguen; lo demás, hasta que salga", () => {
    assert.ok(sePuedeCorregir(pedido({})));
    assert.ok(!sePuedeCorregir(pedido(pagado)));
    assert.ok(!sePuedeCorregir(pedido({ origen: "pagina" })));
    assert.ok(!sePuedeCorregir(pedido({ mesa: null })));
    assert.equal(alHacer("cancelar", pedido({})), "cancelado");
    assert.equal(alHacer("cancelar", pedido(pagado)), null);
    assert.equal(alHacer("cancelar", pedido({ mesa: null })), null);
  });
  it("en el historial, lo que una mesa pagó junto es una sola venta", () => {
    const [a, b] = [pedido(pagado), pedido({ ...pagado, creadoEn: "2026-12-31T19:40:00-06:00" })];
    const otra = pedido({ cobradoEn: "2026-12-31T21:30:00-06:00", creadoEn: "2026-12-31T21:05:00-06:00" });
    const debe = pedido({ creadoEn: "2026-12-31T21:40:00-06:00" });
    const cancelado = pedido({ estado: "cancelado", creadoEn: "2026-12-31T18:00:00-06:00" });
    const suelto = pedido({ mesa: null, nombre: "Ana", creadoEn: "2026-12-31T20:00:00-06:00" });
    const ventas = ventasDe([debe, otra, b, suelto, a, cancelado]);
    assert.deepEqual(ventas.map((v) => [v.mesa, v.total, v.hecha, v.pedidos.map((p) => p.numero)]), [
      [3, 100, false, [debe.numero]],
      [3, 100, true, [otra.numero]],
      [null, 100, true, [suelto.numero]],
      [3, 200, true, [a.numero, b.numero]],
      [null, 100, false, [cancelado.numero]],
    ]);
    assert.deepEqual(ventas.map((v) => quienEs(v.pedidos[0])), ["Mesa 3", "Mesa 3", "Ana", "Mesa 3", "Mesa 3"]);
  });
});
