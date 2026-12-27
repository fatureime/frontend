import axios, { AxiosInstance, AxiosError } from 'axios';

// '' (prod) means same-origin /api behind the HTTPS nginx proxy; only fall
// back to localhost:8000 when the variable is not set at all (dev without .env)
const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';

// Create axios instance
const api: AxiosInstance = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add JWT token to requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      // A wrong password at the service-tracker gate must NOT log the user out
      const isVerifyPassword = (error.config?.url ?? '').includes('/auth/verify-password');
      if (!isVerifyPassword) {
        // Token expired or invalid - clear auth data
        localStorage.removeItem('auth_token');
        localStorage.removeItem('user');
        localStorage.removeItem('remember_me_token');
        // Redirect to login will be handled by the app
      }
    }
    return Promise.reject(error);
  }
);

// Types
export interface RegisterData {
  email: string;
  password: string;
}

export interface LoginData {
  email: string;
  password: string;
  remember_me?: boolean;
}

export interface VerifyEmailData {
  token: string;
}

export interface Tenant {
  id: number;
  name: string;
  has_paid: boolean;
  is_admin: boolean;
  issuer_business_id?: number;
  issuer_business?: {
    id: number;
    business_name: string;
    fiscal_number?: string;
  };
  created_at?: string;
  updated_at?: string;
  users?: User[];
}

export interface AuthResponse {
  token: string;
  user: {
    id: number;
    email: string;
    roles: string[];
    permissions?: Record<string, boolean>;
    is_active: boolean;
    tenant: Tenant | null;
  };
  remember_me_token?: string | null;
}

export interface User {
  id: number;
  email: string;
  roles: string[];
  permissions?: Record<string, boolean>;
  email_verified: boolean;
  is_active: boolean;
  tenant: Tenant | null;
  created_at?: string;
  updated_at?: string;
}

export interface CreateUserData {
  email: string;
  password: string;
  roles?: string[];
  email_verified?: boolean;
  is_active?: boolean;
  tenant_id?: number;
}

export interface InviteUserData {
  email: string;
  roles?: string[];
  tenant_id?: number;
}

export interface UpdateUserData {
  email?: string;
  password?: string;
  roles?: string[];
  is_active?: boolean;
  tenant_id?: number;
}

export interface AcceptInvitationData {
  token: string;
  password: string;
}

export interface Business {
  id: number;
  business_name: string;
  trade_name?: string;
  business_type?: string;
  unique_identifier_number?: string;
  business_number?: string;
  fiscal_number?: string;
  number_of_employees?: number;
  registration_date?: string;
  municipality?: string;
  address?: string;
  phone?: string;
  email?: string;
  capital?: string;
  arbk_status?: string;
  logo?: string;
  vat_number?: string;
  created_by_id: number;
  tenant_id: number;
  created_at?: string;
  updated_at?: string;
  created_by?: {
    id: number;
    email: string;
  };
  tenant?: {
    id: number;
    name: string;
  };
}

export interface CreateBusinessData {
  business_name: string;
  trade_name?: string;
  business_type?: string;
  unique_identifier_number?: string;
  business_number?: string;
  fiscal_number?: string;
  number_of_employees?: number;
  registration_date?: string;
  municipality?: string;
  address?: string;
  phone?: string;
  email?: string;
  capital?: string;
  arbk_status?: string;
  vat_number?: string;
}

export interface UpdateBusinessData extends Partial<CreateBusinessData> {}

export interface Article {
  id: number;
  name: string;
  description?: string;
  unit_price: string;
  unit?: string;
  business_id: number;
  created_at?: string;
  updated_at?: string;
  business?: {
    id: number;
    business_name: string;
  };
}

export interface CreateArticleData {
  name: string;
  description?: string;
  unit_price: number | string;
  unit?: string;
}

export interface UpdateArticleData extends Partial<CreateArticleData> {}

export interface BankAccount {
  id: number;
  swift?: string;
  iban?: string;
  bank_account_number?: string;
  bank_name?: string;
  business_id: number;
  created_at?: string;
  updated_at?: string;
  business?: {
    id: number;
    business_name: string;
  };
}

export interface CreateBankAccountData {
  swift?: string;
  iban?: string;
  bank_account_number?: string;
  bank_name?: string;
}

