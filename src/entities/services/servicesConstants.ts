import type { ServiceStatus } from '../../services/api';

/** Display labels (1-2 words) per status, Albanian UI */
export const STATUS_LABELS: Record<ServiceStatus, string> = {
  todo: 'Për tu bërë',
  done: 'E kryer',
  zero: 'Vlera zero',
  not_needed: 'Nuk ka nevojë',
};

/** Badge icon per status (todo = empty box, not_needed = –) */
export const STATUS_ICONS: Record<ServiceStatus, string> = {
  todo: '',
  done: '✓',
  zero: '0',
  not_needed: '–',
};

/** Badge CSS modifier per status */
export const STATUS_CLASS: Record<ServiceStatus, string> = {
  todo: 'badge--todo',
  done: 'badge--done',
  zero: 'badge--zero',
  not_needed: 'badge--na',
};
