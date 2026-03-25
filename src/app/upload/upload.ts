import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { EditorSessionService } from '../core/document/editor-session.service';

@Component({
  selector: 'app-upload',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './upload.html',
  styleUrls: ['./upload.css']
})
export class UploadComponent {
  readonly maxFileSizeMb = 100;

  selectedFile: File | null = null;
  fileErrorMessage: string | null = null;
  isDragOver = false;
  isStartingEditor = false;

  constructor(
    private readonly router: Router,
    private readonly editorSessionService: EditorSessionService
  ) {}

  get hasSelectedFile(): boolean {
    return !!this.selectedFile;
  }

  get selectedFileLabel(): string {
    if (!this.selectedFile) {
      return 'No file selected';
    }

    return `Selected: ${this.selectedFile.name}`;
  }

  openFilePicker(fileInput: HTMLInputElement): void {
    fileInput.click();
  }

  onFileSelect(event: Event): void {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.item(0) ?? null;
    this.processIncomingFile(file);
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = true;
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = false;
    const file = event.dataTransfer?.files?.item(0) ?? null;
    this.processIncomingFile(file);
  }

  async startEditing(): Promise<void> {
    if (!this.selectedFile || this.isStartingEditor) {
      return;
    }

    this.isStartingEditor = true;
    try {
      this.editorSessionService.setSelectedFile(this.selectedFile);
      await this.router.navigate(['/editor']);
    } finally {
      this.isStartingEditor = false;
    }
  }

  private processIncomingFile(file: File | null): void {
    this.fileErrorMessage = null;
    this.selectedFile = null;
    if (!file) {
      return;
    }

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isWithinLimit = file.size <= this.maxFileSizeMb * 1024 * 1024;

    if (!isPdf) {
      this.fileErrorMessage = 'Only PDF files are supported.';
      return;
    }

    if (!isWithinLimit) {
      this.fileErrorMessage = `File exceeds ${this.maxFileSizeMb} MB limit.`;
      return;
    }

    this.selectedFile = file;
  }
}
