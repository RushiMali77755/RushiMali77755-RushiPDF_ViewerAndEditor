import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class EditorSessionService {
  private selectedFile: File | null = null;

  setSelectedFile(file: File): void {
    this.selectedFile = file;
  }

  getSelectedFile(): File | null {
    return this.selectedFile;
  }

  clearSelectedFile(): void {
    this.selectedFile = null;
  }
}
