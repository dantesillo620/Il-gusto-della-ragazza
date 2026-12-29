/** "05-01": el mes y el día, para buscarlo dentro de su año. */
const clave = (t: number) => new Date(t).toISOString().slice(5, 10);

/** El tercer lunes de marzo de 2027 es `turno(2027, 3, 1, 3)`: año, mes, día de la semana con el domingo en 0, y cuál de ellos. */
function turno(anio: number, mes: number, dia: number, cual: number) {
  const primero = new Date(Date.UTC(anio, mes - 1, 1)).getUTCDay();
  return clave(Date.UTC(anio, mes - 1, 1 + ((dia - primero + 7) % 7) + 7 * (cual - 1)));
}

/** Un día contado desde el Domingo de Pascua, que se mueve con la luna. Es el algoritmo de Meeus, Jones y Butcher. */
function desdePascua(anio: number, dias: number) {
  const entre = (a: number, b: number) => Math.floor(a / b);
  const a = anio % 19;
  const b = entre(anio, 100);
  const c = anio % 100;
  const h = (19 * a + b - entre(b, 4) - entre(b - entre(b + 8, 25) + 1, 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * entre(c, 4) - h - (c % 4)) % 7;
  const n = h + l - 7 * entre(a + 11 * h + 22 * l, 451) + 114;
  return clave(Date.UTC(anio, entre(n, 31) - 1, (n % 31) + 1 + dias));
}

/** Los que suelen cambiar el horario o llenar el pueblo. Para agregar uno basta ponerlo aquí. */
const festivosDe = (anio: number): Record<string, string> => ({
  "01-01": "Año Nuevo",
  [turno(anio, 2, 1, 1)]: "Puente de la Constitución",
  [turno(anio, 3, 1, 3)]: "Puente de Benito Juárez",
  [desdePascua(anio, -3)]: "Jueves Santo",
  [desdePascua(anio, -2)]: "Viernes Santo",
  "05-01": "Día del Trabajo",
  // Las federales son cada tres años: 2027, 2030, 2033…
  ...(anio % 3 === 2 && { [turno(anio, 6, 0, 1)]: "Elecciones" }),
  "09-16": "Independencia",
  [turno(anio, 11, 1, 3)]: "Puente de la Revolución",
  "12-12": "Virgen de Guadalupe",
  "12-24": "Nochebuena",
  "12-25": "Navidad",
  "12-31": "Fin de año",
});

const calculados = new Map<number, Record<string, string>>();

/** El festivo que cae en ese día, escrito como "2026-12-31". */
export function festivoDe(dia: string): string | undefined {
  const anio = Number(dia.slice(0, 4));
  if (!calculados.has(anio)) calculados.set(anio, festivosDe(anio));
  return calculados.get(anio)![dia.slice(5)];
}
