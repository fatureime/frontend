import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { contractTemplatesApi, ContractTemplate } from '../../services/api';
import { useAuth } from '../../contexts/useAuth';
import '../contracts/contracts.scss';

const ContractTemplatesPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdminTenant = user?.tenant?.is_admin === true;
  // Templates are managed in the admin area only
  const canManageTemplates = isAdminTenant && user?.roles?.includes('ROLE_ADMIN') === true;

  const [templates, setTemplates] = useState<ContractTemplate[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const limit = 25;

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await contractTemplatesApi.getTemplates(page, limit);
      setTemplates(res.data);
      setTotal(res.total);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi ngarkimi i shablloneve');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    if (user && !isAdminTenant) {
      navigate('/businesses');
      return;
    }
    if (user && isAdminTenant && !canManageTemplates) {
      navigate('/contracts');
      return;
    }
    if (canManageTemplates) load();
  }, [user, isAdminTenant, canManageTemplates, navigate, load]);

  const handleDelete = async (id: number) => {
    if (!window.confirm('Jeni të sigurt që dëshironi të fshini këtë shabllon?')) return;
    try {
      await contractTemplatesApi.deleteTemplate(id);
      await load();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi fshirja');
    }
  };

  if (!isAdminTenant || !canManageTemplates) return null;

  return (
    <div className="templates-page">
      <div className="container">
        <div className="page-header">
          <h1>Modelet e Kontratave</h1>
          <button className="btn btn-primary" onClick={() => navigate('/contract-templates/create')}>
            + Shabllon i ri
          </button>
        </div>

        {error && <div className="error-message">{error}</div>}

        {loading ? (
          <div className="loading">Duke u ngarkuar...</div>
        ) : templates.length === 0 ? (
          <div className="empty">Nuk ka shabllone. Krijo të parin.</div>
        ) : (
          <div className="card-list">
            {templates.map((t) => (
              <div className="card" key={t.id}>
                <div className="name">{t.name}</div>
                <div className="meta">
                  {t.variables.length} variabla ·{' '}
                  {t.is_active ? <span className="badge">Aktiv</span> : <span className="badge inactive">Joaktiv</span>}
                </div>
                <div className="actions">
                  <Link className="btn btn-secondary" to={`/contract-templates/${t.id}/edit`}>Ndrysho</Link>
                  <button className="btn btn-danger" onClick={() => handleDelete(t.id)}>Fshi</button>
                </div>
              </div>
            ))}
          </div>
        )}

        {total > limit && (
          <div className="pagination">
            <button className="btn btn-outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>‹ Prapa</button>
            <span>Faqe {page} nga {Math.ceil(total / limit)}</span>
            <button className="btn btn-outline" disabled={page * limit >= total} onClick={() => setPage(page + 1)}>Vazhdo ›</button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ContractTemplatesPage;