export interface UpdateBankAccountData extends Partial<CreateBankAccountData> {}

export interface Tax {
  id: number;
  rate: string | null; // null for exempted
  name: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface InvoiceStatus {
  id: number;
  code: string;
  label?: string; // Frontend-only, not sent to backend
}

export interface InvoiceItem {
  id: number;
  invoice_id: number;
  article_id?: number | null;
  tax_id?: number | null;
  description: string;
  quantity: string;
  unit_price: string;
  subtotal: string;
  tax_amount: string;
  total: string;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
  article?: Article | null;
  tax?: Tax | null;
}

export interface Invoice {
  id: number;
  invoice_number: string;
  invoice_date: string;
  due_date: string;
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
  subtotal: string;
  total: string;
  issuer_id: number;
  receiver_id: number;
  created_at?: string;
  updated_at?: string;
  issuer?: Business;
  receiver?: Business;
  items?: InvoiceItem[];
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface PaginationModel {
  page: number;
  pageSize: number;
}

export interface CreateInvoiceData {
  receiver_id: number;
  invoice_date: string;
  due_date: string;
  status?: 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
  items: CreateInvoiceItemData[];
}

export interface CreateInvoiceItemData {
  description: string;
  quantity: number | string;
  unit_price: number | string;
  article_id?: number | null;
  tax_id?: number | null;
  tax_rate?: number | null; // Alternative to tax_id
  sort_order?: number;
}

export interface UpdateInvoiceData extends Partial<CreateInvoiceData> {
  items?: CreateInvoiceItemData[];
}

// API methods
export const authApi = {
  /**
   * Register a new user
   */
  async register(data: RegisterData): Promise<{ message: string; email: string }> {
    const response = await api.post('/register', data);
    return response.data;
  },

  /**
   * Verify the current user's own password (service tracker entry gate / idle re-auth)
   */
  async verifyPassword(password: string): Promise<{ valid: boolean }> {
    const response = await api.post('/auth/verify-password', { password });
    return response.data;
  },

  /**
   * Login user
   */
  async login(data: LoginData): Promise<AuthResponse> {
    const response = await api.post('/login', data);
    const authData: AuthResponse = response.data;
    
    // Store token and user data
    localStorage.setItem('auth_token', authData.token);
    localStorage.setItem('user', JSON.stringify(authData.user));
    
    // Store remember me token if provided
    if (authData.remember_me_token) {
      localStorage.setItem('remember_me_token', authData.remember_me_token);
    }
    
    return authData;
  },

  /**
   * Verify email with token
   */
  async verifyEmail(data: VerifyEmailData): Promise<{ message: string; email: string }> {
    const response = await api.post('/verify-email', data);
    return response.data;
  },

  /**
   * Get current authenticated user
   */
  async getCurrentUser(): Promise<User> {
    const response = await api.get('/user');
    return response.data;
  },

  /**
   * Logout user (clear local storage)
   */
  logout(): void {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user');
    localStorage.removeItem('remember_me_token');
  },

  /**
   * Check if user is authenticated
   */
  isAuthenticated(): boolean {
    return !!localStorage.getItem('auth_token');
  },

  /**
   * Get stored user data
   */
  getStoredUser(): User | null {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        return JSON.parse(userStr);
      } catch {
        return null;
      }
    }
    return null;
  },
};

// Tenant API methods
export const tenantsApi = {
  /**
   * Get all tenants (admin tenants see all, regular users see only their own)
   * Supports pagination via page and limit parameters
   */
  async getTenants(page?: number, limit?: number): Promise<PaginatedResponse<Tenant>> {
    const params: Record<string, string> = {};
    if (page !== undefined) {
      params.page = page.toString();
    }
    if (limit !== undefined) {
      params.limit = limit.toString();
    }
    const response = await api.get('/tenants', { params });
    return response.data;
  },

  /**
   * Get a single tenant by ID
   */
  async getTenant(id: number): Promise<Tenant> {
    const response = await api.get(`/tenants/${id}`);
    return response.data;
  },

  /**
   * Update a tenant
   */
  async updateTenant(id: number, data: Partial<Tenant>): Promise<Tenant> {
    const response = await api.put(`/tenants/${id}`, data);
    return response.data;
  },

  /**
   * Delete a tenant (admin only)
   */
  async deleteTenant(id: number): Promise<{ message: string }> {
    const response = await api.delete(`/tenants/${id}`);
    return response.data;
  },
};

