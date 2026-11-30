'use client';

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { normalizar } from '@/lib/datosIniciales.ts';
import { avisar, mutar, obtener, reemplazar, useDatos } from '@/lib/almacen.ts';
import { hoyISO, num, uid } from '@/lib/formato.ts';
import { codigoDoc } from '@/lib/negocio.ts';
import type { Ajustes as TAjustes, CuentaExtra, Formula } from '@/lib/tipos.ts';
import { CampoLugar } from './CampoLugar.tsx';
import { Campo, Cargando, Icono } from './ui.tsx';
import { confirmar } from './Confirmar.tsx';

type Seccion = 'negocio' | 'pago' | 'firmante';
const FIRMA_VALIDA = /^data:image\/(png|jpeg|webp);base64,/;
const TIPOS_CUENTA = ['Billetera digital', 'Cuenta de ahorros', 'Cuenta corriente'];
const ENTIDADES = ['Nequi', 'Daviplata', 'Dale!', 'Movii', 'Bancolombia', 'Davivienda', 'Banco de Bogotá', 'BBVA', 'Banco de Occidente', 'Banco Popular', 'Banco Caja Social', 'Banco AV Villas', 'Scotiabank Colpatria', 'Itaú', 'Lulo Bank', 'Nu'];
const BILLETERAS = /^(nequi|daviplata|dale|movii)/i;

