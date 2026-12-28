/** En Vercel, el dominio público del proyecto. En local no hay. */
const dominio = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const urlDelSitio = dominio ? `https://${dominio}` : "http://localhost:3000";
