import { useEffect, useState } from 'react';
import { clientsApi } from '../../services/api';
import Button from '../../components/Button';

interface Props {
  mode: 'add' | 'edit';
  clientId?: number;
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
}

const ClientModal = ({ mode, clientId, onClose, onSaved, onDeleted }: Props) => {
  const [name, setName] = useState('');
  const [nipt, setNipt] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (mode === 'edit' && clientId) {
      clientsApi.getClients().then((list) => {
        const c = list.find((x) => x.id === clientId);
        if (c) {
          setName(c.name);
          setNipt(c.nipt);
          setUsername(c.username ?? '');
          setPassword(c.password ?? '');
        }
      });
    }
  }, [mode, clientId]);

  const save = async () => {
    if (!name.trim() || !nipt.trim()) {
      setError('Emri dhe NIPT-i janë të detyrueshme');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (mode === 'edit' && clientId) {
        await clientsApi.updateClient(clientId, {
          name: name.trim(),
          nipt: nipt.trim(),
          username: username.trim() || null,
          password: password || null,
        });
      } else {
        await clientsApi.createClient({
          name: name.trim(),
          nipt: nipt.trim(),
          username: username.trim() || undefined,
          password: password || undefined,
        });
      }
      onSaved();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { error?: string } } };
      setError(err.response?.data?.error ?? 'Gabim gjatë ruajtjes.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!clientId) return;
    setBusy(true);
    try {
      await clientsApi.deleteClient(clientId);
      onDeleted();
    } catch {
      setError('Gabim gjatë fshirjes.');
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay open" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{mode === 'edit' ? `Ndrysho klientin — ${name || ''}` : 'Shto klient të ri'}</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <div className="hint">
            Klienti ruhet në tabelën e vet <b>client</b> (në tenant-in aktual). Për periudhën aktuale
            të 6 shërbimet krijohen automatikisht si <b>Për tu bërë</b>.
          </div>
          <div className="field">
            <label>Emri i biznesit *</label>
            <input value={name} placeholder="p.sh. ALBUS SH.P.K" onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label>NIPT *</label>
            <input value={nipt} placeholder="p.sh. 810198160" onChange={(e) => setNipt(e.target.value)} />
          </div>
          <div className="field">
            <label>Username (për hyrje në sistemin e klientit)</label>
            <input value={username} placeholder="p.sh. 810198160" onChange={(e) => setUsername(e.target.value)} />
          </div>
          <div className="field">
            <label>Fjalëkalimi (do të shfaqet në matricë me buton kopje)</label>
            <input value={password} placeholder="p.sh. 73A5c12b" onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && <div className="gate-error">{error}</div>}
        </div>
        <div className="modal-foot">
          {mode === 'edit' && (
            confirmDelete ? (
              <Button variant="danger" size="medium" disabled={busy} onClick={remove}>
                Konfirmo fshirjen
              </Button>
            ) : (
              <Button variant="danger" size="medium" disabled={busy} onClick={() => setConfirmDelete(true)} style={{ marginRight: 'auto' }}>
                Fshi klientin
              </Button>
            )
          )}
          <Button variant="secondary" size="medium" onClick={onClose}>Anulo</Button>
          <Button variant="primary" size="medium" disabled={busy} onClick={save}>
            {mode === 'edit' ? 'Ruaj ndryshimet' : 'Krijo klientin'}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ClientModal;
