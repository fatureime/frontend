import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { GridPaginationModel } from '@mui/x-data-grid';
import { invoicesApi, Invoice, invoiceStatusesApi, InvoiceStatus } from '../../services/api';
import { useAuth } from '../../contexts/useAuth';
import InvoicesList from './InvoicesList';
import InvoicesGrid from './InvoicesGrid';
import ViewListIcon from '@mui/icons-material/ViewList';
import GridViewIcon from '@mui/icons-material/GridView';
import './InvoicePage.scss';

type ViewMode = 'list' | 'grid';

type InvoiceStatusCode = 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';

const InvoicePage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdminTenant = user?.tenant?.is_admin === true;
  const currentBusinessId = user?.tenant?.issuer_business_id || null;

  // List view pagination state
  const [listInvoices, setListInvoices] = useState<Invoice[]>([]);
  const [listPaginationModel, setListPaginationModel] = useState<GridPaginationModel>({ page: 0, pageSize: 25 });
  const [listTotalCount, setListTotalCount] = useState<number>(0);
  const [listLoading, setListLoading] = useState(true);
  
  // Grid view pagination state
  const [gridInvoices, setGridInvoices] = useState<Invoice[]>([]);
  const [gridCurrentPage, setGridCurrentPage] = useState<number>(1);
  const [gridHasMore, setGridHasMore] = useState<boolean>(true);
  const [gridLoading, setGridLoading] = useState(true);
  const [gridLoadingMore, setGridLoadingMore] = useState(false);
  
  // Shared state
  const [invoiceStatuses, setInvoiceStatuses] = useState<InvoiceStatus[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [downloadingIds, setDownloadingIds] = useState<Set<number>>(new Set());
  const [exportingExcel, setExportingExcel] = useState(false);
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<number[]>([]);
  const [menuAnchor, setMenuAnchor] = useState<{ [key: number]: HTMLElement | null }>({});
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    const saved = localStorage.getItem('invoices-view-mode');
    return (saved === 'list' || saved === 'grid') ? saved : 'grid';
  });

  // Refs to prevent concurrent API calls
  const loadingInvoicesRef = useRef(false);
  const loadingMoreRef = useRef(false);

  // Status label mapping (Albanian)
  const statusLabels: Record<string, string> = {
    'draft': 'Draft',
    'sent': 'Dërguar',
    'paid': 'Paguar',
    'overdue': 'Vonuar',
    'cancelled': 'Anuluar',
  };

  const loadInvoiceStatuses = useCallback(async () => {
    try {
      const data = await invoiceStatusesApi.getInvoiceStatuses();
      setInvoiceStatuses(data);
    } catch (err: any) {
      console.error('Failed to load invoice statuses:', err);
    }
  }, []);

  // Load invoices for list view (server-side pagination)
  const loadListInvoices = useCallback(async (page: number, pageSize: number) => {
    if (loadingInvoicesRef.current) return; // Prevent concurrent calls
    loadingInvoicesRef.current = true;
    try {
      setListLoading(true);
      setError(null);
      
      const response = await invoicesApi.getAllInvoices(page + 1, pageSize); // API uses 1-based page
      setListInvoices(response.data);
      setListTotalCount(response.total);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi ngarkimi i faturave');
    } finally {
      setListLoading(false);
      loadingInvoicesRef.current = false;
    }
  }, []);

  // Load initial page for grid view
  const loadGridInvoicesInitial = useCallback(async () => {
    if (loadingInvoicesRef.current) return;
    loadingInvoicesRef.current = true;
    try {
      setGridLoading(true);
      setError(null);
      
      const response = await invoicesApi.getAllInvoices(1, 25);
      setGridInvoices(response.data);
      setGridCurrentPage(1);
      setGridHasMore(response.hasMore);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi ngarkimi i faturave');
    } finally {
      setGridLoading(false);
      loadingInvoicesRef.current = false;
    }
  }, []);

  // Load more invoices for grid view (infinite scroll)
  const loadGridInvoicesMore = useCallback(async () => {
    if (loadingMoreRef.current || !gridHasMore) return;
    loadingMoreRef.current = true;
    try {
      setGridLoadingMore(true);
      setError(null);
      
      const nextPage = gridCurrentPage + 1;
      const response = await invoicesApi.getAllInvoices(nextPage, 25);
      setGridInvoices(prev => [...prev, ...response.data]);
      setGridCurrentPage(nextPage);
      setGridHasMore(response.hasMore);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi ngarkimi i faturave');
    } finally {
      setGridLoadingMore(false);
      loadingMoreRef.current = false;
    }
  }, [gridCurrentPage, gridHasMore]);

  // Handle list view pagination change
  const handleListPaginationChange = useCallback((model: GridPaginationModel) => {
    setListPaginationModel(model);
    loadListInvoices(model.page, model.pageSize);
  }, [loadListInvoices]);

  useEffect(() => {
    loadInvoiceStatuses();
  }, [loadInvoiceStatuses]);

  // Load initial data based on view mode
  useEffect(() => {
    if (viewMode === 'list') {
      loadListInvoices(listPaginationModel.page, listPaginationModel.pageSize);
    } else {
      loadGridInvoicesInitial();
    }
  }, [viewMode]); // Only run when view mode changes

  // Reload when list pagination changes
  useEffect(() => {
    if (viewMode === 'list') {
      loadListInvoices(listPaginationModel.page, listPaginationModel.pageSize);
    }
  }, [listPaginationModel.page, listPaginationModel.pageSize, viewMode, loadListInvoices]);

  const handleCreate = () => {
    navigate('/invoices/create');
  };

  const handleView = (invoiceId: number) => {
    navigate(`/invoices/${invoiceId}`);
  };

  const handleEdit = (invoiceId: number) => {
    navigate(`/invoices/${invoiceId}/edit`);
  };

  const handleDelete = async (invoiceId: number) => {
    if (!window.confirm('Jeni të sigurt që dëshironi të fshini këtë faturë? Ky veprim nuk mund të zhbëhet.')) {
      return;
    }

    try {
      // Get business ID from the invoice - check both list and grid invoices
      const invoice = listInvoices.find(inv => inv.id === invoiceId) || 
                     gridInvoices.find(inv => inv.id === invoiceId);
      if (!invoice || !invoice.issuer?.id) {
        setError('Nuk mund të gjej biznesin e faturës');
        return;
      }
      await invoicesApi.deleteInvoice(invoice.issuer.id, invoiceId);
      // Reload current view
      if (viewMode === 'list') {
        await loadListInvoices(listPaginationModel.page, listPaginationModel.pageSize);
      } else {
        // Reset grid view to page 1
        await loadGridInvoicesInitial();
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi fshirja e faturës');
    }
  };

  const handleStatusChange = async (invoiceId: number, newStatus: InvoiceStatusCode) => {
    try {
      // Get business ID from the invoice - check both list and grid invoices
      const invoice = listInvoices.find(inv => inv.id === invoiceId) || 
                     gridInvoices.find(inv => inv.id === invoiceId);
      if (!invoice || !invoice.issuer?.id) {
        setError('Nuk mund të gjej biznesin e faturës');
        return;
      }
      await invoicesApi.updateInvoice(invoice.issuer.id, invoiceId, {
        status: newStatus,
      });
      // Reload current view
      if (viewMode === 'list') {
        await loadListInvoices(listPaginationModel.page, listPaginationModel.pageSize);
      } else {
        // Update the invoice in the grid array
        setGridInvoices(prev => prev.map(inv => 
          inv.id === invoiceId ? { ...inv, status: newStatus } : inv
        ));
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi ndryshimi i statusit');
    }
  };


  const handleDownloadPdf = async (invoiceId: number, invoiceNumber: string) => {
    try {
      // Get business ID from the invoice
      const invoice = listInvoices.find(inv => inv.id === invoiceId) ||
                     gridInvoices.find(inv => inv.id === invoiceId);
      if (!invoice || !invoice.issuer?.id) {
        setError('Nuk mund të gjej biznesin e faturës');
        return;
      }
      
      setDownloadingIds(prev => new Set(prev).add(invoiceId));
      setError(null);
      const blob = await invoicesApi.downloadInvoicePdf(
        invoice.issuer.id,
        invoiceId
      );

      // Create download link
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `invoice-${invoiceNumber}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi shkarkimi i PDF-së');
    } finally {
      setDownloadingIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(invoiceId);
        return newSet;
      });
    }
  };

  const handleExportToExcel = async () => {
    if (!isAdminTenant && !currentBusinessId) {
      setError('Nuk u gjet subjekt. Ju lutem kontaktoni administratorin.');
      return;
    }
    try {
      setExportingExcel(true);
      setError(null);

      // Admin tenants export all invoices; normal users export only their business's invoices
      const blob = isAdminTenant
        ? await invoicesApi.downloadAllInvoicesExcel()
        : await invoicesApi.downloadInvoicesExcel(currentBusinessId as number);

      // Create download link
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
      link.download = `faturat-${timestamp}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi eksportimi në Excel');
    } finally {
      setExportingExcel(false);
    }
  };

  const handleViewModeChange = (mode: ViewMode) => {
    setViewMode(mode);
    localStorage.setItem('invoices-view-mode', mode);
    // Reset pagination when switching views
    if (mode === 'list') {
      setListPaginationModel({ page: 0, pageSize: 25 });
    } else {
      setGridInvoices([]);
      setGridCurrentPage(1);
      setGridHasMore(true);
    }
  };

  const handleToggleView = () => {
    const newMode = viewMode === 'list' ? 'grid' : 'list';
    handleViewModeChange(newMode);
  };

  const handleMenuOpen = (invoiceId: number, anchor: HTMLElement) => {
    setMenuAnchor({ ...menuAnchor, [invoiceId]: anchor });
  };

  const handleMenuClose = (invoiceId: number) => {
    setMenuAnchor({ ...menuAnchor, [invoiceId]: null });
  };

  const handleSelectionChange = (selectedIds: number[]) => {
    setSelectedInvoiceIds(selectedIds);
  };


  const currentInvoices = viewMode === 'list' ? listInvoices : gridInvoices;
  const isLoading = viewMode === 'list' ? listLoading : gridLoading;

  if (isLoading && currentInvoices.length === 0) {
    return (
      <div className="invoice-page">
        <div className="container">
          <div className="loading">Duke u ngarkuar fatura...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="invoice-page">
      <div className="container">
        <div className="invoice-header">
          <div className="header-actions">
            {selectedInvoiceIds.length > 0 && (
              <button
                onClick={async () => {
                  if (!window.confirm(`Jeni të sigurt që dëshironi të fshini ${selectedInvoiceIds.length} fatura? Ky veprim nuk mund të zhbëhet.`)) {
                    return;
                  }
                  try {
                    for (const invoiceId of selectedInvoiceIds) {
                      // Get business ID from the invoice
                      const invoice = currentInvoices.find(inv => inv.id === invoiceId);
                      if (invoice && invoice.issuer?.id) {
                        await invoicesApi.deleteInvoice(invoice.issuer.id, invoiceId);
                      }
                    }
                    setSelectedInvoiceIds([]);
                    // Reload current view
                    if (viewMode === 'list') {
                      await loadListInvoices(listPaginationModel.page, listPaginationModel.pageSize);
                    } else {
                      await loadGridInvoicesInitial();
                    }
                  } catch (err: any) {
                    setError(err.response?.data?.error || 'Dështoi fshirja e faturave');
                  }
                }}
                className="btn btn-danger"
              >
                Fshi të Zgjedhurat ({selectedInvoiceIds.length})
              </button>
            )}
            <button onClick={handleCreate} className="btn btn-primary">
              Krijo Faturë
            </button>
            <button 
              onClick={handleExportToExcel} 
              className="btn btn-secondary"
              disabled={exportingExcel || currentInvoices.length === 0}
              title="Eksporto në Excel"
            >
              {exportingExcel ? 'Duke u eksportuar...' : 'Eksporto në Excel'}
            </button>
          </div>
          <div className="view-toggle">
            <button
              onClick={() => handleViewModeChange('list')}
              className={`toggle-btn ${viewMode === 'list' ? 'active' : ''}`}
              title="Lista"
            >
              <ViewListIcon />
            </button>
            <button
              onClick={() => handleViewModeChange('grid')}
              className={`toggle-btn ${viewMode === 'grid' ? 'active' : ''}`}
              title="Tabelë"
            >
              <GridViewIcon />
            </button>
            <button
              onClick={handleToggleView}
              className="toggle-btn toggle-btn-mobile"
              title={viewMode === 'list' ? 'Shfaq tabelë' : 'Shfaq listë'}
            >
              {viewMode === 'list' ? <GridViewIcon /> : <ViewListIcon />}
            </button>
          </div>
        </div>

        {error && (
          <div className="error-message">
            {error}
            <button onClick={() => setError(null)}>×</button>
          </div>
        )}

        <div className="invoice-content">
          {viewMode === 'list' ? (
            <InvoicesList
              invoices={listInvoices}
              loading={listLoading}
              error={null}
              totalCount={listTotalCount}
              paginationModel={listPaginationModel}
              onPaginationModelChange={handleListPaginationChange}
              onView={handleView}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onStatusChange={handleStatusChange}
              onDownloadPdf={handleDownloadPdf}
              invoiceStatuses={invoiceStatuses}
              statusLabels={statusLabels}
              downloadingIds={downloadingIds}
              selectedInvoiceIds={selectedInvoiceIds}
              onSelectionChange={handleSelectionChange}
              menuAnchor={menuAnchor}
              onMenuOpen={handleMenuOpen}
              onMenuClose={handleMenuClose}
            />
          ) : (
            <InvoicesGrid
              invoices={gridInvoices}
              loading={gridLoading}
              loadingMore={gridLoadingMore}
              hasMore={gridHasMore}
              onLoadMore={loadGridInvoicesMore}
              error={null}
              onView={handleView}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onStatusChange={handleStatusChange}
              onDownloadPdf={handleDownloadPdf}
              invoiceStatuses={invoiceStatuses}
              statusLabels={statusLabels}
              downloadingIds={downloadingIds}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default InvoicePage;
