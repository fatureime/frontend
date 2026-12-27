import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { contractsApi, Contract } from '../../services/api';
import { useAuth } from '../../contexts/useAuth';
import './contracts.scss';

const ContractViewPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdminTenant = user?.tenant?.is_admin === true;

  const [contract, setContract] = useState<Contract | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showIncompleteModal, setShowIncompleteModal] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      const c = await contractsApi.getContract(parseInt(id));
      setContract(c);
      if (c.has_pdf) {
        const { blob } = await contractsApi.downloadPdf(c.id);
        setPdfUrl(window.URL.createObjectURL(blob));
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Kontrata nuk u gjet');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (user && !isAdminTenant) {
      navigate('/businesses');
      return;
    }
    if (isAdminTenant) load();
  }, [user, isAdminTenant, navigate, load]);

  useEffect(() => () => {
    if (pdfUrl) window.URL.revokeObjectURL(pdfUrl);
  }, [pdfUrl]);

  const doDownload = async () => {
    if (!contract) return;
    try {
      setDownloading(true);
      const { blob, filename } = await contractsApi.downloadPdf(contract.id);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi shkarkimi i PDF-së');
    } finally {
      setDownloading(false);
    }
  };

  // Unfilled template variables of this contract
  const missingVars = contract
    ? (contract.template?.variables ?? []).filter((v) => !((contract.variables?.[v] ?? '').trim()))
    : [];

  // Download works even for drafts (the PDF is generated on demand);
  // incomplete contracts only get a warning modal first.
  const handleDownloadClick = () => {
    if (missingVars.length > 0) {
      setShowIncompleteModal(true);
    } else {
      doDownload();
    }
  };

  if (!isAdminTenant) return null;
  if (loading) return <div className="contract-view"><div className="container"><div className="loading">Duke u ngarkuar...</div></div></div>;
  if (!contract) return <div className="contract-view"><div className="container"><div className="error-message">{error || 'Nuk u gjet'}</div></div></div>;

  return (
    <div className="contract-view">
      <div className="container">
        <div className="view-split">
          <div className="pdf-pane">
            {pdfUrl ? (
              <iframe className="pdf-frame" src={pdfUrl} title="PDF e kontratës" />
            ) : (
              <div className="loading">Nuk ka PDF të gjeneruar ende.</div>
            )}
          </div>
          <div className="meta-pane">
            <h1>Kontrata #{contract.id}</h1>
            <div className="m">
              {contract.template?.name} · {contract.business?.business_name} ·{' '}
              <span className={`badge ${contract.status === 'draft' ? 'draft' : ''}`}>
                {contract.status === 'draft' ? 'Draft' : 'Gjeneruar'}
              </span>
            </div>
            <h4 style={{ fontSize: 11, textTransform: 'uppercase', color: '#5f6368', marginBottom: 6 }}>Variablat</h4>
            <div className="chips">
              {Object.entries(contract.variables).map(([k, v]) => (
                <span className="chip" key={k}>{k}: {v}</span>
              ))}
            </div>
            <div className="actions">
              <Link className="btn btn-secondary" to={`/contracts/${contract.id}/edit`}>Ndrysho variablat</Link>
              <button className="btn btn-primary" onClick={handleDownloadClick} disabled={downloading}>
                {downloading ? 'Duke u shkarkuar...' : 'Shkarko PDF'}
              </button>
              <button className="btn btn-outline" onClick={() => navigate('/contracts')}>← Kontratat</button>
            </div>
          </div>
        </div>
      </div>

      {showIncompleteModal && (
        <div className="modal-overlay" onClick={() => setShowIncompleteModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Variabla të paplotësuara</h3>
            <p>
              Jo të gjitha variablat janë të plotësuara: <b>{missingVars.join(', ')}</b>.
              PDF-ja do të gjenerohet megjithatë, me ato variabla të zbrazëta.
              Dëshironi të vazhdoni?
            </p>
            <div className="modal-actions">
              <button
                className="btn btn-primary"
                onClick={() => {
                  setShowIncompleteModal(false);
                  doDownload();
                }}
              >
                Shkarko megjithatë
              </button>
              <button className="btn btn-secondary" onClick={() => setShowIncompleteModal(false)}>
                Anulo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ContractViewPage;
