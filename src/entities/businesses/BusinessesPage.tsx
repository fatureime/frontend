import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { GridPaginationModel } from '@mui/x-data-grid';
import { businessesApi, Business } from '../../services/api';
import { useAuth } from '../../contexts/useAuth';
import Button from '../../components/Button';
import BusinessesList from './BusinessesList';
import BusinessesGrid from './BusinessesGrid';
import ViewListIcon from '@mui/icons-material/ViewList';
import GridViewIcon from '@mui/icons-material/GridView';
import './BusinessesPage.scss';

type ViewMode = 'list' | 'grid';

const BusinessesPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  
  // List view pagination state
  const [listBusinesses, setListBusinesses] = useState<Business[]>([]);
  const [listPaginationModel, setListPaginationModel] = useState<GridPaginationModel>({ page: 0, pageSize: 25 });
  const [listTotalCount, setListTotalCount] = useState<number>(0);
  const [listLoading, setListLoading] = useState(true);
  
  // Grid view pagination state
  const [gridBusinesses, setGridBusinesses] = useState<Business[]>([]);
  const [gridCurrentPage, setGridCurrentPage] = useState<number>(1);
  const [gridHasMore, setGridHasMore] = useState<boolean>(true);
  const [gridLoading, setGridLoading] = useState(true);
  const [gridLoadingMore, setGridLoadingMore] = useState(false);
  
  // Shared state
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    const saved = localStorage.getItem('businesses-view-mode');
    return (saved === 'list' || saved === 'grid') ? saved : 'list';
  });

  // Refs to prevent concurrent API calls
  const loadingBusinessesRef = useRef(false);
  const loadingMoreRef = useRef(false);

  // Load businesses for list view (server-side pagination)
  const loadListBusinesses = useCallback(async (page: number, pageSize: number) => {
    if (loadingBusinessesRef.current) return;
    loadingBusinessesRef.current = true;
    try {
      setListLoading(true);
      setError(null);
      
      const response = await businessesApi.getBusinesses(page + 1, pageSize); // API uses 1-based page
      setListBusinesses(response.data);
      setListTotalCount(response.total);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi ngarkimi i bizneseve');
    } finally {
      setListLoading(false);
      loadingBusinessesRef.current = false;
    }
  }, []);

  // Load initial page for grid view
  const loadGridBusinessesInitial = useCallback(async () => {
    if (loadingBusinessesRef.current) return;
    loadingBusinessesRef.current = true;
    try {
      setGridLoading(true);
      setError(null);
      
      const response = await businessesApi.getBusinesses(1, 25);
      setGridBusinesses(response.data);
      setGridCurrentPage(1);
      setGridHasMore(response.hasMore);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi ngarkimi i bizneseve');
    } finally {
      setGridLoading(false);
      loadingBusinessesRef.current = false;
    }
  }, []);

  // Load more businesses for grid view (infinite scroll)
  const loadGridBusinessesMore = useCallback(async () => {
    if (loadingMoreRef.current || !gridHasMore) return;
    loadingMoreRef.current = true;
    try {
      setGridLoadingMore(true);
      setError(null);
      
      const nextPage = gridCurrentPage + 1;
      const response = await businessesApi.getBusinesses(nextPage, 25);
      setGridBusinesses(prev => [...prev, ...response.data]);
      setGridCurrentPage(nextPage);
      setGridHasMore(response.hasMore);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi ngarkimi i bizneseve');
    } finally {
      setGridLoadingMore(false);
      loadingMoreRef.current = false;
    }
  }, [gridCurrentPage, gridHasMore]);

  // Handle list view pagination change
  const handleListPaginationChange = useCallback((model: GridPaginationModel) => {
    setListPaginationModel(model);
    loadListBusinesses(model.page, model.pageSize);
  }, [loadListBusinesses]);

  // Load initial data based on view mode
  useEffect(() => {
    if (viewMode === 'list') {
      loadListBusinesses(listPaginationModel.page, listPaginationModel.pageSize);
    } else {
      loadGridBusinessesInitial();
    }
  }, [viewMode, loadListBusinesses, loadGridBusinessesInitial]); // Only run when view mode changes

  // Reload when list pagination changes
  useEffect(() => {
    if (viewMode === 'list') {
      loadListBusinesses(listPaginationModel.page, listPaginationModel.pageSize);
    }
  }, [listPaginationModel.page, listPaginationModel.pageSize, viewMode, loadListBusinesses]);

  const handleCreate = () => {
    navigate('/businesses/create');
  };

  const handleView = (business: Business) => {
    navigate(`/businesses/${business.id}`);
  };

  const handleEdit = (business: Business) => {
    navigate(`/businesses/${business.id}/edit`);
  };

  const handleDelete = async (businessId: number) => {
    // Check if this is the issuer business
    if (user?.tenant?.issuer_business_id === businessId) {
      setError('Nuk mund të fshihet subjekti emetues. Ky subjekt përdoret për krijimin e faturave.');
      return;
    }

    if (!window.confirm('Jeni të sigurt që dëshironi të fshini këtë subjekt? Ky veprim nuk mund të zhbëhet.')) {
      return;
    }

    try {
      await businessesApi.deleteBusiness(businessId);
      // Reload current view
      if (viewMode === 'list') {
        await loadListBusinesses(listPaginationModel.page, listPaginationModel.pageSize);
      } else {
        await loadGridBusinessesInitial();
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Dështoi fshirja e biznesit');
    }
  };

  const handleViewModeChange = (mode: ViewMode) => {
    setViewMode(mode);
    localStorage.setItem('businesses-view-mode', mode);
    // Reset pagination when switching views
    if (mode === 'list') {
      setListPaginationModel({ page: 0, pageSize: 25 });
    } else {
      setGridBusinesses([]);
      setGridCurrentPage(1);
      setGridHasMore(true);
    }
  };

  const handleToggleView = () => {
    const newMode = viewMode === 'list' ? 'grid' : 'list';
    handleViewModeChange(newMode);
  };

  const currentBusinesses = viewMode === 'list' ? listBusinesses : gridBusinesses;
  const isLoading = viewMode === 'list' ? listLoading : gridLoading;

  if (isLoading && currentBusinesses.length === 0) {
    return (
      <div className="businesses-page">
        <div className="container">
          <div className="loading">Duke u ngarkuar subjektet...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="businesses-page">
      <div className="container">
        <div className="businesses-header">
          <div className="header-actions">
          <Button onClick={handleCreate} variant="primary">
            Krijo Subjekt
          </Button>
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

        <div className="businesses-content">
          {viewMode === 'list' ? (
            <BusinessesList
              businesses={listBusinesses}
              loading={listLoading}
              error={null}
              totalCount={listTotalCount}
              paginationModel={listPaginationModel}
              onPaginationModelChange={handleListPaginationChange}
              onView={handleView}
              onEdit={handleEdit}
              onDelete={handleDelete}
              issuerBusinessId={user?.tenant?.issuer_business_id}
            />
          ) : (
            <BusinessesGrid
              businesses={gridBusinesses}
              loading={gridLoading}
              loadingMore={gridLoadingMore}
              hasMore={gridHasMore}
              onLoadMore={loadGridBusinessesMore}
              error={null}
              onView={handleView}
              onEdit={handleEdit}
              onDelete={handleDelete}
              issuerBusinessId={user?.tenant?.issuer_business_id}
            />
            )}
        </div>
      </div>
    </div>
  );
};

export default BusinessesPage;
