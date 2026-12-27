import { useMemo, useState } from 'react';
import {
  SERVICE_STATUSES,
  type MatrixPayload,
  type ServiceFieldDef,
  type ServiceStatus,
} from '../../services/api';
import { STATUS_CLASS, STATUS_ICONS, STATUS_LABELS } from './servicesConstants';
import Button from '../../components/Button';

interface Props {
  matrix: MatrixPayload;
  search: string;
  onlyTodo: boolean;
  colFilters: Record<string, ServiceStatus[]>;
  setColFilters: (f: Record<string, ServiceStatus[]>) => void;
  onRotate: (rowId: number, field: string) => void;
  onOpenStatusModal: (rowId: number, field: string) => void;
  onCommentSave: (rowId: number, comment: string) => void;
  onEditClient: (clientId: number) => void;
  onCopy: (value: string, label: string) => void;
}

const ServiceMatrix = ({
  matrix, search, onlyTodo, colFilters, setColFilters,
  onRotate, onOpenStatusModal, onCommentSave, onEditClient, onCopy,
}: Props) => {
  const [openFilter, setOpenFilter] = useState<string | null>(null);

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return matrix.rows.filter((row) => {
      const c = row.client;
      if (q && !(`${c?.name ?? ''} ${c?.nipt ?? ''}`.toLowerCase().includes(q))) return false;
      if (onlyTodo && !Object.values(row.statuses).includes('todo')) return false;
      for (const [field, set] of Object.entries(colFilters)) {
        if (set.length && !set.includes(row.statuses[field])) return false;
      }
      return true;
    });
  }, [matrix.rows, search, onlyTodo, colFilters]);

  const toggleFilter = (field: string, status: ServiceStatus) => {
    setColFilters({ ...colFilters, [field]: toggleIn(colFilters[field] ?? [], status) });
  };
  const clearFilter = (field: string) => {
    const next = { ...colFilters };
    delete next[field];
    setColFilters(next);
  };

  return (
    <div className="matrix-wrap">
      <table className="matrix">
        <thead>
          <tr>
            <th className="client-col">Klienti</th>
            {matrix.services.map((s: ServiceFieldDef) => (
              <th key={s.field} className="svc-th" onClick={() => setOpenFilter(openFilter === s.field ? null : s.field)}>
                {s.code}
                <div className="svc-sub">{s.label}</div>
                <span className="caret">▾</span>
                {(colFilters[s.field]?.length ?? 0) > 0 && <span className="fcount">{colFilters[s.field].length}</span>}
                {openFilter === s.field && (
                  <div className="col-dropdown" onClick={(e) => e.stopPropagation()}>
                    {SERVICE_STATUSES.map((st) => (
                      <label key={st}>
                        <input
                          type="checkbox"
                          checked={(colFilters[s.field] ?? []).includes(st)}
                          onChange={() => toggleFilter(s.field, st)}
                        />
                        <i className={`mini ${STATUS_CLASS[st]}`}>{STATUS_ICONS[st]}</i>
                        {STATUS_LABELS[st]}
                      </label>
                    ))}
                    <button className="clear-filter" onClick={() => clearFilter(s.field)}>Pastro filtrin</button>
                  </div>
                )}
              </th>
            ))}
            <th className="comment-col">
              KOMENTE
              <div className="svc-sub">Shënim për klientin (për këtë periudhë)</div>
            </th>
            <th className="act-col" />
          </tr>
        </thead>
        <tbody>
          {visibleRows.map((row) => {
            const c = row.client!;
            return (
              <tr key={row.id}>
                <td className="client">
                  <div className="client-line">
                    <button className="copy-btn" title="Kopjo emrin" onClick={() => onCopy(c.name, 'Emri')}>⧉</button>
                    <span className="name">{c.name}</span>
                  </div>
                  <div className="client-line sub">
                    <button className="copy-btn" title="Kopjo NIPT-in" onClick={() => onCopy(c.nipt, 'NIPT-i')}>⧉</button>
                    <span className="nipt">NIPT {c.nipt}</span>
                  </div>
                  <div className="client-line sub">
                    <button className="copy-btn" title="Kopjo fjalëkalimin" onClick={() => onCopy(c.password ?? '', 'Fjalëkalimi')}>⧉</button>
                    <span className="pw">{c.password ?? '—'}</span>
                  </div>
                </td>
                {matrix.services.map((s) => {
                  const st = row.statuses[s.field] ?? 'todo';
                  return (
                    <td key={s.field} className="cell">
                      <span
                        className={`badge ${STATUS_CLASS[st]}`}
                        title={`${STATUS_LABELS[st]} — klik: statusi tjetër · klik djathtas: zgjidh`}
                        onClick={() => onRotate(row.id, s.field)}
                        onContextMenu={(e) => { e.preventDefault(); onOpenStatusModal(row.id, s.field); }}
                      >
                        <span className="sq">{STATUS_ICONS[st]}</span>
                        <span className="lbl">{STATUS_LABELS[st]}</span>
                      </span>
                    </td>
                  );
                })}
                <td className="comment">
                  <textarea
                    className="row-comment"
                    rows={2}
                    defaultValue={row.comment ?? ''}
                    placeholder="Komento për këtë klient në këtë periudhë…"
                    onBlur={(e) => { if (e.target.value !== (row.comment ?? '')) onCommentSave(row.id, e.target.value); }}
                  />
                </td>
                <td className="act">
                  <Button variant="primary" size="small" onClick={() => onEditClient(c.id)}>✎ Ndrysho</Button>
                </td>
              </tr>
            );
          })}
          {visibleRows.length === 0 && (
            <tr><td colSpan={matrix.services.length + 3} className="empty">Asnjë klient për këtë filtër.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

function toggleIn(arr: ServiceStatus[], v: ServiceStatus): ServiceStatus[] {
  return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
}

export default ServiceMatrix;
