import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { usersApi, User } from '../../services/api';
import { useAuth } from '../../contexts/useAuth';
import Button from '../../components/Button';
import './UserView.scss';

const UserView = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = currentUser?.roles?.includes('ROLE_ADMIN') === true;

  const loadUser = useCallback(async () => {
    if (!id) return;

    try {
      setLoading(true);
      setError(null);
      const foundUser = await usersApi.getUser(parseInt(id));
      if (foundUser) {
        setUser(foundUser);
      } else {
        setError('Përdoruesi nuk u gjet');
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi ngarkimi i përdoruesit');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (currentUser && !isAdmin) {
      navigate('/businesses');
      return;
    }
    loadUser();
  }, [currentUser, isAdmin, navigate, loadUser]);

  const handleEdit = () => {
    if (id) {
      navigate(`/users/${id}/edit`);
    }
  };

  const handleDelete = async () => {
    if (!id || !user) return;

    if (!window.confirm('Jeni të sigurt që dëshironi të fshini këtë përdorues? Ky veprim nuk mund të zhbëhet.')) {
      return;
    }

    try {
      await usersApi.deleteUser(user.id);
      navigate('/users');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi fshirja e përdoruesit');
    }
  };

  if (loading) {
    return (
      <div className="user-view">
        <div className="container">
          <div className="loading">Duke u ngarkuar përdoruesi...</div>
        </div>
      </div>
    );
  }

  if (error && !user) {
    return (
      <div className="user-view">
        <div className="container">
          <div className="error-message">
            {error}
            <Button onClick={() => navigate('/users')} variant="secondary">
              Kthehu te Lista
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="user-view">
        <div className="container">
          <div className="error-message">Përdoruesi nuk u gjet</div>
        </div>
      </div>
    );
  }

  return (
    <div className="user-view">
      <div className="container">
        <div className="user-view-header">
          <Button onClick={() => navigate('/users')} variant="secondary">
            ← Kthehu te Lista
          </Button>
          <div className="user-view-actions">
            <Button onClick={handleEdit} variant="primary">
              Edit
            </Button>
            {user.id !== currentUser?.id && (
              <Button onClick={handleDelete} variant="danger">
                Delete
              </Button>
            )}
          </div>
        </div>

        {error && (
          <div className="error-message">
            {error}
            <button onClick={() => setError(null)}>×</button>
          </div>
        )}

        <div className="user-view-content">
          <div className="user-details">
            <div className="user-details-header">
              <h2>{user.email}</h2>
              <div className="user-badges">
                {user.roles?.includes('ROLE_ADMIN') && (
                  <span className="badge admin">Menagjues</span>
                )}
                {user.is_active ? (
                  <span className="badge active">Aktiv</span>
                ) : (
                  <span className="badge inactive">Jo Aktiv</span>
                )}
                {!user.email_verified && (
                  <span className="badge unverified">I Paverifikuar</span>
                )}
              </div>
            </div>

            <div className="user-details-body">
              <div className="detail-row">
                <strong>ID:</strong>
                <span>{user.id}</span>
              </div>

              <div className="detail-row">
                <strong>Email:</strong>
                <span>{user.email}</span>
              </div>

              <div className="detail-row">
                <strong>Rolet:</strong>
                <span>{user.roles?.join(', ') || 'ROLE_USER'}</span>
              </div>

              <div className="detail-row">
                <strong>Lejimet e moduleve:</strong>
                <span>
                  {['invoices', 'contracts', 'services']
                    .map((m) => `${m}: ${user.permissions?.[m] ? 'po' : 'jo'}`)
                    .join(' · ')}
                </span>
              </div>

              {user.tenant && (
                <div className="detail-row">
                  <strong>Hapësirëmarrësi:</strong>
                  <span>{user.tenant.name}</span>
                </div>
              )}

              {user.created_at && (
                <div className="detail-row">
                  <strong>Krijuar:</strong>
                  <span>{new Date(user.created_at).toLocaleDateString()}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserView;
