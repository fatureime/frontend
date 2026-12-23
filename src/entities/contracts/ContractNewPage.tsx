import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { businessesApi, contractTemplatesApi, ContractTemplate, Business } from '../../services/api';
import { useAuth } from '../../contexts/useAuth';
import './contracts.scss';

const ContractNewPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdminTenant = user?.tenant?.is_admin === true;
  const isAdmin = user?.roles?.includes('ROLE_ADMIN') === true;

  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [templates, setTemplates] = useState<ContractTemplate[]>([]);
  const [businessId, setBusinessId] = useState<number | null>(null);
  const [templateId, setTemplateId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [b, t] = await Promise.all([
        businessesApi.getBusinesses(1, 100),
        contractTemplatesApi.getTemplates(1, 100),
      ]);
      setBusinesses(b.data);
      setTemplates(t.data.filter((x) => x.is_active));
      if (b.data.length > 0) setBusinessId(b.data[0].id);
      if (t.data.some((x) => x.is_active)) setTemplateId(t.data.find((x) => x.is_active)!.id);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi ngarkimi');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user && !isAdminTenant) {
      navigate('/businesses');
      return;
    }
    if (isAdminTenant) load();
  }, [user, isAdminTenant, navigate, load]);

  if (!isAdminTenant) return null;

  return (
    <div className="contracts-page">
      <div className="container">
        <div className="page-header"><h1>Kontratë e re</h1></div>
        {error && <div className="error-message">{error}</div>}
        {loading ? (
          <div className="loading">Duke u ngarkuar...</div>
        ) : (
          <>
            <h3 style={{ marginBottom: 8 }}>Zgjidh biznesin (palën):</h3>
            <div className="card-list" style={{ marginBottom: 20 }}>
              {businesses.map((b) => (
                <div
                  className="card"
                  key={b.id}
                  style={{ borderColor: businessId === b.id ? '#1a73e8' : undefined, cursor: 'pointer' }}
                  onClick={() => setBusinessId(b.id)}
                >
                  <div className="name">{b.business_name}</div>
                  <div className="meta">{b.fiscal_number || b.unique_identifier_number || ''}</div>
                </div>
              ))}
            </div>

            <h3 style={{ marginBottom: 8 }}>Zgjidh shabllonin:</h3>
            {templates.length === 0 ? (
              <div className="empty">
                Nuk ka shabllone aktive.{' '}
                {isAdmin && (
                  <button className="btn btn-secondary" onClick={() => navigate('/contract-templates/create')}>Krijo shabllon</button>
                )}
              </div>
            ) : (
              <div className="card-list">
                {templates.map((t) => (
                  <div
                    className="card"
                    key={t.id}
                    style={{ borderColor: templateId === t.id ? '#1a73e8' : undefined, cursor: 'pointer' }}
                    onClick={() => setTemplateId(t.id)}
                  >
                    <div className="name">{t.name}</div>
                    <div className="meta">{t.variables.length} variabla</div>
                  </div>
                ))}
              </div>
            )}

            <div style={{ marginTop: 20 }}>
              <button
                className="btn btn-primary"
                disabled={!businessId || !templateId}
                onClick={() => navigate(`/contracts/new/fill?templateId=${templateId}&businessId=${businessId}`)}
              >
                Fillo plotësimin →
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default ContractNewPage;
