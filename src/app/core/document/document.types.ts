export interface DocumentResponse {
  id: string;
  fileUrl: string;
  fileName: string | null;
  editingStateJson: string;
  lastPage: number;
  zoomLevel: number;
  updatedAt: string;
}

export interface CreateDocumentRequest {
  fileUrl: string;
  fileName?: string | null;
}

export interface SaveDocumentStateRequest {
  editingStateJson: string;
  lastPage: number;
  zoomLevel: number;
}