// User API methods
export const usersApi = {
  /**
   * Get all users (admin users see their tenant's users, admin tenant users see all)
   * Supports pagination via page and limit parameters
   */
  async getUsers(tenantId?: number, page?: number, limit?: number): Promise<PaginatedResponse<User>> {
    const params: Record<string, string> = {};
    if (tenantId) {
      params.tenant_id = tenantId.toString();
    }
    if (page !== undefined) {
      params.page = page.toString();
    }
    if (limit !== undefined) {
      params.limit = limit.toString();
    }
    const response = await api.get('/users', { params });
    return response.data;
  },

  /**
   * Get a single user by ID
   */
  async getUser(id: number): Promise<User> {
    const response = await api.get(`/users/${id}`);
    return response.data;
  },

  /**
   * Create a user directly (for admins)
   */
  async createUser(data: CreateUserData): Promise<User> {
    const response = await api.post('/users', data);
    return response.data;
  },

  /**
   * Invite a user via email
   */
  async inviteUser(data: InviteUserData): Promise<{ message: string; user: User }> {
    const response = await api.post('/users/invite', data);
    return response.data;
  },

  /**
   * Update a user
   */
  async updatePermissions(id: number, permissions: Record<string, boolean>): Promise<User> {
    const response = await api.patch(`/users/${id}/permissions`, { permissions });
    return response.data;
  },

  async updateUser(id: number, data: UpdateUserData): Promise<User> {
    const response = await api.put(`/users/${id}`, data);
    return response.data;
  },

  /**
   * Delete a user
   */
  async deleteUser(id: number): Promise<{ message: string }> {
    const response = await api.delete(`/users/${id}`);
    return response.data;
  },

  /**
   * Accept invitation and set password
   */
  async acceptInvitation(data: AcceptInvitationData): Promise<{ message: string; user: User }> {
    const response = await api.post('/users/accept-invitation', data);
    return response.data;
  },
};

// Business API methods
export const businessesApi = {
  /**
   * Get all businesses (admin tenants see all, regular users see only their tenant's businesses)
   * Supports pagination via page and limit parameters
   */
  async getBusinesses(page?: number, limit?: number): Promise<PaginatedResponse<Business>> {
    const params: Record<string, string> = {};
    if (page !== undefined) {
      params.page = page.toString();
    }
    if (limit !== undefined) {
      params.limit = limit.toString();
    }
    const response = await api.get('/businesses', { params });
    return response.data;
  },

  /**
   * Get a single business by ID
   */
  async getBusiness(id: number): Promise<Business> {
    const response = await api.get(`/businesses/${id}`);
    return response.data;
  },

  /**
   * Create a new business
   */
  async createBusiness(data: CreateBusinessData, logoFile?: File): Promise<Business> {
    const formData = new FormData();
    
    // Add all fields to FormData
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        formData.append(key, value.toString());
      }
    });
    
    // Add logo file if provided
    if (logoFile) {
      formData.append('logo', logoFile);
    }
    
    const response = await api.post('/businesses', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  /**
   * Update a business
   */
  async updateBusiness(id: number, data: UpdateBusinessData, logoFile?: File): Promise<Business> {
    const formData = new FormData();
    
    // Add all fields to FormData
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        formData.append(key, value.toString());
      }
    });
    
    // Add logo file if provided
    if (logoFile) {
      formData.append('logo', logoFile);
    }
    
    const response = await api.put(`/businesses/${id}`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  /**
   * Delete a business
   */
  async deleteBusiness(id: number): Promise<{ message: string }> {
    const response = await api.delete(`/businesses/${id}`);
    return response.data;
  },
};

