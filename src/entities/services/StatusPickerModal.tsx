import { SERVICE_STATUSES, type ServiceFieldDef, type ServiceStatus } from '../../services/api';
import { STATUS_CLASS, STATUS_ICONS, STATUS_LABELS } from './servicesConstants';
import Button from '../../components/Button';

interface Props {
  service: ServiceFieldDef;
  clientName: string;
  periodLabel: string;
  current: ServiceStatus;
  onPick: (status: ServiceStatus) => void;
  onClose: () => void;
}

const StatusPickerModal = ({ service, clientName, periodLabel, current, onPick, onClose }: Props) => {
  return (
    <div className="modal-overlay open" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{clientName} · {service.code}</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <div className="hint">{service.label} — perioda {periodLabel} — zgjidh statusin e ri:</div>
          <div className="status-picker">
            {SERVICE_STATUSES.map((st) => (
              <div
                key={st}
                className={`pick ${st === current ? 'on' : ''}`}
                onClick={() => onPick(st)}
              >
                <span className={`sq ${STATUS_CLASS[st]}`}>{STATUS_ICONS[st]}</span>
                <span className="t">{STATUS_LABELS[st]}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="modal-foot">
          <Button variant="primary" size="medium" onClick={onClose}>Mbyll</Button>
        </div>
      </div>
    </div>
  );
};

export default StatusPickerModal;
