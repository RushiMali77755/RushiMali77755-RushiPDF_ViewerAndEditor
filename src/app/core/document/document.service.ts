import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CreateDocumentRequest,
  DocumentResponse,
  SaveDocumentStateRequest
} from './document.types';

@Injectable({ providedIn: 'root' })
export class DocumentService {
  private readonly http = inject(HttpClient);

  getDocuments(): Observable<DocumentResponse[]> {
    return this.http.get<DocumentResponse[]>(`${environment.apiBaseUrl}/documents`, {
      withCredentials: true
    });
  }

  createDocument(payload: CreateDocumentRequest): Observable<DocumentResponse> {
    return this.http.post<DocumentResponse>(`${environment.apiBaseUrl}/documents`, payload, {
      withCredentials: true
    });
  }

  saveDocumentState(documentId: string, state: SaveDocumentStateRequest): Observable<DocumentResponse> {
    return this.http.put<DocumentResponse>(
      `${environment.apiBaseUrl}/documents/${documentId}/state`,
      state,
      { withCredentials: true }
    );
  }
}