// Article API methods
export const articlesApi = {
  /**
   * Get all articles for a business
   * Supports pagination via page and limit parameters
   */
  async getArticles(businessId: number, page?: number, limit?: number): Promise<PaginatedResponse<Article>> {
    const params: Record<string, string> = {};
    if (page !== undefined) {
      params.page = page.toString();
    }
    if (limit !== undefined) {
      params.limit = limit.toString();
    }
    const response = await api.get(`/businesses/${businessId}/articles`, { params });
    return response.data;
  },

  /**
   * Get a single article by ID
   */
  async getArticle(businessId: number, id: number): Promise<Article> {
    const response = await api.get(`/businesses/${businessId}/articles/${id}`);
    return response.data;
  },

  /**
   * Create a new article
   */
  async createArticle(businessId: number, data: CreateArticleData): Promise<Article> {
    const response = await api.post(`/businesses/${businessId}/articles`, data);
    return response.data;
  },

  /**
   * Update an article
   */
  async updateArticle(businessId: number, id: number, data: UpdateArticleData): Promise<Article> {
    const response = await api.put(`/businesses/${businessId}/articles/${id}`, data);
    return response.data;
  },

  /**
   * Delete an article
   */
  async deleteArticle(businessId: number, id: number): Promise<{ message: string }> {
    const response = await api.delete(`/businesses/${businessId}/articles/${id}`);
    return response.data;
  },
};

// Bank Account API methods
export const bankAccountsApi = {
  /**
   * Get all bank accounts for a business
   * Supports pagination via page and limit parameters
   */
  async getBankAccounts(businessId: number, page?: number, limit?: number): Promise<PaginatedResponse<BankAccount>> {
    const params: Record<string, string> = {};
    if (page !== undefined) {
      params.page = page.toString();
    }
    if (limit !== undefined) {
      params.limit = limit.toString();
    }
    const response = await api.get(`/businesses/${businessId}/bank-accounts`, { params });
    return response.data;
  },

  /**
   * Get a single bank account by ID
   */
  async getBankAccount(businessId: number, id: number): Promise<BankAccount> {
    const response = await api.get(`/businesses/${businessId}/bank-accounts/${id}`);
    return response.data;
  },

  /**
   * Create a new bank account
   */
  async createBankAccount(businessId: number, data: CreateBankAccountData): Promise<BankAccount> {
    const response = await api.post(`/businesses/${businessId}/bank-accounts`, data);
    return response.data;
  },

  /**
   * Update a bank account
   */
  async updateBankAccount(businessId: number, id: number, data: UpdateBankAccountData): Promise<BankAccount> {
    const response = await api.put(`/businesses/${businessId}/bank-accounts/${id}`, data);
    return response.data;
  },

  /**
   * Delete a bank account
   */
  async deleteBankAccount(businessId: number, id: number): Promise<{ message: string }> {
    const response = await api.delete(`/businesses/${businessId}/bank-accounts/${id}`);
    return response.data;
  },
};

// Tax API methods
export const taxesApi = {
  /**
   * Get all taxes (all authenticated users)
   */
  async getTaxes(): Promise<Tax[]> {
    const response = await api.get('/taxes');
    return response.data;
  },

  /**
   * Get a single tax by ID
   */
  async getTax(id: number): Promise<Tax> {
    const response = await api.get(`/taxes/${id}`);
    return response.data;
  },

  /**
   * Create a new tax (only admins of admin tenants)
   */
  async createTax(data: { rate: number | null; name?: string }): Promise<Tax> {
    const response = await api.post('/taxes', data);
    return response.data;
  },

  /**
   * Update a tax (only admins of admin tenants)
   */
  async updateTax(id: number, data: { rate?: number | null; name?: string }): Promise<Tax> {
    const response = await api.put(`/taxes/${id}`, data);
    return response.data;
  },

  /**
   * Delete a tax (only admins of admin tenants)
   */
  async deleteTax(id: number): Promise<{ message: string }> {
    const response = await api.delete(`/taxes/${id}`);
    return response.data;
  },
};

// Invoice Status API methods
export const invoiceStatusesApi = {
  /**
   * Get all invoice statuses
   */
  async getInvoiceStatuses(): Promise<InvoiceStatus[]> {
    const response = await api.get('/invoice-statuses');
    return response.data;
  },

  /**
   * Get a single invoice status by ID
   */
  async getInvoiceStatus(id: number): Promise<InvoiceStatus> {
    const response = await api.get(`/invoice-statuses/${id}`);
    return response.data;
  },

  /**
   * Create a new invoice status
   */
  async createInvoiceStatus(data: { code: string }): Promise<InvoiceStatus> {
    const response = await api.post('/invoice-statuses', data);
    return response.data;
  },

  /**
   * Update an invoice status
   */
  async updateInvoiceStatus(id: number, data: { code: string }): Promise<InvoiceStatus> {
    const response = await api.put(`/invoice-statuses/${id}`, data);
    return response.data;
  },

  /**
   * Delete an invoice status
   */
  async deleteInvoiceStatus(id: number): Promise<{ message: string }> {
    const response = await api.delete(`/invoice-statuses/${id}`);
    return response.data;
  },
};

