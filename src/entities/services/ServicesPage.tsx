import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../contexts/useAuth';
import {
  clientServicePeriodsApi,
  servicePeriodsApi,
  type MatrixPayload,
  type ServicePeriod,
  type ServiceStatus,
} from '../../services/api';
import Button from '../../components/Button';
import ServiceMatrix from './ServiceMatrix';
import StatusPickerModal from './StatusPickerModal';
import ClientModal from './ClientModal';
import './services.scss';

const IDLE_MS = 30 * 60 * 1000; // 30 min inactivity → leave the tracker

type StatusModalState = { rowId: number; field: string } | null;
type ClientModalState = { mode: 'add' } | { mode: 'edit'; clientId: number } | null;

const ServicesPage = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [periods, setPeriods] = useState<ServicePeriod[]>([]);
  const [matrix, setMatrix] = useState<MatrixPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [search, setSearch] = useState('');
  const [onlyTodo, setOnlyTodo] = useState(false);
  const [colFilters, setColFilters] = useState<Record<string, ServiceStatus[]>>({});
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);

  const [statusModal, setStatusModal] = useState<StatusModalState>(null);
  const [clientModal, setClientModal] = useState<ClientModalState>(null);

  const isAdmin = user?.roles?.includes('ROLE_ADMIN') ?? false;
  const periodParam = searchParams.get('period');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2600);
  }, []);

  // Single source of truth for the selected period is the ?period= URL param.
  // selectedPeriod is derived from the periods list (URL label, else latest).
  const selectedPeriod = useMemo(
    () => (periodParam ? periods.find((p) => p.label === periodParam) : undefined) ?? periods[0] ?? null,
    [periods, periodParam]
  );
  const periodId = selectedPeriod?.id ?? null;

  const loadPeriods = useCallback(async () => {
    const list = await servicePeriodsApi.getPeriods();
    setPeriods(list);
    return list;
  }, []);

  // keep the URL in sync when the param is missing or names an unknown period
  useEffect(() => {
    if (periods.length > 0 && selectedPeriod && selectedPeriod.label !== periodParam) {
      setSearchParams({ period: selectedPeriod.label }, { replace: true });
    }
  }, [periods, selectedPeriod, periodParam, setSearchParams]);

  // browser tab title while on this page
  useEffect(() => {
    document.title = 'Shërbime mujore - Fatureime';
    return () => {
      document.title = 'Fatureime';
    };
  }, []);

  const loadMatrix = useCallback(async (pid: number) => {
    setLoading(true);
    setError('');
    try {
      const data = await clientServicePeriodsApi.getMatrix(pid);
      setMatrix(data);
    } catch {
      setError('S’u arrit të ngarkohet matrica.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPeriods().catch(() => setError('S’u arrit të ngarkohen periudhat.'));
  }, [loadPeriods]);

  useEffect(() => {
    if (periodId) loadMatrix(periodId);
  }, [periodId, loadMatrix]);

  // 30-min idle → main page "/"; if no access to it → logout
  const lastActivity = useRef(Date.now());
  useEffect(() => {
    const touch = () => { lastActivity.current = Date.now(); };
    ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'].forEach((ev) =>
      document.addEventListener(ev, touch, { passive: true })
    );
    const t = window.setInterval(() => {
      if (Date.now() - lastActivity.current > IDLE_MS) {
        if (user?.tenant?.is_admin) {
          navigate('/', { replace: true });
        } else {
          logout();
          navigate('/login', { replace: true });
        }
      }
    }, 5000);
    return () => {
      ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'].forEach((ev) =>
        document.removeEventListener(ev, touch)
      );
      window.clearInterval(t);
    };
  }, [user, navigate, logout]);

  const reload = useCallback(() => {
    if (periodId) loadMatrix(periodId);
  }, [periodId, loadMatrix]);

  const onRotate = async (rowId: number, field: string) => {
    const updated = await clientServicePeriodsApi.rotate(rowId, field);
    setMatrix((m) =>
      m ? { ...m, rows: m.rows.map((r) => (r.id === rowId ? { ...r, statuses: updated.statuses } : r)) } : m
    );
    showToast('Statusi u rrotullua ✓');
  };

  const onStatusPicked = async (rowId: number, field: string, status: ServiceStatus) => {
    const updated = await clientServicePeriodsApi.updateStatus(rowId, field, status);
    setMatrix((m) =>
      m ? { ...m, rows: m.rows.map((r) => (r.id === rowId ? { ...r, statuses: updated.statuses } : r)) } : m
    );
    setStatusModal(null);
    showToast('Statusi u ndryshua ✓');
  };

  const onCommentSave = async (rowId: number, comment: string) => {
    const updated = await clientServicePeriodsApi.updateComment(rowId, comment);
    setMatrix((m) =>
      m ? { ...m, rows: m.rows.map((r) => (r.id === rowId ? { ...r, comment: updated.comment } : r)) } : m
    );
    showToast('Komenti u ruajt ✓');
  };

  const onAddNextPeriod = async () => {
    setPeriodMenuOpen(false);
    try {
      const newPeriod = await servicePeriodsApi.rollover();
      await loadPeriods();
      // only the URL changes; selectedPeriod/periodId derive from it — no state race
      setSearchParams({ period: newPeriod.label }, { replace: true });
      showToast(`Perioda ${newPeriod.label} u krijua — të gjitha shërbimet "Për tu bërë"`);
    } catch {
      showToast('Gabim gjatë krijimit të periodës.');
    }
  };

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showToast(`${label} "${value}" u kopjua ✓`);
    } catch {
      showToast('Kopjimi dështoi');
    }
  };

  return (
    <div className="services-page">
      <div className="services-toolbar">
        <div className="services-toolbar-left">
          <h1>Shërbimet mujore</h1>
          <div className="period-dd">
            <button className="select-btn" onClick={() => setPeriodMenuOpen((o) => !o)}>
              {selectedPeriod?.label ?? '—'} ▾
            </button>
            {periodMenuOpen && (
              <div className="period-menu">
                {periods.map((p) => (
                  <div
                    key={p.id}
                    className={`period-item ${p.id === periodId ? 'on' : ''}`}
                    onClick={() => {
                      setSearchParams({ period: p.label }, { replace: true });
                      setPeriodMenuOpen(false);
                    }}
                  >
                    {p.label}
                  </div>
                ))}
                {isAdmin && periods.length > 0 && (
                  <>
                    <div className="period-sep" />
                    <button className="period-add" onClick={onAddNextPeriod}>
                      + Periudha tjetër (nga {periods[0]?.label})
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="services-toolbar-right">
          <Button variant="primary" size="medium" onClick={() => setClientModal({ mode: 'add' })}>+ Shto klient</Button>
          <Button
            variant="secondary"
            size="medium"
            onClick={() => {
              if (periodId) {
                const token = localStorage.getItem('auth_token');
                // export needs the JWT header — use fetch + blob instead of a plain link
                fetch(clientServicePeriodsApi.exportUrl(periodId), {
                  headers: { Authorization: `Bearer ${token ?? ''}` },
                })
                  .then((r) => r.blob())
                  .then((blob) => {
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = `RAPORTI_BIZNESEVE_${selectedPeriod?.label ?? 'period'}.xlsx`;
                    link.click();
                    URL.revokeObjectURL(url);
                    showToast('XLSX u shkarkua ✓');
                  });
              }
            }}
          >
            ⇩ Eksporto XLSX
          </Button>
        </div>
      </div>

      <div className="services-filters">
        <input
          className="search-input"
          placeholder="Kërko klient (emër ose NIPT)…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <label className="check-row">
          <input type="checkbox" checked={onlyTodo} onChange={(e) => setOnlyTodo(e.target.checked)} />
          Vetëm klientët me punë <b>&nbsp;për tu bërë</b>
        </label>
        <div className="legend">
          <span><i className="mini badge--todo" /> Për tu bërë</span>
          <span><i className="mini badge--done">✓</i> E kryer</span>
          <span><i className="mini badge--zero">0</i> Vlera zero</span>
          <span><i className="mini badge--na">–</i> Nuk ka nevojë</span>
        </div>
      </div>

      {loading && <div className="services-loading">Duke ngarkuar…</div>}
      {error && <div className="services-error">{error}</div>}

      {matrix && (
        <ServiceMatrix
          matrix={matrix}
          search={search}
          onlyTodo={onlyTodo}
          colFilters={colFilters}
          setColFilters={setColFilters}
          onRotate={onRotate}
          onOpenStatusModal={(rowId, field) => setStatusModal({ rowId, field })}
          onCommentSave={onCommentSave}
          onEditClient={(clientId) => setClientModal({ mode: 'edit', clientId })}
          onCopy={copyText}
        />
      )}

      {statusModal && matrix && (
        <StatusPickerModal
          service={matrix.services.find((s) => s.field === statusModal.field)!}
          clientName={matrix.rows.find((r) => r.id === statusModal.rowId)?.client?.name ?? ''}
          periodLabel={selectedPeriod?.label ?? ''}
          current={matrix.rows.find((r) => r.id === statusModal.rowId)?.statuses[statusModal.field] ?? 'todo'}
          onPick={(status) => onStatusPicked(statusModal.rowId, statusModal.field, status)}
          onClose={() => setStatusModal(null)}
        />
      )}

      {clientModal && (
        <ClientModal
          mode={clientModal.mode}
          clientId={clientModal.mode === 'edit' ? clientModal.clientId : undefined}
          onClose={() => setClientModal(null)}
          onSaved={() => { setClientModal(null); reload(); showToast('Klienti u ruajt ✓'); }}
          onDeleted={() => { setClientModal(null); reload(); showToast('Klienti u fshi ✓'); }}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
};

export default ServicesPage;
