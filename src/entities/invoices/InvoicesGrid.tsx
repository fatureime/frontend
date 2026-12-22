import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { 
  Card, CardContent, CardActions, Button, IconButton, Typography, Box, Select, MenuItem, 
  useMediaQuery, useTheme, CircularProgress
} from '@mui/material';
import PrintIcon from '@mui/icons-material/Print';
import VisibilityIcon from '@mui/icons-material/Visibility';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { Invoice, InvoiceStatus } from '../../services/api';
import { useGridFilters } from '../../hooks/useGridFilters';
import GridFilters from '../../components/GridFilters';
import { GridFilterConfig } from '../../types/gridFilters';
import './InvoicesGrid.scss';

type InvoiceStatusCode = 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';

interface InvoicesGridProps {
  invoices: Invoice[];
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  onLoadMore: () => void;
  error: string | null;
  onView: (invoiceId: number) => void;
  onEdit: (invoiceId: number) => void;
  onDelete: (invoiceId: number) => void;
  onStatusChange: (invoiceId: number, newStatus: InvoiceStatusCode) => void;
  onDownloadPdf: (invoiceId: number, invoiceNumber: string) => void;
  invoiceStatuses: InvoiceStatus[];
  statusLabels: Record<string, string>;
  downloadingIds: Set<number>;
}