// Invoice API methods
export const invoicesApi = {
  /**
   * Get all invoices for a business (as issuer)
   */
  async getInvoices(businessId: number): Promise<Invoice[]> {
    const response = await api.get(`/businesses/${businessId}/invoices`);
    return response.data;
  },

  /**
   * Get all invoices (admin tenants only)
   * Supports pagination via page and limit parameters
   */
  async getAllInvoices(page?: number, limit?: number): Promise<PaginatedResponse<Invoice>> {
    const params: Record<string, string> = {};
    if (page !== undefined) {
      params.page = page.toString();
    }
    if (limit !== undefined) {
      params.limit = limit.toString();
    }
    const response = await api.get('/invoices', { params });
    return response.data;
  },

  /**
   * Get a single invoice by ID
   */
  async getInvoice(businessId: number, id: number): Promise<Invoice> {
    const response = await api.get(`/businesses/${businessId}/invoices/${id}`);
    return response.data;
  },

  /**
   * Create a new invoice with items
   */
  async createInvoice(businessId: number, data: CreateInvoiceData): Promise<Invoice> {
    const response = await api.post(`/businesses/${businessId}/invoices`, data);
    return response.data;
  },

  /**
   * Update an invoice and its items
   */
  async updateInvoice(businessId: number, id: number, data: UpdateInvoiceData): Promise<Invoice> {
    const response = await api.put(`/businesses/${businessId}/invoices/${id}`, data);
    return response.data;
  },

  /**
   * Delete an invoice (cascades to items)
   */
  async deleteInvoice(businessId: number, id: number): Promise<{ message: string }> {
    const response = await api.delete(`/businesses/${businessId}/invoices/${id}`);
    return response.data;
  },

  /**
   * Download invoice as PDF
   */
  async downloadInvoicePdf(businessId: number, invoiceId: number): Promise<Blob> {
    const response = await api.get(
      `/businesses/${businessId}/invoices/${invoiceId}/pdf`,
      { responseType: 'blob' }
    );
    return response.data;
  },

  /**
   * Download invoices as Excel (for a business)
   */
  async downloadInvoicesExcel(businessId: number, status?: string): Promise<Blob> {
    const params: any = {};
    if (status && status !== 'all') {
      params.status = status;
    }
    const response = await api.get(
      `/businesses/${businessId}/invoices/export/excel`,
      { 
        responseType: 'blob',
        params
      }
    );
    return response.data;
  },

  /**
   * Download all invoices as Excel (admin tenants only)
   */
  async downloadAllInvoicesExcel(businessId?: number, status?: string): Promise<Blob> {
    const params: any = {};
    if (businessId) {
      params.businessId = businessId;
    }
    if (status && status !== 'all') {
      params.status = status;
    }
    const response = await api.get(
      '/invoices/export/excel',
      { 
        responseType: 'blob',
        params
      }
    );
    return response.data;
  },
};

// InvoiceItem API methods
export const invoiceItemsApi = {
  /**
   * Get all items for an invoice
   */
  async getInvoiceItems(invoiceId: number): Promise<InvoiceItem[]> {
    const response = await api.get(`/invoices/${invoiceId}/items`);
    return response.data;
  },

  /**
   * Get a single invoice item by ID
   */
  async getInvoiceItem(invoiceId: number, id: number): Promise<InvoiceItem> {
    const response = await api.get(`/invoices/${invoiceId}/items/${id}`);
    return response.data;
  },

  /**
   * Create a new invoice item
   */
  async createInvoiceItem(invoiceId: number, data: CreateInvoiceItemData): Promise<InvoiceItem> {
    const response = await api.post(`/invoices/${invoiceId}/items`, data);
    return response.data;
  },

  /**
   * Update an invoice item
   */
  async updateInvoiceItem(invoiceId: number, id: number, data: Partial<CreateInvoiceItemData>): Promise<InvoiceItem> {
    const response = await api.put(`/invoices/${invoiceId}/items/${id}`, data);
    return response.data;
  },

  /**
   * Delete an invoice item
   */
  async deleteInvoiceItem(invoiceId: number, id: number): Promise<{ message: string }> {
    const response = await api.delete(`/invoices/${invoiceId}/items/${id}`);
    return response.data;
  },

  /**
   * Reorder invoice items
   */
  async reorderItems(invoiceId: number, itemIds: number[]): Promise<{ message: string }> {
    const response = await api.post(`/invoices/${invoiceId}/items/reorder`, { item_ids: itemIds });
    return response.data;
  },
};

