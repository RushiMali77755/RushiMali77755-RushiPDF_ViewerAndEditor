import { isPlatformBrowser } from '@angular/common';
import { Component, OnDestroy, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { EditorSessionService } from '../core/document/editor-session.service';
import { EditorCanvasComponent } from './editor-canvas.component';
import { EditorSidebarComponent } from './editor-sidebar.component';
import { EditorToolbarComponent } from './editor-toolbar.component';
import { EditorToolsComponent } from './editor-tools.component';

@Component({
  selector: 'app-editor',
  standalone: true,
  imports: [
    EditorToolbarComponent,
    EditorSidebarComponent,
    EditorCanvasComponent,
    EditorToolsComponent
  ],
  templateUrl: './editor-component.html',
  styleUrls: ['./editor-component.css']
})
export class EditorComponent implements OnInit, OnDestroy {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly editorSessionService = inject(EditorSessionService);

  private objectUrl: string | null = null;

  selectedFileName = 'Untitled.pdf';
  pdfPreviewUrl: SafeResourceUrl | null = null;
  isLoading = true;

  zoom = 100;
  currentPage = 1;
  sidebarCollapsed = false;
  activeTool = 'text';
  pages: number[] = [1, 2, 3, 4, 5, 6];

  ngOnInit(): void {
    const selectedFile = this.editorSessionService.getSelectedFile();
    if (!selectedFile || !isPlatformBrowser(this.platformId)) {
      this.isLoading = false;
      return;
    }

    this.selectedFileName = selectedFile.name;
    this.objectUrl = URL.createObjectURL(selectedFile);
    this.pdfPreviewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.objectUrl);
    window.requestAnimationFrame(() => {
      this.isLoading = false;
    });
  }

  toggleSidebar(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
  }

  zoomIn(): void {
    this.zoom = Math.min(200, this.zoom + 10);
  }

  zoomOut(): void {
    this.zoom = Math.max(50, this.zoom - 10);
  }

  resetZoom(): void {
    this.zoom = 100;
  }

  setCurrentPage(page: number): void {
    this.currentPage = page;
  }

  addPage(): void {
    this.pages.push(this.pages.length + 1);
  }

  deletePage(): void {
    if (this.pages.length <= 1) {
      return;
    }

    this.pages.pop();
    this.currentPage = Math.min(this.currentPage, this.pages.length);
  }

  setActiveTool(toolId: string): void {
    this.activeTool = toolId;
  }

  downloadDocument(): void {
    const selectedFile = this.editorSessionService.getSelectedFile();
    if (!selectedFile || !this.objectUrl || !isPlatformBrowser(this.platformId)) {
      return;
    }

    const anchor = document.createElement('a');
    anchor.href = this.objectUrl;
    anchor.download = selectedFile.name;
    anchor.click();
  }

  ngOnDestroy(): void {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
    }
  }
}
