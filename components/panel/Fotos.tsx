'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { avisar } from '@/lib/almacen.ts';
import type { FotoVista } from '@/lib/tipos.ts';
import { Icono } from './ui.tsx';
import { confirmar } from './Confirmar.tsx';

const CATEGORIAS = ['', 'Bodas', 'Eventos', 'Corporativos', 'Otros'];
const MAX_MB = 15;
const TIPOS = ['image/jpeg', 'image/png', 'image/webp'];

async function mensajeError(r: Response): Promise<string> {
  try { const p = await r.json(); return p.detail || p.title || `Error ${r.status}`; } catch { return `Error ${r.status}`; }
}

/** Fotos de eventos: se suben a Cloudinary (vía nuestro servidor) y alimentan el carrusel de la página pública. */
export function Fotos() {
  const [fotos, setFotos] = useState<FotoVista[] | null>(null);
  const [disponible, setDisponible] = useState(true);
  const [error, setError] = useState('');
  const [subiendo, setSubiendo] = useState<{ actual: number; total: number } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const cargar = useCallback(async () => {
    try {
      const r = await fetch('/api/fotos', { cache: 'no-store' });
      if (r.status === 401) { window.location.reload(); return; }
      if (!r.ok) throw new Error(await mensajeError(r));
      const j = await r.json();
      setFotos(j.fotos); setDisponible(j.disponible); setError('');
    } catch (e) { setError((e as Error).message || 'No se pudieron cargar las fotos.'); }
  }, []);
  useEffect(() => { void cargar(); }, [cargar]);

  async function subir(archivos: FileList | null) {
    const lista = Array.from(archivos ?? []);
    if (!lista.length) return;
    const validos = lista.filter((f) => {
      if (!TIPOS.includes(f.type)) { avisar(`"${f.name}": usa JPG, PNG o WEBP.`); return false; }
      if (f.size > MAX_MB * 1024 * 1024) { avisar(`"${f.name}" pesa más de ${MAX_MB} MB.`); return false; }
      return true;
    });
    let ok = 0;
    for (let i = 0; i < validos.length; i++) {
      setSubiendo({ actual: i + 1, total: validos.length });
      const form = new FormData();
      form.append('archivo', validos[i]);
      const r = await fetch('/api/fotos', { method: 'POST', body: form });
      if (r.ok) { const f: FotoVista = await r.json(); setFotos((x) => [...(x ?? []), f]); ok++; }
      else avisar(`"${validos[i].name}": ${await mensajeError(r)}`);
    }
    setSubiendo(null);
    if (input.current) input.current.value = '';
    if (ok) avisar(`${ok} foto${ok > 1 ? 's' : ''} subida${ok > 1 ? 's' : ''}.`);
  }

  async function cambiar(f: FotoVista, cambios: Partial<Pick<FotoVista, 'titulo' | 'categoria' | 'publicada' | 'orden'>>) {
    setFotos((x) => x?.map((y) => (y.id === f.id ? { ...y, ...cambios } : y)) ?? null);
    const r = await fetch(`/api/fotos/${encodeURIComponent(f.id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cambios) });
    if (!r.ok) { avisar(await mensajeError(r)); void cargar(); }
  }

  async function mover(i: number, delta: number) {
    if (!fotos) return;
    const j = i + delta;
    if (j < 0 || j >= fotos.length) return;
    const a = fotos[i], b = fotos[j];
    const nueva = [...fotos];
    [nueva[i], nueva[j]] = [{ ...b, orden: a.orden }, { ...a, orden: b.orden }];
    setFotos(nueva);
    const ordenA = a.orden === b.orden ? a.orden + delta : b.orden;
    await Promise.all([
      fetch(`/api/fotos/${encodeURIComponent(a.id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orden: ordenA }) }),
      fetch(`/api/fotos/${encodeURIComponent(b.id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orden: a.orden }) }),
    ]);
    void cargar();
  }

  async function borrar(f: FotoVista) {
    if (!(await confirmar({ titulo: '¿Eliminar esta foto?', mensaje: 'Dejará de verse en la página y se borrará de tu galería. Esta acción no se puede deshacer.', aceptar: 'Sí, eliminar', cancelar: 'No, conservarla', peligro: true, imagen: f.miniatura }))) return;
    const r = await fetch(`/api/fotos/${encodeURIComponent(f.id)}`, { method: 'DELETE' });
    if (r.ok) { setFotos((x) => x?.filter((y) => y.id !== f.id) ?? null); avisar('Foto eliminada.'); }
    else avisar(await mensajeError(r));
  }

  const publicadas = fotos?.filter((f) => f.publicada).length ?? 0;

  return (
    <div>
      <div className="cabecera">
        <div>
          <p className="eyebrow">Página pública</p>
          <h1 className="titulo">Fotos de eventos</h1>
          <p className="subtitulo">Las fotos publicadas aparecen en el carrusel “Mira nuestros montajes reales”. Al subirlas se les quitan los datos ocultos (incluida la ubicación GPS).</p>
        </div>
        <div className="acciones">
          <button className="btn primario" type="button" disabled={!disponible || !!subiendo} onClick={() => input.current?.click()}>
            {subiendo ? `Subiendo ${subiendo.actual} de ${subiendo.total}…` : '+ Subir fotos'}
          </button>
          <input ref={input} type="file" accept={TIPOS.join(',')} multiple hidden onChange={(e) => void subir(e.target.files)} />
        </div>
      </div>

      {!disponible && <p className="aviso mb-16">La subida de fotos todavía no está configurada: faltan las variables de Cloudinary en el servidor.</p>}
      {error && <div className="vacio"><p>{error}</p><button className="btn" type="button" onClick={() => void cargar()}>Reintentar</button></div>}
      {!fotos && !error && <p className="ayuda">Cargando…</p>}

      {fotos && fotos.length === 0 && (
        <div className="vacio fotos-vacio">
          <img src="/assets/logo-verde.png" alt="" />
          <p>Aún no hay fotos. Sube las de sus mejores montajes: bodas, centros de mesa, arcos, balcones…</p>
          <p className="ayuda">Consejo: fotos horizontales, con buena luz y sin personas reconocibles salvo que tengan su permiso.</p>
        </div>
      )}

      {fotos && fotos.length > 0 && (
        <>
          <p className="ayuda mb-12">{publicadas} de {fotos.length} publicadas · el orden de aquí es el orden del carrusel.</p>
          <div className="fotos-grid">
            {fotos.map((f, i) => (
              <article key={f.id} className={'foto-card' + (f.publicada ? '' : ' oculta')}>
                <div className="foto-marco">
                  <img src={f.miniatura} alt={f.titulo || 'Foto de evento'} loading="lazy" />
                  {!f.publicada && <span className="foto-etiqueta">Oculta</span>}
                </div>
                <div className="foto-campos">
                  <input type="text" aria-label="Título" placeholder="Título (ej. Boda en Casa Rey Colonial)" defaultValue={f.titulo} maxLength={120}
                    onBlur={(e) => { if (e.target.value !== f.titulo) void cambiar(f, { titulo: e.target.value }); }} />
                  <div className="foto-fila">
                    <select aria-label="Categoría" value={f.categoria} onChange={(e) => void cambiar(f, { categoria: e.target.value })}>
                      {CATEGORIAS.map((c) => <option key={c} value={c}>{c || 'Sin categoría'}</option>)}
                    </select>
                    <label className="check">
                      <input type="checkbox" checked={f.publicada} onChange={(e) => void cambiar(f, { publicada: e.target.checked })} />
                      <span>Publicada</span>
                    </label>
                  </div>
                  <div className="foto-acciones">
                    <button className="btn icono" type="button" title="Mover antes" aria-label="Mover antes" disabled={i === 0} onClick={() => void mover(i, -1)}><Icono.izquierda /></button>
                    <button className="btn icono" type="button" title="Mover después" aria-label="Mover después" disabled={i === fotos.length - 1} onClick={() => void mover(i, 1)}><Icono.derecha /></button>
                    <button className="btn icono peligro" type="button" title="Eliminar" aria-label="Eliminar" onClick={() => void borrar(f)}><Icono.borrar /></button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
