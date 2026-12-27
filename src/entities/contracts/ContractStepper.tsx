import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams, useParams } from 'react-router-dom';
import { contractTemplatesApi, contractsApi, ContractTemplate, Contract } from '../../services/api';
import { useAuth } from '../../contexts/useAuth';
import './contracts.scss';

type VarType = 'text' | 'date' | 'currency';

// Declared {{name:type}} wins; otherwise infer from the variable name
const inputTypeFor = (name: string, declared?: string): VarType => {
  if (declared === 'date') return 'date';
  if (declared === 'currency') return 'currency';
  if (declared === 'text') return 'text';
  if (/date|data/i.test(name)) return 'date';
  if (/amount|cmimi|price|shuma|total|pagesa|paga/i.test(name)) return 'currency';
  return 'text';
};

const labelFor = (name: string): string =>
  name.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * Mobile-first variable stepper: one {{variable}} per screen, big input,
 * progress bar, autosaved draft on the server, live preview pane (desktop).
 * Used for both creating (/contracts/new/fill?templateId=&businessId=)
 * and editing (/contracts/:id/edit) contracts.
 */
const ContractStepper = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const isAdminTenant = user?.tenant?.is_admin === true;

  const isEdit = !!id;
  const templateIdParam = searchParams.get('templateId');
  const businessIdParam = searchParams.get('businessId');

  const [template, setTemplate] = useState<ContractTemplate | null>(null);
  const [contract, setContract] = useState<Contract | null>(null);
  const [variables, setVariables] = useState<Record<string, string>>({});
  const [step, setStep] = useState(0);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const vars = useMemo(() => template?.variables ?? [], [template]);
  const types = useMemo(() => template?.variable_types ?? (contract?.template?.variable_types ?? {}), [template, contract]);

  const contractIdParam = searchParams.get('contractId');

  const load = useCallback(async () => {
    // resume an in-progress draft instead of starting over
    if (contractIdParam && contract && contract.id === parseInt(contractIdParam)) return;
    // edit mode: the contract is already in state — reloading would loop
    // (setContract -> new `contract` ref -> new `load` -> effect refires)
    if (isEdit && id && contract && contract.id === parseInt(id)) return;
    try {
      setLoading(true);
      if (isEdit && id) {
        const c = await contractsApi.getContract(parseInt(id));
        setContract(c);
        setVariables(c.variables || {});
        const t = await contractTemplatesApi.getTemplate(c.template!.id);
        setTemplate(t);
      } else if (contractIdParam) {
        const c = await contractsApi.getContract(parseInt(contractIdParam));
        setContract(c);
        setVariables(c.variables || {});
        const t = await contractTemplatesApi.getTemplate(c.template!.id);
        setTemplate(t);
      } else if (templateIdParam) {
        const t = await contractTemplatesApi.getTemplate(parseInt(templateIdParam));
        setTemplate(t);
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi ngarkimi');
    } finally {
      setLoading(false);
    }
  }, [id, isEdit, templateIdParam, contractIdParam, contract]);

  useEffect(() => {
    if (user && !isAdminTenant) {
      navigate('/businesses');
      return;
    }
    if (isAdminTenant) load();
  }, [user, isAdminTenant, navigate, load]);

  const persist = useCallback(async (vars: Record<string, string>): Promise<number | null> => {
    // Create the draft ONCE, then update the same row on every step —
    // never create a new contract per step.
    if (contract) {
      const updated = await contractsApi.updateContract(contract.id, { variables: vars });
      setContract(updated);
      return updated.id;
    }
    if (!templateIdParam || !businessIdParam) return null;
    const created = await contractsApi.createContract({
      template_id: parseInt(templateIdParam),
      business_id: parseInt(businessIdParam),
      title: template?.name || 'Kontratë',
      variables: vars,
    });
    setContract(created);
    // keep the draft id in the URL so a refresh resumes this draft
    setSearchParams((prev) => {
      prev.set('contractId', String(created.id));
      return prev;
    }, { replace: true });
    return created.id;
  }, [contract, templateIdParam, businessIdParam, template, setSearchParams]);

  // Live preview from step 1: contract preview when a draft exists,
  // otherwise render the template directly with current variables
  const loadPreview = useCallback(async () => {
    try {
      const res = contract
        ? await contractsApi.getPreview(contract.id)
        : await contractTemplatesApi.previewTemplate(parseInt(templateIdParam ?? '0'), variables);
      setPreviewHtml(res.html);
    } catch {
      // preview is best-effort
    }
  }, [contract, templateIdParam, variables]);

  useEffect(() => {
    const t = setTimeout(loadPreview, 300);
    return () => clearTimeout(t);
  }, [loadPreview]);

  const handleNext = async () => {
    try {
      setSaving(true);
      setError(null);
      const cid = await persist(variables);
      if (step < vars.length - 1) {
        setStep(step + 1);
        window.scrollTo({ top: 0 });
      } else {
        // last step: go to the contract page (PDF already generated server-side)
        if (cid) navigate(`/contracts/${cid}`);
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi ruajtja');
    } finally {
      setSaving(false);
    }
  };

  const handleBack = () => {
    if (step > 0) {
      setStep(step - 1);
      window.scrollTo({ top: 0 });
    } else {
      navigate(isEdit ? `/contracts/${id}` : '/contracts/new');
    }
  };

  const setVar = (name: string, value: string) => {
    setVariables((prev) => ({ ...prev, [name]: value }));
  };

  if (!isAdminTenant) return null;
  if (loading || !template) {
    return <div className="stepper"><div className="container"><div className="loading">Duke u ngarkuar...</div></div></div>;
  }

  const current = vars[step];
  const type: VarType = current ? inputTypeFor(current, types[current]) : 'text';
  const filled = vars.filter((v) => (variables[v] ?? '').trim() !== '').length;

  return (
    <div className="stepper">
      <div className="container">
        <div className="page-header">
          <h1>{template.name}{isEdit && contract ? ` — #${contract.id}` : ''}</h1>
        </div>
        {error && <div className="error-message">{error}</div>}

        <div className="split">
          <div className="fill-pane">
            <div className="progress"><div style={{ width: `${((step + 1) / Math.max(vars.length, 1)) * 100}%` }} /></div>
            <div className="pcount">{Math.min(step + 1, vars.length)} / {vars.length} · të plotësuara: {filled}</div>

            {current && (
              <>
                <div className="var-label">{labelFor(current)}</div>
                <div className="var-hint">
                  variabla: {'{{' + current + (types[current] && types[current] !== 'text' ? ':' + types[current] : '') + '}}'}
                  {types[current] && types[current] !== 'text' && <> · <b>{types[current]}</b></>}
                </div>
                {type === 'currency' ? (
                  <div style={{ position: 'relative' }}>
                    <input
                      className="var-input"
                      type="number"
                      step="0.01"
                      min="0"
                      autoFocus
                      placeholder="0.00"
                      value={variables[current] ?? ''}
                      onChange={(e) => setVar(current, e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') handleNext(); }}
                    />
                    <span style={{ position: 'absolute', right: 16, top: '50%', transform: 'translateY(-50%)', color: '#5f6368', fontSize: 18 }}>€</span>
                  </div>
                ) : (
                  <input
                    className="var-input"
                    type={type === 'date' ? 'date' : 'text'}
                    autoFocus
                    value={variables[current] ?? ''}
                    onChange={(e) => setVar(current, e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleNext(); }}
                  />
                )}
              </>
            )}

            <div className="btn-row">
              <button className="btn btn-outline" onClick={handleBack}>‹ Prapa</button>
              <button className="btn btn-primary" onClick={handleNext} disabled={saving}>
                {saving ? 'Duke u ruajtur...' : step < vars.length - 1 ? 'Vazhdo →' : 'Gjenero PDF →'}
              </button>
            </div>
            <div className="autosave">Draft-i ruhet automatikisht në server.</div>
          </div>

          {previewHtml && (
            <div className="preview-pane">
              <div className="doc" dangerouslySetInnerHTML={{ __html: previewHtml }} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ContractStepper;
