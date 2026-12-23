import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { contractTemplatesApi, ContractTemplate } from '../../services/api';
import { useAuth } from '../../contexts/useAuth';
import WysiwygEditor from '../../components/WysiwygEditor';
import '../contracts/contracts.scss';

// {{name}} or {{name:type}} -> [{name, type}]
const extractVars = (html: string): { name: string; type: string }[] => {
  const found = [...html.matchAll(/\{\{\s*([^{}:]+?)\s*(?::\s*([a-zA-Z]+)\s*)?\}\}/gu)]
    .map((m) => ({ name: m[1].trim(), type: (m[2] || 'text').toLowerCase() }));
  const seen = new Map<string, string>();
  for (const v of found) if (!seen.has(v.name)) seen.set(v.name, v.type);
  return [...seen.entries()].map(([name, type]) => ({ name, type }));
};

const ContractTemplateForm = () => {
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdminTenant = user?.tenant?.is_admin === true;
  // Templates are managed in the admin area only
  const canManageTemplates = isAdminTenant && user?.roles?.includes('ROLE_ADMIN') === true;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [content, setContent] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(isEdit);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const t: ContractTemplate = await contractTemplatesApi.getTemplate(parseInt(id));
      setName(t.name);
      setDescription(t.description || '');
      setContent(t.content);
      setIsActive(t.is_active);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Shablloni nuk u gjet');
    } finally {
      setInitialLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (user && !isAdminTenant) {
      navigate('/businesses');
      return;
    }
    if (user && isAdminTenant && !canManageTemplates) {
      navigate('/contracts');
      return;
    }
    load();
  }, [user, isAdminTenant, canManageTemplates, navigate, load]);

  const handleSave = async () => {
    try {
      setLoading(true);
      setError(null);
      const payload = { name, description: description || null, content, is_active: isActive };
      if (isEdit) {
        await contractTemplatesApi.updateTemplate(parseInt(id!), payload);
      } else {
        await contractTemplatesApi.createTemplate(payload);
      }
      navigate('/contract-templates');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi ruajtja');
    } finally {
      setLoading(false);
    }
  };

  if (!isAdminTenant || !canManageTemplates) return null;
  if (initialLoading) return <div className="templates-page"><div className="container"><div className="loading">Duke u ngarkuar...</div></div></div>;

  const vars = extractVars(content);

  return (
    <div className="template-form">
      <div className="container">
        <div className="page-header">
          <h1>{isEdit ? 'Ndrysho shabllonin' : 'Shabllon i ri'}</h1>
        </div>
        {error && <div className="error-message">{error}</div>}
        <div className="form-body">
          <div className="form-main">
            <div className="field">
              <label>Emri i shabllonit</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="p.sh. Kontratë Shitjeje" />
            </div>
            <div className="field">
              <label>Përshkrimi (opsionale)</label>
              <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="field">
              <label>Përmbajtja — shto variabla me butonin {'{{+}}'} variabël</label>
              <div className="editor-wrap">
                <WysiwygEditor content={content} onChange={setContent} placeholder="Shkruaj kontratën..." />
              </div>
            </div>
            <div className="field">
              <label>
                <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} /> Aktiv
              </label>
            </div>
            <div className="form-actions">
              <button className="btn btn-primary" onClick={handleSave} disabled={loading || !name.trim() || !content.trim()}>
                {loading ? 'Duke u ruajtur...' : 'Ruaj shabllonin'}
              </button>
              <button className="btn btn-outline" onClick={() => navigate('/contract-templates')}>Anulo</button>
            </div>
          </div>
          <div className="var-sidebar">
            <h4>Variablat ({vars.length})</h4>
            {vars.length === 0 && <div className="meta">Asnjë variabël ende.</div>}
            {vars.map((v) => (
              <span className="var-chip" key={v.name} title={v.type}>
                {'{{' + v.name + (v.type !== 'text' ? ':' + v.type : '') + '}}'}
                {v.type !== 'text' && <em style={{ fontStyle: 'normal', opacity: .6 }}> · {v.type}</em>}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ContractTemplateForm;