const InvoicesGrid = ({
  invoices,
  loading,
  loadingMore,
  hasMore,
  onLoadMore,
  error,
  onView,
  onEdit,
  onDelete,
  onStatusChange,
  onDownloadPdf,
  invoiceStatuses,
  statusLabels,
  downloadingIds,
}: InvoicesGridProps) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const sentinelRef = useRef<HTMLDivElement>(null);

  // IntersectionObserver for infinite scroll
  useEffect(() => {
    if (!hasMore || loadingMore || loading) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          onLoadMore();
        }
      },
      {
        rootMargin: '100px', // Trigger 100px before the sentinel is visible
      }
    );

    const currentSentinel = sentinelRef.current;
    if (currentSentinel) {
      observer.observe(currentSentinel);
    }

    return () => {
      if (currentSentinel) {
        observer.unobserve(currentSentinel);
      }
    };
  }, [hasMore, loadingMore, loading, onLoadMore]);

  // Configure filters for invoices
  const filterConfig: GridFilterConfig = {
    textSearchFields: ['invoice_number', 'issuer.business_name', 'receiver.business_name', 'total'],
    filters: [
      {
        type: 'multi-select',
        field: 'status',
        label: 'Statusi',
        options: invoiceStatuses.map(status => ({
          value: status.code,
          label: statusLabels[status.code] || status.code,
        })),
      },
      {
        type: 'relation-select',
        field: 'issuer',
        label: 'Lëshues',
        relationField: 'business_name',
        relationIdField: 'id',
      },
      {
        type: 'relation-select',
        field: 'receiver',
        label: 'Marrës',
        relationField: 'business_name',
        relationIdField: 'id',
      },
      {
        type: 'date-range',
        field: 'invoice_date',
        label: 'Data e Faturës',
      },
      {
        type: 'date-range',
        field: 'due_date',
        label: 'Data e Maturimit',
      },
      {
        type: 'number-range',
        field: 'total',
        label: 'Totali',
      },
    ],
    sortFields: [
      { field: 'invoice_number', label: 'Numri i Faturës' },
      { field: 'invoice_date', label: 'Data e Faturës' },
      { field: 'due_date', label: 'Data e Maturimit' },
      { field: 'total', label: 'Totali' },
      { 
        field: 'status', 
        label: 'Statusi',
        getValue: (item: Invoice) => statusLabels[item.status] || item.status,
      },
      { 
        field: 'issuer.business_name', 
        label: 'Lëshues',
        getValue: (item: Invoice) => item.issuer?.business_name || '',
      },
      { 
        field: 'receiver.business_name', 
        label: 'Marrës',
        getValue: (item: Invoice) => item.receiver?.business_name || '',
      },
    ],
    defaultSort: {
      field: 'invoice_date',
      direction: 'desc',
    },
  };

  // Use the grid filters hook
  const {
    filteredData: filteredAndSortedInvoices,
    filterState,
    sortConfig,
    setFilters,
    setSort,
  } = useGridFilters<Invoice>({
    data: invoices,
    config: filterConfig,
    initialSort: filterConfig.defaultSort,
  });

  if (loading) {
    return (
      <Box className="invoices-grid" sx={{ textAlign: 'center', padding: 3 }}>
        <Typography variant="body1" color="text.secondary">Duke u ngarkuar fatura...</Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Box className="invoices-grid" sx={{ p: 2 }}>
        <Box className="error-message" sx={{ bgcolor: '#ffebee', color: '#c62828', p: 2, borderRadius: 1 }}>
          <Typography variant="body2">{error}</Typography>
        </Box>
      </Box>
    );
  }

  return (
    <Box className="invoices-grid">
      {invoices.length === 0 ? (
        <Typography variant="body1" className="no-invoices" sx={{ textAlign: 'center', padding: 3, color: 'text.secondary' }}>
          Nuk u gjetën fatura.
        </Typography>
      ) : (
        <>
          {/* Filter Panel */}
          <GridFilters
            data={invoices}
            filterConfig={filterConfig}
            filterState={filterState}
            onFilterChange={setFilters}
            sortConfig={sortConfig}
            onSortChange={setSort}
            statusLabels={statusLabels}
          />

          {/* Results count */}
          {filteredAndSortedInvoices.length !== invoices.length && (
            <Typography variant="body2" sx={{ mb: 2, color: 'text.secondary' }}>
              {filteredAndSortedInvoices.length} nga {invoices.length} fatura
            </Typography>
          )}

          {/* Invoice Cards */}
          {filteredAndSortedInvoices.length === 0 ? (
            <Typography variant="body1" className="no-invoices" sx={{ textAlign: 'center', padding: 3, color: 'text.secondary' }}>
              Nuk u gjetën fatura që përputhen me filtrat.
            </Typography>
          ) : (
            <>
              <Box className="invoice-cards" sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))', gap: 2 }}>
                {filteredAndSortedInvoices.map((invoice) => (
                  <Card key={invoice.id} className="invoice-card" sx={{ display: 'flex', flexDirection: 'column' }}>
                    <CardContent>
                      <Typography variant="h6" component="h3" sx={{ mb: 2, pb: 2, borderBottom: 1, borderColor: 'divider' }}>
                        <Link
                          to={`/invoices/${invoice.id}`}
                          style={{ color: '#1976d2', textDecoration: 'none' }}
                        >
                          {invoice.invoice_number}
                        </Link>
                      </Typography>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Typography variant="body2"><strong>Data:</strong> {new Date(invoice.invoice_date).toLocaleDateString()}</Typography>
                        <Typography variant="body2"><strong>Data e Maturimit:</strong> {new Date(invoice.due_date).toLocaleDateString()}</Typography>
                        <Typography variant="body2"><strong>Fatura Nga:</strong> {invoice.issuer?.business_name || 'N/A'}</Typography>
                        <Typography variant="body2"><strong>Fatura Për:</strong> {invoice.receiver?.business_name || 'N/A'}</Typography>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Typography variant="body2" component="strong">Statusi:</Typography>
                          <Select
                            value={invoice.status}
                            onChange={(e: { target: { value: unknown } }) => onStatusChange(invoice.id, e.target.value as InvoiceStatusCode)}
                            size="small"
                            sx={{ minWidth: 150 }}
                          >
                            {invoiceStatuses.map((status) => (
                              <MenuItem key={status.id} value={status.code}>
                                {statusLabels[status.code] || status.code}
                              </MenuItem>
                            ))}
                          </Select>
                        </Box>
                        <Typography variant="body2"><strong>Totali:</strong> {parseFloat(invoice.total).toFixed(2)} €</Typography>
                      </Box>
                    </CardContent>
                    <CardActions sx={{ pt: 1, borderTop: 1, borderColor: 'divider', flexWrap: 'wrap' }}>
                      {isMobile ? (
                        <>
                          <IconButton
                            size="small"
                            onClick={() => onDownloadPdf(invoice.id, invoice.invoice_number)}
                            disabled={downloadingIds.has(invoice.id)}
                            title="Shkarko PDF"
                            color="primary"
                          >
                            <PrintIcon fontSize="small" />
                          </IconButton>
                          <IconButton
                            size="small"
                            onClick={() => onView(invoice.id)}
                            title="Shiko"
                            color="primary"
                          >
                            <VisibilityIcon fontSize="small" />
                          </IconButton>
                          <IconButton
                            size="small"
                            onClick={() => onEdit(invoice.id)}
                            title="Ndrysho"
                            color="primary"
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                          <IconButton
                            size="small"
                            onClick={() => onDelete(invoice.id)}
                            title="Fshi"
                            color="error"
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </>
                      ) : (
                        <>
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => onDownloadPdf(invoice.id, invoice.invoice_number)}
                            disabled={downloadingIds.has(invoice.id)}
                            title="Shkarko PDF"
                          >
                            {downloadingIds.has(invoice.id) ? 'Duke u shkarkuar...' : 'PDF'}
                          </Button>
                          <Button size="small" variant="outlined" onClick={() => onView(invoice.id)}>
                            Shiko
                          </Button>
                          <Button size="small" variant="contained" onClick={() => onEdit(invoice.id)}>
                            Ndrysho
                          </Button>
                          <Button size="small" variant="outlined" color="error" onClick={() => onDelete(invoice.id)}>
                            Fshi
                          </Button>
                        </>
                      )}
                    </CardActions>
                  </Card>
                ))}
              </Box>
              
              {/* Infinite scroll sentinel and loading indicator */}
              {hasMore && (
                <Box 
                  ref={sentinelRef}
                  sx={{ 
                    display: 'flex', 
                    justifyContent: 'center', 
                    alignItems: 'center', 
                    padding: 3,
                    minHeight: 100
                  }}
                >
                  {loadingMore && (
                    <CircularProgress size={40} />
                  )}
                </Box>
              )}
            </>
          )}
        </>
      )}
    </Box>
  );
};

export default InvoicesGrid;