export function Ajustes() {
  const datos = useDatos();
  const inputFirma = useRef<HTMLInputElement>(null);
  const inputRespaldo = useRef<HTMLInputElement>(null);
  // Los cambios se hacen sobre un borrador y solo se aplican al pulsar "Guardar cambios".
  const [borrador, setBorrador] = useState<TAjustes | null>(null);
  const [base, setBase] = useState<TAjustes | null>(null);
  useEffect(() => {
    if (datos && !borrador) { setBorrador(structuredClone(datos.ajustes)); setBase(structuredClone(datos.ajustes)); }
  }, [datos, borrador]);
  const sucio = !!borrador && !!base && JSON.stringify(borrador) !== JSON.stringify(base);
  useEffect(() => {
    if (!sucio) return;
    const aviso = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, [sucio]);
  if (!datos || !borrador || !base) return <Cargando />;
  const a = borrador;
  const fm = a.formula;
  /** Edita el borrador (no toca los datos del negocio hasta guardar). */
  const editar = (fn: (b: TAjustes) => void) => setBorrador((x) => { const b = structuredClone(x!); fn(b); return b; });

  function guardar() {
    const b = structuredClone(borrador!);
    // Solo se aplica lo que cambió en esta pantalla: los consecutivos pueden haber avanzado en otra parte.
    const claves = (Object.keys(b) as (keyof TAjustes)[]).filter((k) => JSON.stringify(b[k]) !== JSON.stringify(base![k]));
    mutar((dt) => { for (const k of claves) (dt.ajustes as unknown as Record<string, unknown>)[k] = structuredClone(b[k]); }, true);
    const nuevos = structuredClone(obtener().ajustes);
    setBase(nuevos); setBorrador(structuredClone(nuevos));
    avisar('Ajustes guardados.');
  }
  function descartar() { setBorrador(structuredClone(base!)); }

  const texto = <S extends Seccion>(sec: S, clave: keyof TAjustes[S] & string, etiqueta: string, props: Record<string, string> = {}, completo = false) => (
    <Campo etiqueta={etiqueta} completo={completo} render={(id) => (
      <input id={id} type="text" {...props} value={String(a[sec][clave] ?? '')}
        onChange={(e) => { const v = e.target.value; editar((b) => { (b[sec] as Record<string, string>)[clave] = v; }); }} />
    )} />
  );
  const porc = (clave: keyof Formula, etiqueta: string) => (
    <Campo etiqueta={etiqueta} render={(id) => (
      <input id={id} type="number" min={0} step="any" value={String(fm[clave])}
        onChange={(e) => { const v = e.target.value === '' ? 0 : Number(e.target.value); editar((b) => { (b.formula as unknown as Record<string, number>)[clave] = v; }); }} />
    )} />
  );
  const casilla = (clave: 'duplicarAlquilados' | 'duplicarComision', etiqueta: string) => (
    <label className="check">
      <input type="checkbox" checked={fm[clave]} onChange={(e) => { const v = e.target.checked; editar((b) => { b.formula[clave] = v; }); }} />
      <span>{etiqueta}</span>
    </label>
  );

  function subirFirma(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { avisar('Usa una imagen PNG, JPG o WEBP.'); return; }
    if (f.size > 600 * 1024) { avisar('La imagen pesa mucho (máx. 600 KB).'); return; }
    const r = new FileReader();
    r.onload = () => {
      if (typeof r.result === 'string' && FIRMA_VALIDA.test(r.result)) { const res = r.result; editar((b) => { b.firma = res; }); avisar('Firma lista. Pulsa Guardar cambios para aplicarla.'); }
    };
    r.readAsDataURL(f);
  }

  function descargarRespaldo() {
    const blob = new Blob([JSON.stringify(obtener(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `florary-respaldo-${hoyISO()}.json`;
    document.body.append(enlace); enlace.click(); enlace.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async function restaurar(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > 8 * 1024 * 1024) { avisar('El archivo es demasiado grande.'); return; }
    let leido: unknown;
    try { leido = JSON.parse(await f.text()); } catch { avisar('El archivo no es un respaldo válido.'); return; }
    const nuevos = normalizar(leido);
    if (!nuevos) { avisar('El archivo no es un respaldo de Florary.'); return; }
    if (!(await confirmar({ titulo: '¿Restaurar este respaldo?', mensaje: 'Tus datos actuales se reemplazarán por los del archivo.', aceptar: 'Sí, restaurar', peligro: true }))) return;
    const actuales = obtener();
    // Un respaldo sin insumos no debe borrar los insumos guardados; el borrador de la calculadora es del dispositivo.
    if (!Array.isArray((leido as { insumos?: unknown }).insumos)) nuevos.insumos = actuales.insumos;
    nuevos.calc = actuales.calc;
    reemplazar(nuevos);
    setBase(structuredClone(nuevos.ajustes)); setBorrador(structuredClone(nuevos.ajustes));
    avisar('Respaldo restaurado.');
  }

  return (
    <div>
      <div className="cabecera">
        <div>
          <p className="eyebrow">Ajustes</p>
          <h1 className="titulo">Datos que salen en el PDF</h1>
          <p className="subtitulo">Los cambios se aplican a todos los documentos cuando pulsas <b>Guardar cambios</b>.</p>
        </div>
        <button className="btn primario" type="button" disabled={!sucio} onClick={guardar}>Guardar cambios</button>
      </div>

      <div className="ajustes">
        <section className="card">
          <h2 className="seccion">Negocio</h2>
          <div className="grid dos">
            {texto('negocio', 'nombre', 'Nombre comercial', {}, true)}
            {texto('negocio', 'nit', 'NIT')}
            {texto('negocio', 'ciudad', 'Ciudad')}
            {texto('negocio', 'correo', 'Correo', { type: 'email' })}
            {texto('negocio', 'telefono', 'Teléfono', { type: 'tel' })}
            <Campo etiqueta="Dirección del taller (para calcular distancias; no sale en el PDF)" completo render={(id) => (
              <CampoLugar id={id} valor={a.negocio.direccionTaller ?? ''} placeholder="Barrio y dirección del taller en Cartagena"
                onCambio={(t) => editar((b) => { b.negocio.direccionTaller = t; })} />
            )} />
          </div>
          <label className="check mt-12">
            <input type="checkbox" checked={!!a.negocio.mostrarTallerEnMapa} onChange={(e) => { const v = e.target.checked; editar((b) => { b.negocio.mostrarTallerEnMapa = v; }); }} />
            <span>Mostrar el taller en el mapa de la página pública (si no, se muestra Cartagena en general)</span>
          </label>
        </section>

        <section className="card">
          <h2 className="seccion">Info para pagos</h2>
          <div className="grid dos">
            {texto('pago', 'banco', 'Banco')}
            {texto('pago', 'tipoCuenta', 'Tipo de cuenta')}
            {texto('pago', 'numero', 'Número de cuenta')}
            {texto('pago', 'llave', 'Llave Bre-B (opcional)', { placeholder: '@usuario, celular o correo' })}
            {texto('pago', 'titular', 'Titular')}
            {texto('pago', 'documento', 'Documento del titular', {}, true)}
          </div>

          <h3 className="sub-seccion">Otras cuentas <span>(opcional)</span></h3>
          <p className="ayuda m-0-12">Agrega Nequi, Daviplata u otro banco. Salen en el PDF debajo de la cuenta principal.</p>
          {(a.pago.otras ?? []).map((o, i) => {
            const set = (k: keyof CuentaExtra) => (e: { target: { value: string } }) => {
              const v = e.target.value;
              editar((b) => {
                const x = b.pago.otras[i];
                (x as unknown as Record<string, string>)[k] = v;
                if (k === 'entidad' && BILLETERAS.test(v) && !x.tipo) x.tipo = 'Billetera digital';
              });
            };
            return (
              <div key={o.id} className="cuenta-extra">
                <Campo etiqueta="Banco o billetera" render={(id) => <input id={id} type="text" list="lista-entidades" placeholder="Nequi, Daviplata, Davivienda…" value={o.entidad} onChange={set('entidad')} />} />
                <Campo etiqueta="Tipo" render={(id) => (
                  <select id={id} value={o.tipo} onChange={set('tipo')}>
                    <option value="">Elige…</option>
                    {TIPOS_CUENTA.map((t) => <option key={t}>{t}</option>)}
                  </select>
                )} />
                <Campo etiqueta="Número o celular" render={(id) => <input id={id} type="text" inputMode="numeric" placeholder="300 000 0000" value={o.numero} onChange={set('numero')} />} />
                <Campo etiqueta="Titular (si es otro)" render={(id) => <input id={id} type="text" placeholder="Igual al principal" value={o.titular} onChange={set('titular')} />} />
                <button className="btn icono peligro cuenta-quitar" type="button" title="Quitar esta cuenta" aria-label={`Quitar ${o.entidad || 'esta cuenta'}`}
                  onClick={() => editar((b) => { b.pago.otras = b.pago.otras.filter((x) => x.id !== o.id); })}><Icono.borrar /></button>
              </div>
            );
          })}
          <datalist id="lista-entidades">{ENTIDADES.map((e) => <option key={e} value={e} />)}</datalist>
          {(a.pago.otras ?? []).length < 3 && (
            <button className="btn chico mt-8" type="button" onClick={() => editar((b) => { b.pago.otras = [...(b.pago.otras ?? []), { id: uid(), entidad: '', tipo: '', numero: '', titular: '' }]; })}>
              + Agregar otra cuenta
            </button>
          )}
        </section>

        <section className="card">
          <h2 className="seccion">Firma</h2>
          <div className="grid dos">
            {texto('firmante', 'nombre', 'Nombre de quien firma', {}, true)}
            {texto('firmante', 'cel', 'Celular')}
            {texto('firmante', 'cc', 'Cédula')}
          </div>
          <p className="etiqueta mt-14">Imagen de la firma (PNG con fondo transparente se ve mejor)</p>
          <div className="firma-prev">{a.firma ? <img src={a.firma} alt="Firma" /> : 'Sin firma (queda la línea para firmar a mano)'}</div>
          <div className="acciones mt-8">
            <button className="btn chico" type="button" onClick={() => inputFirma.current?.click()}>Subir firma</button>
            <button className="btn chico peligro" type="button" onClick={() => editar((b) => { b.firma = ''; })}>Quitar</button>
          </div>
          <input ref={inputFirma} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={subirFirma} />
        </section>

        <section className="card">
          <h2 className="seccion">Políticas y numeración</h2>
          <Campo etiqueta="Políticas importantes (una por línea)" render={(id) => (
            <textarea id={id} rows={6} value={a.politicas} onChange={(e) => { const v = e.target.value; editar((b) => { b.politicas = v; }); }} />
          )} />
          <Campo etiqueta="Nota legal al pie de las cuentas de cobro (opcional)" render={(id) => (
            <textarea id={id} rows={3} maxLength={1500} value={a.notaLegalCobro ?? ''}
              placeholder="Ej. Persona natural no responsable de IVA (Art. 437 E.T.)… Verifica el texto con tu contador."
              onChange={(e) => { const v = e.target.value; editar((b) => { b.notaLegalCobro = v; }); }} />
          )} />
          <div className="grid dos mt-12">
            <Campo etiqueta="Siguiente N° de cotización" render={(id) => (
              <input id={id} type="number" min={1} value={a.siguienteNumero} onChange={(e) => { const v = num(e.target.value) || 1; editar((b) => { b.siguienteNumero = v; }); }} />
            )} />
            <Campo etiqueta="Siguiente N° de cuenta de cobro" render={(id) => (
              <input id={id} type="number" min={1} value={a.siguienteCobro} onChange={(e) => { const v = num(e.target.value) || 1; editar((b) => { b.siguienteCobro = v; }); }} />
            )} />
            {(['prefijoCotizacion', 'prefijoCobro'] as const).map((clave) => (
              <Campo key={clave} etiqueta={clave === 'prefijoCotizacion' ? 'Prefijo de cotizaciones' : 'Prefijo de cuentas de cobro'} render={(id) => (
                <input id={id} type="text" maxLength={6} value={a[clave] ?? ''} placeholder={clave === 'prefijoCotizacion' ? 'FFE' : 'FFC'}
                  onChange={(e) => { const v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); editar((b) => { b[clave] = v; }); }}
                  onBlur={() => { if (!a[clave]) editar((b) => { b[clave] = clave === 'prefijoCotizacion' ? 'FFE' : 'FFC'; }); }} />
              )} />
            ))}
            <p className="ayuda completo">Así se verán: <b>{codigoDoc({ tipo: 'cotizacion', numero: a.siguienteNumero }, a)}</b> y <b>{codigoDoc({ tipo: 'cobro', numero: a.siguienteCobro }, a)}</b>.</p>
            <Campo etiqueta="Anticipo (%)" render={(id) => (
              <input id={id} type="number" min={1} max={100} value={a.anticipoPct} onChange={(e) => { const v = Math.min(100, num(e.target.value) || 50); editar((b) => { b.anticipoPct = v; }); }} />
            )} />
          </div>
        </section>

        <section className="card">
          <h2 className="seccion">Fórmula de precios</h2>
          <p className="ayuda m-0-12">Los mismos porcentajes del simulador del Excel. Cambiarlos afecta los cálculos nuevos.</p>
          <div className="grid dos">
            {porc('ajusteFlores', 'Ajuste por incrementos en flores (%)')}
            {porc('ganancia', 'Ganancia sobre costos (%)')}
            {porc('flete', 'Flete (%)')}
            {porc('comision', 'Comisión (%)')}
            {porc('montaje', 'Montaje (%)')}
            {porc('retencion', 'Retención o ICA (%)')}
            <Campo etiqueta="Redondeo del precio de venta" completo render={(id) => (
              <select id={id} value={String(fm.redondeo || 0)} onChange={(e) => { const v = Number(e.target.value); editar((b) => { b.formula.redondeo = v; }); }}>
                {[[0, 'Sin redondear'], [100, 'Al siguiente $100'], [1000, 'Al siguiente $1.000'], [5000, 'Al siguiente $5.000'], [10000, 'Al siguiente $10.000']].map(([v, t]) => (
                  <option key={v} value={String(v)}>{t}</option>
                ))}
              </select>
            )} />
          </div>
          <div className="checks">
            {casilla('duplicarAlquilados', 'Sumar los alquilados dos veces (como el Excel: fórmula G253)')}
            {casilla('duplicarComision', 'Sumar la comisión dos veces (como el Excel: fórmula G265)')}
          </div>
          <p className="ayuda">Esas dos casillas replican el Excel tal cual. Si fue un error de la hoja, desmárcalas y el precio baja.</p>
        </section>

        <section className="card">
          <h2 className="seccion">Respaldo</h2>
          <p className="aviso">Los datos se guardan en la base de datos del negocio. El respaldo es una copia en archivo, útil para traer datos del prototipo o guardar una copia propia.</p>
          <div className="acciones mt-12">
            <button className="btn primario chico" type="button" onClick={descargarRespaldo}>Descargar respaldo</button>
            <button className="btn chico" type="button" onClick={() => inputRespaldo.current?.click()}>Restaurar respaldo</button>
          </div>
          <input ref={inputRespaldo} type="file" accept="application/json,.json" hidden onChange={restaurar} />
        </section>
      </div>

      {sucio && (
        <div className="barra-guardar" role="region" aria-label="Cambios sin guardar">
          <span>Tienes cambios sin guardar</span>
          <div className="acciones">
            <button className="btn chico" type="button" onClick={descartar}>Descartar</button>
            <button className="btn primario chico" type="button" onClick={guardar}>Guardar cambios</button>
          </div>
        </div>
      )}
    </div>
  );
}
