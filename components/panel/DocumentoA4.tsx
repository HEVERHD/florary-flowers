import { cap, dinero, fechaCorta, fechaDiaMes, fechaLarga, num, pesos } from '@/lib/formato.ts';
import { codigoDoc, codigoOrigen, montos, nombreTipo, subtotalItem } from '@/lib/negocio.ts';
import { numeroALetras } from '@/lib/numeroALetras.ts';
import type { Ajustes, Cliente, Documento } from '@/lib/tipos.ts';
import { CuentaCobroA4 } from './CuentaCobroA4.tsx';

const SIGLA_DOC: Record<Cliente['tipoDoc'], string> = { '': '', CC: 'C.C.', NIT: 'NIT', CE: 'C.E.', PAS: 'Pasaporte' };

function Dinero({ valor }: { valor: number }) {
  return <div className="dinero"><span>$</span><span>{dinero(valor)}</span></div>;
}

/** La cotización / cuenta de cobro en tamaño A4, con el diseño de la plantilla de Florary. */
export function DocumentoA4({ doc: d, ajustes: a, cliente }: { doc: Documento; ajustes: Ajustes; cliente?: Cliente }) {
  if (d.tipo === 'cobro') return <CuentaCobroA4 doc={d} ajustes={a} cliente={cliente} />;
  const n = a.negocio;
  const m = montos(d, a.anticipoPct);
  const esCobro = false; // la cuenta de cobro tiene su propio diseño (CuentaCobroA4)
  const lugar = (d.lugar || '').trim();
  const diaEvento = fechaDiaMes(d.fechaEvento);

  const intro = esCobro
    ? 'Por medio de la presente, relacionamos el cobro correspondiente al servicio' +
      (diaEvento ? ` del día ${diaEvento}` : '') + (lugar ? ` en el establecimiento ${lugar}` : '') +
      (d.cobro === 'anticipo' ? ', por concepto de anticipo para confirmar la reserva.' : d.cobro === 'saldo' ? ', por concepto del saldo pendiente.' : '.')
    : 'De acuerdo a su solicitud, realizamos la siguiente cotización' +
      (diaEvento ? ` para el día ${diaEvento}` : '') + (lugar ? ` en el establecimiento ${lugar}` : '');

  // Datos tal como se escriben (solo mayúscula inicial); los títulos van en mayúscula.
  const solicitud = [d.cliente.trim(), diaEvento].filter(Boolean).join(' · ');
  const datos: [string, string][] = [
    ['SOLICITUD', solicitud],
    ['FECHA DE SOLICITUD', fechaCorta(d.fechaSolicitud)],
    ['PROVEEDOR', n.nombre || ''],
    ['EVENTO', cap((d.evento || '').trim())],
    ['FECHA DEL EVENTO', fechaCorta(d.fechaEvento)],
    ['LUGAR DEL EVENTO', cap(lugar)],
  ];
  if (esCobro && cliente?.documento) datos.splice(1, 0, ['CLIENTE', `${(d.cliente || cliente.nombre).toUpperCase()} · ${[SIGLA_DOC[cliente.tipoDoc], cliente.documento].filter(Boolean).join(' ')}`]);
  const origen = esCobro ? codigoOrigen(d, a) : null;
  if (origen) datos.push(['COTIZACIÓN DE REFERENCIA', origen]);
  const politicas = String(a.politicas || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const p = a.pago;
  const fm = a.firmante;

  return (
    <div className="doc">
      <div className="doc-cab">
        <div className="deco deco-arriba">
          <svg viewBox="0 0 300 120" aria-hidden="true">
            <path d="M18 0 C 10 40, 40 92, 120 104 C 196 116, 262 92, 282 48 C 292 26, 288 8, 282 0 Z" fill="#788F62" />
            <path d="M60 0 C 70 40, 120 70, 180 62" stroke="#EEEDDF" strokeWidth="1.4" fill="none" opacity=".55" />
            <ellipse cx="226" cy="52" rx="34" ry="22" fill="#EEEDDF" opacity=".2" />
            <g fill="#5B6B44" opacity=".85"><circle cx="96" cy="78" r="2.4" /><circle cx="104" cy="86" r="1.6" /><circle cx="88" cy="88" r="1.4" /><circle cx="112" cy="78" r="1.2" /></g>
          </svg>
        </div>
        <div className="deco deco-hojas">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <g fill="none" stroke="#BBC8A3" strokeWidth="1.2" opacity=".75">
              <path d="M118 6 C 92 30, 70 54, 44 108" />
              <path d="M100 22 c -18 -2 -30 6 -34 18 c 14 4 28 -2 34 -18 z" />
              <path d="M86 40 c 6 -16 20 -24 32 -22 c -4 14 -18 24 -32 22 z" />
              <path d="M74 60 c -18 0 -28 10 -30 22 c 14 2 26 -6 30 -22 z" />
              <path d="M64 78 c 6 -14 18 -20 30 -18 c -4 12 -16 20 -30 18 z" />
            </g>
          </svg>
        </div>
        <div className="doc-logo"><img src="/assets/logo-marca.png" alt={n.nombre || 'Florary'} /></div>
        <div className="doc-fecha">{fechaLarga(d.fechaDoc)}</div>
        <div className="doc-contacto">
          {n.nit && <div>NIT: {n.nit}</div>}
          {n.ciudad && <div>{n.ciudad}</div>}
          {n.correo && <div>{n.correo}</div>}
          {n.telefono && <div>{n.telefono}</div>}
        </div>
      </div>

      <div className="doc-tipo">{nombreTipo(d).toUpperCase()} · {codigoDoc(d, a)}</div>
      <p className="doc-intro">{intro}</p>

      <dl className="doc-datos">
        {datos.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || '—'}</dd></div>)}
      </dl>

      <table className="doc-items">
        <thead><tr>
          <th className="c-item">ITEM</th><th className="c-cant">CANTIDAD</th><th className="c-dias">DÍAS</th>
          <th className="c-unit">VALOR UNITARIO</th><th className="c-total">VALOR TOTAL</th>
        </tr></thead>
        <tbody>
          {d.items.length ? d.items.map((it) => (
            <tr key={it.id}>
              <td className="c-item">{it.descripcion}{it.nota?.trim() && <div className="item-nota">{it.nota.trim()}</div>}</td>
              <td className="c-cant">{num(it.cantidad)}</td>
              <td className="c-dias">{Math.max(1, num(it.dias) || 1)}</td>
              <td className="c-unit"><Dinero valor={num(it.unitario)} /></td>
              <td className="c-total"><Dinero valor={subtotalItem(it)} /></td>
            </tr>
          )) : <tr><td className="c-item doc-vacio" colSpan={5}>Agrega ítems a la cotización…</td></tr>}
        </tbody>
        <tfoot>
          {m.filas.map((f) => (
            <tr key={f.etiqueta} className={f.fuerte ? '' : 'tot-sec'}>
              <td colSpan={2} />
              <td className="tot-etq" colSpan={2}>{f.etiqueta}</td>
              <td className="tot-val">{(f.valor < 0 ? '-' : '') + pesos(Math.abs(f.valor))}</td>
            </tr>
          ))}
        </tfoot>
      </table>

      <div className="doc-letras">Valor en letras: {numeroALetras(m.aPagar)}</div>

      {d.notas?.trim() && (
        <div className="doc-notas">
          <h4>NOTAS</h4>
          <p>{d.notas.trim()}</p>
        </div>
      )}

      <div className="doc-pie">
        <div className="doc-pago">
          <h4>INFO PARA PAGOS:</h4>
          <div>{[p.banco, p.tipoCuenta].filter(Boolean).join(' ')}</div>
          {p.numero && <div>Número de cuenta: <b>{p.numero}</b></div>}
          {p.llave && <div>Llave Bre-B: <b>{p.llave}</b></div>}
          <div>{p.titular}</div>
          <div>{p.documento}</div>
          {(p.otras ?? []).filter((o) => o.numero.trim()).map((o) => (
            <div key={o.id} className="doc-pago-otra">
              {[o.entidad, o.tipo && !/billetera/i.test(o.tipo) ? o.tipo.toLowerCase() : ''].filter(Boolean).join(' ') || 'Otra cuenta'}: <b>{o.numero}</b>{o.titular ? ` · ${o.titular}` : ''}
            </div>
          ))}
        </div>
        <div className="doc-firma">
          <div className="cordial">Cordialmente:</div>
          <div className="trazo">{a.firma && <img src={a.firma} alt="Firma" />}</div>
          <div className="nombre">{fm.nombre}</div>
          {fm.cel && <div className="linea">Cel: {fm.cel}</div>}
          {fm.cc && <div className="linea">Cc: {fm.cc}</div>}
        </div>
      </div>

      {politicas.length > 0 && (
        <div className="doc-politicas">
          <h4>POLÍTICAS IMPORTANTES</h4>
          {politicas.map((t, i) => <p key={i}>• {t.replace(/^[-•·]\s*/, '')}</p>)}
        </div>
      )}

      <div className="deco deco-abajo">
        <svg viewBox="0 0 260 170" aria-hidden="true">
          <path d="M0 52 C 40 40, 70 78, 108 92 C 150 108, 196 100, 214 134 C 226 156, 222 166, 216 170 L 0 170 Z" fill="#BBC8A3" opacity=".75" />
          <path d="M0 98 C 30 92, 58 116, 92 120 C 126 124, 160 134, 168 170 L 0 170 Z" fill="#9CAC86" />
          <path d="M0 26 C 60 20, 120 60, 170 74" stroke="#9CAC86" strokeWidth="1" fill="none" opacity=".7" />
          <circle cx="150" cy="96" r="19" fill="none" stroke="#9CAC86" strokeWidth="2.2" />
          <circle cx="150" cy="96" r="11" fill="#EEEDDF" />
          <path d="M98 170 c 0 -18 8 -28 20 -28 c 12 0 18 10 18 28 z" fill="#EEEDDF" />
          <g fill="#788F62" opacity=".55"><circle cx="40" cy="132" r="2" /><circle cx="48" cy="140" r="1.4" /><circle cx="34" cy="146" r="1.6" /><circle cx="56" cy="150" r="1.2" /><circle cx="44" cy="156" r="1.8" /></g>
        </svg>
      </div>
    </div>
  );
}
