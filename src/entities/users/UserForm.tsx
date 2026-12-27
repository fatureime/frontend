import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { usersApi, tenantsApi, User, Tenant } from '../../services/api';
import { useAuth } from '../../contexts/useAuth';
import Button from '../../components/Button';
import './UserForm.scss';

const UserForm = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const isEditMode = !!id;

  const [, setUser] = useState<User | null>(null);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [formData, setFormData] = useState({
    email: '',
    roles: ['ROLE_USER'],
    is_active: true,
    permissions: { invoices: true, contracts: true, services: false } as Record<string, boolean>,
    tenant_id: null as number | null,
    password: '',
  });
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(isEditMode);
  const [error, setError] = useState<string | null>(null);

  const isAdminTenant = currentUser?.tenant?.is_admin === true;

  const loadTenants = useCallback(async () => {
    if (!isAdminTenant) return;
    try {
      const data = await tenantsApi.getTenants(1, 100);
      setTenants(data.data);
    } catch (err: any) {
      console.error('Failed to load tenants:', err);
    }
  }, [isAdminTenant]);

  const loadUser = useCallback(async () => {
    if (!id) return;

    try {
      setInitialLoading(true);
      setError(null);
      const foundUser = await usersApi.getUser(parseInt(id));
      if (foundUser) {
        setUser(foundUser);
        setFormData({
          email: foundUser.email,
          roles: foundUser.roles || ['ROLE_USER'],
          is_active: foundUser.is_active,
          permissions: foundUser.permissions ?? { invoices: true, contracts: true, services: false },
          tenant_id: foundUser.tenant?.id || null,
          password: '',
        });
      } else {
        setError('Përdoruesi nuk u gjet');
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi ngarkimi i përdoruesit');
    } finally {
      setInitialLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (isEditMode) {
      loadUser();
    }
    if (isAdminTenant) {
      loadTenants();
    }
  }, [isEditMode, loadUser, isAdminTenant, loadTenants]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isEditMode && id) {
        const updateData: any = {
          email: formData.email,
          roles: formData.roles,
          is_active: formData.is_active,
          permissions: formData.permissions,
        };

        // Only include password if provided
        if (formData.password) {
          updateData.password = formData.password;
        }

        // Only include tenant_id if tenants are available (admin tenant users)
        if (tenants.length > 0 && formData.tenant_id) {
          updateData.tenant_id = formData.tenant_id;
        }

        await usersApi.updateUser(parseInt(id), updateData);
        navigate(`/users/${id}`);
      } else {
        navigate('/users');
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi përditësimi i përdoruesit');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    if (isEditMode && id) {
      navigate(`/users/${id}`);
    } else {
      navigate('/users');
    }
  };

  // Scroll to top when error appears
  useEffect(() => {
    if (error) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [error]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;

    if (name === 'roles') {
      // Handle roles as multi-select (for now, simple checkbox for ROLE_ADMIN)
      const roles = formData.roles.includes('ROLE_ADMIN')
        ? ['ROLE_USER']
        : ['ROLE_USER', 'ROLE_ADMIN'];
      setFormData(prev => ({ ...prev, roles }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: type === 'checkbox' ? checked : (type === 'number' ? parseInt(value) || null : value),
      }));
    }
  };

  if (initialLoading) {
    return (
      <div className="user-form">
        <div className="container">
          <div className="loading">Duke u ngarkuar...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="user-form">
      <div className="container">
        <div className="user-form-header">
          <Button onClick={handleCancel} variant="secondary">
            ← Anulo
          </Button>
        </div>
        <h2>Ndrysho Përdoruesin</h2>
        <form onSubmit={handleSubmit}>
          {error && (
            <div className="error-message">
              {error}
            </div>
          )}

        <div className="form-group">
          <label htmlFor="email">Email</label>
          <input
            type="email"
            id="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            required
            disabled={loading}
          />
        </div>

        <div className="form-group">
          <label htmlFor="password">Fjalëkalim i Ri (lëreni bosh për të mbajtur atë aktual)</label>
          <input
            type="password"
            id="password"
            name="password"
            value={formData.password}
            onChange={handleChange}
            disabled={loading}
            minLength={8}
          />
          <small>Minimum 8 karaktere</small>
        </div>

        <div className="form-group">
          <label className="checkbox-label">
            <input
              type="checkbox"
              name="is_admin"
              checked={formData.roles.includes('ROLE_ADMIN')}
              onChange={(e) => {
                const roles = e.target.checked
                  ? ['ROLE_USER', 'ROLE_ADMIN']
                  : ['ROLE_USER'];
                setFormData(prev => ({ ...prev, roles }));
              }}
              disabled={loading}
            />
            <span>Përdorues Menagjues (mund të menaxhojë përdoruesit)</span>
          </label>
        </div>

        <div className="form-group">
          <label className="checkbox-label">
            <input
              type="checkbox"
              name="is_active"
              checked={formData.is_active}
              onChange={handleChange}
              disabled={loading}
            />
            <span>Aktiv</span>
          </label>
        </div>

        <fieldset className="permissions-fieldset">
          <legend>Lejimet e moduleve (permissions)</legend>
          {(['invoices', 'contracts', 'services'] as const).map((mod) => (
            <label className="checkbox-label" key={mod}>
              <input
                type="checkbox"
                checked={formData.permissions[mod] ?? false}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    permissions: { ...prev.permissions, [mod]: e.target.checked },
                  }))
                }
                disabled={loading}
              />
              <span>
                {mod === 'invoices' && 'Sistemi i faturave'}
                {mod === 'contracts' && 'Sistemi i kontratave'}
                {mod === 'services' && 'Shërbimet mujore (service tracker) — vetëm në tenant-in kryesor; kërkon fjalëkalim në hyrje'}
              </span>
            </label>
          ))}
        </fieldset>

        {tenants.length > 0 && (
          <div className="form-group">
            <label htmlFor="tenant_id">Hapësirëmarrësi</label>
            <select
              id="tenant_id"
              name="tenant_id"
              value={formData.tenant_id || ''}
              onChange={handleChange}
              disabled={loading}
            >
              <option value="">Zgjidh Hapësirëmarrësin</option>
              {tenants.map((tenant) => (
                <option key={tenant.id} value={tenant.id}>
                  {tenant.name}
                </option>
              ))}
            </select>
          </div>
        )}

          <div className="form-actions">
            <Button type="submit" variant="primary" disabled={loading}>
              {loading ? 'Duke u ruajtur...' : 'Ruaj Ndryshimet'}
            </Button>
            <Button type="button" variant="secondary" onClick={handleCancel} disabled={loading}>
              Anulo
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default UserForm;
