/**
 * Google Maps SIEMPRE desde el servidor: GOOGLE_MAPS_API_KEY nunca llega al navegador.
 * APIs usadas (habilitarlas y restringir la key solo a ellas):
 *   - Places API (New) → autocompletar lugares
 *   - Routes API       → distancia/tiempo del taller al evento
 *   - Maps Static API  → mapa de la página pública (lo sirve /api/mapa)
 */
export const CARTAGENA = { latitude: 10.391, longitude: -75.4794 };

export function claveMaps(): string | null {
  const k = (process.env.GOOGLE_MAPS_API_KEY ?? '').replace(/^"|"$/g, '').trim();
  return k || null;
}

export interface SugerenciaLugar { placeId: string; principal: string; secundario: string; texto: string }

export async function buscarLugares(clave: string, q: string, sesion?: string): Promise<SugerenciaLugar[]> {
  const r = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': clave },
    body: JSON.stringify({
      input: q,
      languageCode: 'es',
      includedRegionCodes: ['co'],
      locationBias: { circle: { center: CARTAGENA, radius: 40000 } },
      ...(sesion ? { sessionToken: sesion } : {}),
    }),
  });
  if (!r.ok) throw new Error(`Places respondió ${r.status}`);
  const j = (await r.json()) as { suggestions?: { placePrediction?: { placeId: string; text?: { text: string }; structuredFormat?: { mainText?: { text: string }; secondaryText?: { text: string } } } }[] };
  return (j.suggestions ?? [])
    .map((s) => s.placePrediction)
    .filter((p): p is NonNullable<typeof p> => Boolean(p?.placeId))
    .slice(0, 6)
    .map((p) => {
      const principal = p.structuredFormat?.mainText?.text ?? p.text?.text ?? '';
      const secundario = (p.structuredFormat?.secondaryText?.text ?? '').replace(/,?\s*(Provincia de )?Bolívar,?\s*Colombia$/i, '').replace(/,?\s*Colombia$/i, '');
      return { placeId: p.placeId, principal, secundario, texto: [principal, secundario].filter(Boolean).join(', ') };
    });
}

export interface Distancia { metros: number; segundos: number }

const cacheDistancias = new Map<string, { d: Distancia; hasta: number }>();

export async function calcularDistancia(clave: string, origen: string, destino: string): Promise<Distancia | null> {
  const k = `${origen}→${destino}`.toLowerCase();
  const c = cacheDistancias.get(k);
  if (c && c.hasta > Date.now()) return c.d;
  const r = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': clave, 'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration' },
    body: JSON.stringify({ origin: { address: origen }, destination: { address: destino }, travelMode: 'DRIVE', languageCode: 'es-419', units: 'METRIC' }),
  });
  if (!r.ok) throw new Error(`Routes respondió ${r.status}`);
  const j = (await r.json()) as { routes?: { distanceMeters?: number; duration?: string }[] };
  const ruta = j.routes?.[0];
  if (!ruta?.distanceMeters) return null;
  const d = { metros: ruta.distanceMeters, segundos: parseInt(ruta.duration ?? '0', 10) || 0 };
  cacheDistancias.set(k, { d, hasta: Date.now() + 6 * 60 * 60 * 1000 });
  if (cacheDistancias.size > 500) cacheDistancias.delete(cacheDistancias.keys().next().value as string);
  return d;
}

/** Estilo del mapa con la paleta de Florary. */
const ESTILO = [
  'feature:all|element:labels.text.fill|color:0x5b6b44',
  'feature:all|element:labels.text.stroke|color:0xf6f4ea',
  'feature:landscape|element:geometry|color:0xeeeddf',
  'feature:poi|visibility:off',
  'feature:poi.park|element:geometry|visibility:on|color:0xdee2d0',
  'feature:road|element:geometry|color:0xffffff',
  'feature:road.arterial|element:geometry|color:0xf6f4ea',
  'feature:road.highway|element:geometry|color:0xbbc8a3',
  'feature:transit|visibility:off',
  'feature:water|element:geometry|color:0x9cac86',
  'feature:administrative|element:geometry.stroke|color:0xbbc8a3',
];

export function urlMapaEstatico(clave: string, opciones: { marcador?: string }): string {
  const p = new URLSearchParams({ size: '640x380', scale: '2', maptype: 'roadmap', language: 'es', region: 'co', key: clave });
  if (opciones.marcador) {
    p.set('zoom', '14');
    p.append('markers', `color:0x445035|${opciones.marcador}`);
  } else {
    p.set('center', 'Cartagena de Indias, Bolívar, Colombia');
    p.set('zoom', '12');
  }
  for (const s of ESTILO) p.append('style', s);
  return `https://maps.googleapis.com/maps/api/staticmap?${p.toString()}`;
}
