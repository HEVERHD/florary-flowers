import { cap, fechaDiaMes, fechaLarga, num, pesos } from '@/lib/formato.ts';
import { codigoDoc, codigoOrigen, montos, subtotalItem } from '@/lib/negocio.ts';
import { numeroALetras } from '@/lib/numeroALetras.ts';
import type { Ajustes, Cliente, Documento } from '@/lib/tipos.ts';

const SIGLA_DOC: Record<Cliente['tipoDoc'], string> = { '': '', CC: 'C.C.', NIT: 'NIT', CE: 'C.E.', PAS: 'Pasaporte' };

/** Cuenta de cobro en A4 con diseño minimalista (líneas verdes, valor en gris). La cotización conserva su diseño. */
export function CuentaCobroA4({ doc: d, ajustes: a, cliente }: { doc: Documento; ajustes: Ajustes; cliente?: Cliente }) {
  const n = a.negocio;
  const p = a.pago;
  const fm = a.firmante;
  const m = montos(d, a.anticipoPct);
  const lugar = (d.lugar || '').trim();
  const dia = fechaDiaMes(d.fechaEvento);
  const origen = codigoOrigen(d, a);
  const politicas = String(a.politicas || '').split(/\r?\n/).map((s) => s.trim().replace(/^[-•·]\s*/, '')).filter(Boolean);
  const otras = (p.otras ?? []).filter((o) => o.numero.trim());
  // Detalle escrito a mano: cada línea es una parte del servicio.
  const partes = String(d.detalle ?? '').split(/\r?\n/).map((s) => s.trim().replace(/^[-•·]\s*/, '')).filter(Boolean);

  const concepto = d.cobro === 'anticipo' ? `Anticipo del ${m.pct} % para confirmar la reserva`
    : d.cobro === 'saldo' ? 'Saldo pendiente del servicio' : 'Valor total del servicio';
  const servicio = [d.evento ? `${d.evento}` : 'Servicio de decoración floral', dia && `el ${dia}`, lugar && `en ${lugar}`].filter(Boolean).join(' ');

  const docCliente = cliente?.documento ? [SIGLA_DOC[cliente.tipoDoc], cliente.documento].filter(Boolean).join(' ') : '';

  return (
    <div className="doc cobro">
      <header className="cc-cab">
        <div className="cc-marca">
          <img src="/assets/logo-marca.png" alt="" />
        </div>
        <div className="cc-titulo">
          <div className="cc-tipo">Cuenta de cobro</div>
          <div className="cc-codigo">{codigoDoc(d, a)}</div>
          <div className="cc-fecha">Emitida el {fechaLarga(d.fechaDoc).replace(/^\p{Lu}/u, (l) => l.toLowerCase())}</div>
          <span className={'cc-estado' + (d.estado === 'pagada' ? ' pagada' : '')}>{d.estado === 'pagada' ? 'Pagada' : 'Emitida'}</span>
        </div>
      </header>

      <section className="cc-partes">
        <div>
          <h4>Cobrar a</h4>
          <p className="cc-nombre">{d.cliente || cliente?.nombre || '—'}</p>
          {docCliente && <p>{docCliente}</p>}
          {cliente?.telefono && <p>Tel. {cliente.telefono}</p>}
          {cliente?.correo && <p>{cliente.correo}</p>}
          {cliente?.ciudad && <p>{cliente.ciudad}</p>}
        </div>
        <div>
          <h4>Datos del prestador</h4>
          <p className="cc-nombre">{n.nombre}</p>
          {n.nit && <p>NIT {n.nit}</p>}
          {n.ciudad && <p>{n.ciudad}</p>}
          {n.telefono && <p>Tel. {n.telefono}</p>}
          {n.correo && <p>{n.correo}</p>}
        </div>
      </section>

      <section className="cc-detalle">
        <h4>Detalle del servicio</h4>
        {partes.length > 0 ? (
          <ul className="cc-partes-detalle">
            {partes.map((t, i) => <li key={i}>{t}</li>)}
          </ul>
        ) : <p>{servicio}{origen ? `, según la cotización ${origen}` : ''}. {concepto}.</p>}
        {partes.length === 0 && d.items.length > 0 && (
          <ul className="cc-items">
            {d.items.map((it) => (
              <li key={it.id}>
                <span>
                  {num(it.cantidad) !== 1 ? `${num(it.cantidad)} × ` : ''}{it.descripcion}{num(it.dias) > 1 ? ` (${num(it.dias)} días)` : ''}
                  {it.nota?.trim() && <span className="item-nota">{it.nota.trim()}</span>}
                </span>
                <span>{pesos(subtotalItem(it))}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="cc-valor">
        <h4>Valor a cobrar</h4>
        <div className="cc-monto">{pesos(m.aPagar)}</div>
        {m.filas.length > 1 && (
          <div className="cc-desglose">
            {m.filas.filter((f) => !f.fuerte).map((f) => <span key={f.etiqueta}>{f.etiqueta}: {(f.valor < 0 ? '−' : '') + pesos(Math.abs(f.valor))}</span>)}
          </div>
        )}
        <div className="cc-letras">Son: {numeroALetras(m.aPagar)}</div>
      </section>

      <section className="cc-pie">
        <div className="cc-izq">
          <div className="cc-firma">{a.firma ? <img src={a.firma} alt="Firma" /> : <span className="cc-firma-linea" />}</div>
          <p className="cc-nombre">{fm.nombre}</p>
          <p>Representante legal{fm.cc ? ` · C.C. ${fm.cc}` : ''}</p>
          {fm.cel && <p>Cel. {fm.cel}</p>}
          {politicas.length > 0 && (
            <div className="cc-condiciones">
              <h4>Condiciones</h4>
              {politicas.map((t, i) => <p key={i}>• {t}</p>)}
            </div>
          )}
        </div>
        <div className="cc-der">
          <div className="cc-banco">
            <h4>Datos para transferencia</h4>
            <div className="cc-banco-cuerpo">
              <p className="cc-nombre">{p.banco}</p>
              {p.titular && <p>Titular: {p.titular}</p>}
              {p.documento && <p>{p.documento}</p>}
              {p.numero && <p>{p.tipoCuenta ? cap(p.tipoCuenta) : 'Cuenta'}: {p.numero}</p>}
              {p.llave && <p>Llave Bre-B: {p.llave}</p>}
              {otras.map((o) => (
                <p key={o.id} className="cc-otra">{o.entidad || 'Otra cuenta'}: {o.numero}{o.titular ? ` · ${o.titular}` : ''}</p>
              ))}
            </div>
          </div>
          {d.notas?.trim() && (
            <div className="cc-notas">
              <h4>Notas</h4>
              <p>{d.notas.trim()}</p>
            </div>
          )}
        </div>
      </section>

      {a.notaLegalCobro?.trim() && <footer className="cc-legal">{a.notaLegalCobro.trim()}</footer>}
    </div>
  );
}
