import { Cormorant_Garamond, DM_Serif_Display, Montserrat, Open_Sans } from 'next/font/google';

// next/font descarga las fuentes al compilar y las sirve desde el propio sitio:
// el navegador del cliente no se conecta a Google.
export const serif = DM_Serif_Display({ weight: '400', subsets: ['latin'], variable: '--f-serif', display: 'swap' });
export const sans = Montserrat({ subsets: ['latin'], variable: '--f-sans', display: 'swap' });
export const cursiva = Cormorant_Garamond({ weight: ['500', '600'], style: ['italic'], subsets: ['latin'], variable: '--f-cursiva', display: 'swap' });
export const documento = Open_Sans({ subsets: ['latin'], variable: '--f-doc', display: 'swap' });

export const clasesFuentes = [serif.variable, sans.variable, cursiva.variable, documento.variable].join(' ');
