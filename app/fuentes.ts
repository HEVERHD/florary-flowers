import { Montserrat } from 'next/font/google';

// Tipografía de la marca: familia Montserrat completa (normal + cursiva, pesos 300–800).
// next/font la descarga al compilar y la sirve desde el propio sitio: el navegador no se conecta a Google.
export const montserrat = Montserrat({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  weight: ['300', '400', '500', '600', '700', '800'],
  variable: '--f-sans',
  display: 'swap',
});

export const clasesFuentes = montserrat.variable;
