import { Cormorant_Garamond, Montserrat } from 'next/font/google';

// Tipografía de la marca: familia Montserrat completa (normal + cursiva, pesos 300–800).
// Acento: Cormorant Garamond cursiva, solo para palabras destacadas de la página pública.
// next/font las descarga al compilar y las sirve desde el propio sitio: el navegador no se conecta a Google.
export const montserrat = Montserrat({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  weight: ['300', '400', '500', '600', '700', '800'],
  variable: '--f-sans',
  display: 'swap',
});

export const cursiva = Cormorant_Garamond({
  subsets: ['latin'],
  style: ['italic'],
  weight: ['500', '600'],
  variable: '--f-cursiva',
  display: 'swap',
});

/** Panel y PDF: solo Montserrat. */
export const clasesFuentes = montserrat.variable;
/** Página pública: Montserrat + acento en cursiva. */
export const clasesFuentesSitio = `${montserrat.variable} ${cursiva.variable}`;
