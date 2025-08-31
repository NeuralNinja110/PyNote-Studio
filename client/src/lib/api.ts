import { queryClient } from "./queryClient";

export interface ApiResponse<T = any> {
  data?: T;
  error?: string;
  message?: string;
}

export async function apiCall<T = any>(
  method: string,
  url: string,
  data?: unknown
): Promise<ApiResponse<T>> {
  try {
    const response = await fetch(url, {
      method,
      headers: data ? { "Content-Type": "application/json" } : {},
      body: data ? JSON.stringify(data) : undefined,
      credentials: "include",
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`${response.status}: ${errorText}`);
    }

    const result = await response.json();
    return { data: result };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return { error: message };
  }
}

export const api = {
  get: <T>(url: string) => apiCall<T>('GET', url),
  post: <T>(url: string, data?: unknown) => apiCall<T>('POST', url, data),
  put: <T>(url: string, data?: unknown) => apiCall<T>('PUT', url, data),
  delete: <T>(url: string) => apiCall<T>('DELETE', url),
};

// Utility functions for common operations
export const fileApi = {
  getTree: () => api.get('/api/files/tree'),
  getFile: (id: string) => api.get(`/api/files/${id}`),
  createFile: (data: any) => api.post('/api/files', data),
  updateFile: (id: string, data: any) => api.put(`/api/files/${id}`, data),
  deleteFile: (id: string) => api.delete(`/api/files/${id}`),
};

export const notebookApi = {
  getNotebook: (id: string) => api.get(`/api/notebooks/${id}`),
  getCells: (notebookId: string) => api.get(`/api/notebooks/${notebookId}/cells`),
  createCell: (notebookId: string, data: any) => api.post(`/api/notebooks/${notebookId}/cells`, data),
  updateCell: (cellId: string, data: any) => api.put(`/api/cells/${cellId}`, data),
  deleteCell: (cellId: string) => api.delete(`/api/cells/${cellId}`),
  executeCell: (cellId: string) => api.post(`/api/cells/${cellId}/execute`),
  runAll: (notebookId: string) => api.post(`/api/notebooks/${notebookId}/run-all`),
};

export const aiApi = {
  createSession: (data: any) => api.post('/api/ai/sessions', data),
  getMessages: (sessionId: string) => api.get(`/api/ai/sessions/${sessionId}/messages`),
  sendMessage: (sessionId: string, data: any) => api.post(`/api/ai/sessions/${sessionId}/messages`, data),
  getModels: (provider: string) => api.get(`/api/ai/models/${provider}`),
};

export const knowledgeApi = {
  getContext: (notebookId: string) => api.get(`/api/knowledge/${notebookId}`),
  clearContext: (notebookId: string) => api.delete(`/api/knowledge/${notebookId}`),
};