// Contract template API
export interface ContractTemplate {
  id: number;
  name: string;
  description: string | null;
  content: string;
  is_active: boolean;
  variables: string[];
  variable_types: Record<string, string>;
  created_by: { id: number; email: string } | null;
  created_at: string;
  updated_at: string;
}

export interface Contract {
  id: number;
  title: string;
  status: 'draft' | 'generated';
  variables: Record<string, string>;
  template: { id: number; name: string; variables: string[]; variable_types: Record<string, string> } | null;
  business: { id: number; business_name: string } | null;
  has_pdf: boolean;
  created_by: { id: number; email: string } | null;
  created_at: string;
  updated_at: string;
}

export const contractTemplatesApi = {
  async getTemplates(page?: number, limit?: number): Promise<PaginatedResponse<ContractTemplate>> {
    const params: Record<string, string> = {};
    if (page !== undefined) params.page = page.toString();
    if (limit !== undefined) params.limit = limit.toString();
    const response = await api.get('/contract-templates', { params });
    return response.data;
  },

  async getTemplate(id: number): Promise<ContractTemplate> {
    const response = await api.get(`/contract-templates/${id}`);
    return response.data;
  },

  async getTemplateVariables(id: number): Promise<{ variables: { name: string; type: string }[]; count: number }> {
    const response = await api.get(`/contract-templates/${id}/variables`);
    return response.data;
  },

  async previewTemplate(id: number, variables: Record<string, string>): Promise<{ html: string }> {
    const response = await api.post(`/contract-templates/${id}/preview`, { variables });
    return response.data;
  },

  async createTemplate(data: { name: string; description?: string | null; content: string; is_active?: boolean }): Promise<ContractTemplate> {
    const response = await api.post('/contract-templates', data);
    return response.data;
  },

  async updateTemplate(id: number, data: Partial<{ name: string; description: string | null; content: string; is_active: boolean }>): Promise<ContractTemplate> {
    const response = await api.put(`/contract-templates/${id}`, data);
    return response.data;
  },

  async deleteTemplate(id: number): Promise<{ message: string }> {
    const response = await api.delete(`/contract-templates/${id}`);
    return response.data;
  },
};

// Contract API
export const contractsApi = {
  async getContracts(page?: number, limit?: number): Promise<PaginatedResponse<Contract>> {
    const params: Record<string, string> = {};
    if (page !== undefined) params.page = page.toString();
    if (limit !== undefined) params.limit = limit.toString();
    const response = await api.get('/contracts', { params });
    return response.data;
  },

  async getContract(id: number): Promise<Contract> {
    const response = await api.get(`/contracts/${id}`);
    return response.data;
  },

  async createContract(data: { template_id: number; business_id: number; title: string; variables: Record<string, string> }): Promise<Contract> {
    const response = await api.post('/contracts', data);
    return response.data;
  },

  async updateContract(id: number, data: Partial<{ title: string; variables: Record<string, string> }>): Promise<Contract> {
    const response = await api.put(`/contracts/${id}`, data);
    return response.data;
  },

  async deleteContract(id: number): Promise<{ message: string }> {
    const response = await api.delete(`/contracts/${id}`);
    return response.data;
  },

  async getPreview(id: number): Promise<{ html: string }> {
    const response = await api.get(`/contracts/${id}/preview`);
    return response.data;
  },

  async downloadPdf(id: number): Promise<{ blob: Blob; filename: string }> {
    const response = await api.get(`/contracts/${id}/pdf`, { responseType: 'blob' });
    const disposition = response.headers['content-disposition'] as string | undefined;
    let filename = `kontrata-${id}.pdf`;
    if (disposition) {
      const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
      const ascii = /filename="([^"]+)"/i.exec(disposition);
      if (utf8) {
        try { filename = decodeURIComponent(utf8[1]); } catch { filename = ascii?.[1] || filename; }
      } else if (ascii) {
        filename = ascii[1];
      }
    }
    return { blob: response.data, filename };
  },
};

