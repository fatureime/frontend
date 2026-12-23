import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { contractsApi, Contract } from '../../services/api';
import { useAuth } from '../../contexts/useAuth';
import './contracts.scss';

const ContractsPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdminTenant = user?.tenant?.is_admin === true;
  const isAdmin = user?.roles?.includes('ROLE_ADMIN') === true;

  const [contracts, setContracts] = useState<Contract[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const limit = 25;

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await contractsApi.getContracts(page, limit);
      setContracts(res.data);
      setTotal(res.total);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi ngarkimi i kontratave');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    if (user && !isAdminTenant) {
      navigate('/businesses');
      return;
    }
    if (isAdminTenant) load();
  }, [user, isAdminTenant, navigate, load]);

  const handleDelete = async (id: number) => {
    if (!window.confirm('Jeni të sigurt që dëshironi të fshini këtë kontratë?')) return;
    try {
      await contractsApi.deleteContract(id);
      await load();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi fshirja');
    }
  };

  if (!isAdminTenant) return null;

  return (
    <div className="contracts-page">
      <div className="container">
        <div className="page-header">
          <h1>Kontratat</h1>
          <div style={{ display: 'flex', gap: 8 }}>
            {isAdmin && (
              <button className="btn btn-outline" onClick={() => navigate('/contract-templates')}>Shabllonet</button>
            )}
            <button className="btn btn-primary" onClick={() => navigate('/contracts/new')}>+ Kontratë e re</button>
          </div>
        </div>

        {error && <div className="error-message">{error}</div>}

        {loading ? (
          <div className="loading">Duke u ngarkuar...</div>
        ) : contracts.length === 0 ? (
          <div className="empty">Nuk ka kontrata. Krijo të parën.</div>
        ) : (
          <div className="card-list">
            {contracts.map((c) => (
              <div className="card" key={c.id}>
                <div className="name">{c.title}</div>
                <div className="meta">
                  {c.template?.name} · {c.business?.business_name} ·{' '}
                  <span className={`badge ${c.status === 'draft' ? 'draft' : ''}`}>
                    {c.status === 'draft' ? 'Draft' : 'Gjeneruar'}
                  </span>
                </div>
                <div className="actions">
                  <Link className="btn btn-secondary" to={`/contracts/${c.id}`}>Shiko</Link>
                  <Link className="btn btn-outline" to={`/contracts/${c.id}/edit`}>Ndrysho</Link>
                  <button className="btn btn-danger" onClick={() => handleDelete(c.id)}>Fshi</button>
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

export default ContractsPage;