// ---------------------------------------------------------------------------
// Service tracker (/services) — monthly client × service matrix
// ---------------------------------------------------------------------------

export type ServiceStatus = 'todo' | 'done' | 'zero' | 'not_needed';

export const SERVICE_STATUSES: ServiceStatus[] = ['todo', 'done', 'zero', 'not_needed'];

/** next status in rotation order (badge click) */
export function nextStatus(current: ServiceStatus): ServiceStatus {
  const i = SERVICE_STATUSES.indexOf(current);
  return SERVICE_STATUSES[(i + 1) % SERVICE_STATUSES.length];
}

export interface ServiceFieldDef {
  field: string;   // column name, e.g. 'paga'
  code: string;    // short title, e.g. 'PAGA'
  label: string;   // full name subtitle
}

export interface Client {
  id: number;
  name: string;
  nipt: string;
  username: string | null;
  password: string | null;
  tenant_id: number;
  created_at?: string;
  updated_at?: string;
}

export interface ServicePeriod {
  id: number;
  label: string; // '2026-01'
  year: number;
  month: number;
  status: 'open' | 'closed';
  tenant_id: number;
  created_at?: string;
}

export interface ClientServicePeriodRow {
  id: number;
  client_id?: number;
  period_id?: number;
  statuses: Record<string, ServiceStatus>;
  comment: string | null;
  updated_at?: string;
  client?: Client; // present in matrix payload
}

export interface MatrixPayload {
  period: ServicePeriod;
  services: ServiceFieldDef[];
  rows: ClientServicePeriodRow[];
}

export const clientsApi = {
  async getClients(): Promise<Client[]> {
    const response = await api.get('/clients');
    return response.data;
  },
  async createClient(data: { name: string; nipt: string; username?: string; password?: string }): Promise<Client> {
    const response = await api.post('/clients', data);
    return response.data;
  },
  async updateClient(id: number, data: Partial<{ name: string; nipt: string; username: string | null; password: string | null }>): Promise<Client> {
    const response = await api.put(`/clients/${id}`, data);
    return response.data;
  },
  async deleteClient(id: number): Promise<{ message: string }> {
    const response = await api.delete(`/clients/${id}`);
    return response.data;
  },
};

export const servicePeriodsApi = {
  async getPeriods(): Promise<ServicePeriod[]> {
    const response = await api.get('/service-periods');
    return response.data;
  },
  async createPeriod(data: { year: number; month: number }): Promise<ServicePeriod> {
    const response = await api.post('/service-periods', data);
    return response.data;
  },
  /** Create the month after the latest period, copying one fresh row per client (all todo). Admin only. */
  async rollover(fromPeriodId?: number): Promise<ServicePeriod> {
    const response = await api.post('/service-periods/rollover', fromPeriodId ? { fromPeriodId } : {});
    return response.data;
  },
};

export const clientServicePeriodsApi = {
  async getMatrix(periodId: number): Promise<MatrixPayload> {
    const response = await api.get('/client-service-periods', { params: { periodId } });
    return response.data;
  },
  async updateStatus(rowId: number, field: string, status: ServiceStatus): Promise<ClientServicePeriodRow> {
    const response = await api.put(`/client-service-periods/${rowId}`, { field, status });
    return response.data;
  },
  async rotate(rowId: number, field: string): Promise<ClientServicePeriodRow> {
    const response = await api.post(`/client-service-periods/${rowId}/rotate`, { field });
    return response.data;
  },
  async updateComment(rowId: number, comment: string): Promise<ClientServicePeriodRow> {
    const response = await api.put(`/client-service-periods/${rowId}/comment`, { comment });
    return response.data;
  },
  async bulk(periodId: number): Promise<{ created: number }> {
    const response = await api.post('/client-service-periods/bulk', { periodId });
    return response.data;
  },
  exportUrl(periodId: number): string {
    return `${API_URL}/api/client-service-periods/export?periodId=${periodId}`;
  },
};

export default api;
