import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  Input,
  NgZone,
  OnChanges,
  OnDestroy,
  PLATFORM_ID,
  SecurityContext,
  SimpleChanges,
  ViewChild,
  inject
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

type PdfJsModule = typeof import('pdfjs-dist/legacy/build/pdf.mjs');
type PdfDocumentProxy = import('pdfjs-dist/types/src/display/api').PDFDocumentProxy;
type PdfPageProxy = import('pdfjs-dist/types/src/display/api').PDFPageProxy;
type PdfRenderTask = import('pdfjs-dist/types/src/display/api').RenderTask;
type PdfTextContent = import('pdfjs-dist/types/src/display/api').TextContent;
type PdfTextItem = import('pdfjs-dist/types/src/display/api').TextItem;
type PdfPageViewport = import('pdfjs-dist/types/src/display/display_utils').PageViewport;

@Component({
  selector: 'app-editor-canvas',
  standalone: true,
  templateUrl: './editor-canvas.component.html',
  styleUrls: ['./editor-canvas.component.css']
})
export class EditorCanvasComponent implements AfterViewInit, OnChanges, OnDestroy {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly changeDetectorRef = inject(ChangeDetectorRef);
  private readonly ngZone = inject(NgZone);

  @ViewChild('pdfPageCanvas') pdfPageCanvasRef?: ElementRef<HTMLCanvasElement>;
  @ViewChild('pdfTextLayer') pdfTextLayerRef?: ElementRef<HTMLDivElement>;

  private pdfJsModule: PdfJsModule | null = null;
  private currentSourceUrl: string | null = null;
  private pdfDocument: PdfDocumentProxy | null = null;
  private pageRenderTask: PdfRenderTask | null = null;
  private renderCycle = 0;
  private renderQueue: Promise<void> = Promise.resolve();
  private latestRenderRequestId = 0;
  private readonly thumbnailCache = new Map<number, string>();

  @Input() fileName = 'Untitled.pdf';
  @Input() pdfPreviewUrl: SafeResourceUrl | null = null;
  @Input() zoom = 100;
  @Input() isLoading = false;
  @Input() currentPage = 1;

  totalPages = 0;
  renderErrorMessage: string | null = null;
  isPageRendering = false;

  ngAfterViewInit(): void {
    void this.ensureDocumentLoadedAndRender();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['pdfPreviewUrl']) {
      void this.ensureDocumentLoadedAndRender(true);
      return;
    }

    if (changes['isLoading'] && !this.isLoading && this.pdfDocument) {
      void this.renderCurrentPage();
      return;
    }

    if (changes['zoom'] || changes['currentPage']) {
      void this.renderCurrentPage();
    }
  }

  ngOnDestroy(): void {
    this.cancelCurrentRenderTask();
    this.clearDocument();
  }

  private async ensureDocumentLoadedAndRender(forceReload = false): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const sourceUrl = this.getSanitizedSourceUrl();
    if (!sourceUrl) {
      this.renderErrorMessage = null;
      this.totalPages = 0;
      this.setPageRendering(false);
      this.resetTextLayer();
      this.clearDocument();
      return;
    }

    if (!forceReload && this.pdfDocument && sourceUrl === this.currentSourceUrl) {
      await this.renderCurrentPage();
      return;
    }

    this.setPageRendering(true);
    this.renderErrorMessage = null;
    this.thumbnailCache.clear();
    this.cancelCurrentRenderTask();
    this.clearDocument();

    try {
      const pdfjs = await this.getPdfJsModule();
      const loadingTask = pdfjs.getDocument(sourceUrl);
      this.pdfDocument = await loadingTask.promise;
      this.currentSourceUrl = sourceUrl;
      this.totalPages = this.pdfDocument.numPages;
      await this.renderCurrentPage();
      void this.renderSidebarThumbnails();
    } catch {
      this.renderErrorMessage = 'Unable to load PDF. Please upload a valid file again.';
      this.setPageRendering(false);
    }
  }

  private async renderCurrentPage(): Promise<void> {
    const requestId = ++this.latestRenderRequestId;
    this.renderQueue = this.renderQueue
      .catch(() => undefined)
      .then(async () => {
        if (requestId !== this.latestRenderRequestId) {
          return;
        }
        await this.renderCurrentPageInternal(requestId);
      });

    return this.renderQueue;
  }

  private async renderCurrentPageInternal(requestId: number): Promise<void> {
    if (!this.pdfDocument) {
      this.setPageRendering(false);
      return;
    }

    if (!this.pdfPageCanvasRef) {
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
    }

    if (!this.pdfPageCanvasRef) {
      this.setPageRendering(false);
      return;
    }

    const currentRenderCycle = ++this.renderCycle;
    this.setPageRendering(true);
    this.renderErrorMessage = null;

    try {
      if (requestId !== this.latestRenderRequestId) {
        return;
      }
      const safePage = this.getSafePageNumber();
      const page = await this.pdfDocument.getPage(safePage);
      if (requestId !== this.latestRenderRequestId) {
        return;
      }
      const viewport = await this.paintPageToCanvas(
        page,
        this.pdfPageCanvasRef.nativeElement,
        this.computeRenderScale()
      );
      await this.renderTextLayer(page, viewport);
    } catch (error) {
      if ((error as { name?: string }).name === 'RenderingCancelledException') {
        return;
      }

      // Fallback retry with a simpler render path to recover from canvas/devicePixelRatio issues.
      const fallbackRendered = await this.tryFallbackRender();
      if (fallbackRendered) {
        this.renderErrorMessage = null;
        return;
      }

      console.error('[EditorCanvas] PDF render failed:', error);
      this.renderErrorMessage = 'Could not render this page right now.';
    } finally {
      if (currentRenderCycle === this.renderCycle) {
        this.setPageRendering(false);
      }
    }
  }

  private async tryFallbackRender(): Promise<boolean> {
    if (!this.pdfDocument || !this.pdfPageCanvasRef) {
      return false;
    }

    try {
      const safePage = this.getSafePageNumber();
      const page = await this.pdfDocument.getPage(safePage);
      const canvasElement = this.pdfPageCanvasRef.nativeElement;
      const viewport = page.getViewport({ scale: this.computeRenderScale() });
      const renderContext = canvasElement.getContext('2d');
      if (!renderContext) {
        return false;
      }

      canvasElement.width = Math.floor(viewport.width);
      canvasElement.height = Math.floor(viewport.height);
      canvasElement.style.width = `${Math.floor(viewport.width)}px`;
      canvasElement.style.height = `${Math.floor(viewport.height)}px`;

      renderContext.setTransform(1, 0, 0, 1, 0, 0);
      renderContext.clearRect(0, 0, viewport.width, viewport.height);

      const fallbackTask = page.render({
        canvas: canvasElement,
        canvasContext: renderContext,
        viewport,
        background: '#ffffff'
      });
      this.pageRenderTask = fallbackTask;
      await fallbackTask.promise;
      await this.renderTextLayer(page, viewport);
      if (this.pageRenderTask === fallbackTask) {
        this.pageRenderTask = null;
      }
      return true;
    } catch (fallbackError) {
      if ((fallbackError as { name?: string }).name !== 'RenderingCancelledException') {
        console.error('[EditorCanvas] Fallback render failed:', fallbackError);
      }
      return false;
    }
  }

  private async renderSidebarThumbnails(): Promise<void> {
    if (!this.pdfDocument) {
      return;
    }

    const thumbnailTargets = Array.from(
      document.querySelectorAll<HTMLElement>('.thumbnail-list .thumb-surface')
    );
    if (!thumbnailTargets.length) {
      return;
    }

    const maxThumbnails = Math.min(thumbnailTargets.length, this.pdfDocument.numPages);
    for (let index = 0; index < maxThumbnails; index += 1) {
      const pageNumber = index + 1;
      const thumbnailDataUrl = await this.getThumbnailForPage(pageNumber);
      if (!thumbnailDataUrl) {
        continue;
      }

      const target = thumbnailTargets[index];
      target.style.background = `#ffffff url("${thumbnailDataUrl}") center top / cover no-repeat`;
      target.style.boxShadow = 'inset 0 0 0 1px rgba(0, 0, 0, 0.08)';
    }
  }

  private async getThumbnailForPage(pageNumber: number): Promise<string | null> {
    const cachedThumbnail = this.thumbnailCache.get(pageNumber);
    if (cachedThumbnail) {
      return cachedThumbnail;
    }

    if (!this.pdfDocument) {
      return null;
    }

    try {
      const page = await this.pdfDocument.getPage(pageNumber);
      const thumbnailCanvas = document.createElement('canvas');
      await this.paintThumbnailToCanvas(page, thumbnailCanvas, 0.26);
      const dataUrl = thumbnailCanvas.toDataURL('image/png');
      this.thumbnailCache.set(pageNumber, dataUrl);
      return dataUrl;
    } catch (error) {
      console.warn(`[EditorCanvas] Thumbnail generation failed for page ${pageNumber}.`, error);
      return null;
    }
  }

  private async paintPageToCanvas(
    page: PdfPageProxy,
    canvasElement: HTMLCanvasElement,
    scale: number
  ): Promise<PdfPageViewport> {
    const viewport = page.getViewport({ scale });
    const renderContext = canvasElement.getContext('2d');
    if (!renderContext) {
      return viewport;
    }

    const pixelRatio = window.devicePixelRatio || 1;
    canvasElement.width = Math.floor(viewport.width * pixelRatio);
    canvasElement.height = Math.floor(viewport.height * pixelRatio);
    canvasElement.style.width = `${Math.floor(viewport.width)}px`;
    canvasElement.style.height = `${Math.floor(viewport.height)}px`;

    renderContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    renderContext.clearRect(0, 0, viewport.width, viewport.height);

    const renderTask = page.render({ canvas: canvasElement, canvasContext: renderContext, viewport });
    this.pageRenderTask = renderTask;
    await renderTask.promise;
    if (this.pageRenderTask === renderTask) {
      this.pageRenderTask = null;
    }

    return viewport;
  }

  private async paintThumbnailToCanvas(
    page: PdfPageProxy,
    canvasElement: HTMLCanvasElement,
    scale: number
  ): Promise<void> {
    const viewport = page.getViewport({ scale });
    const renderContext = canvasElement.getContext('2d');
    if (!renderContext) {
      return;
    }

    canvasElement.width = Math.floor(viewport.width);
    canvasElement.height = Math.floor(viewport.height);
    canvasElement.style.width = `${Math.floor(viewport.width)}px`;
    canvasElement.style.height = `${Math.floor(viewport.height)}px`;

    renderContext.clearRect(0, 0, viewport.width, viewport.height);
    const renderTask = page.render({ canvas: canvasElement, canvasContext: renderContext, viewport });
    await renderTask.promise;
  }

  private getSanitizedSourceUrl(): string | null {
    if (!this.pdfPreviewUrl) {
      return null;
    }
    return this.sanitizer.sanitize(SecurityContext.RESOURCE_URL, this.pdfPreviewUrl);
  }

  private computeRenderScale(): number {
    const boundedZoom = Math.max(40, Math.min(300, this.zoom));
    return boundedZoom / 100;
  }

  private getSafePageNumber(): number {
    if (!this.totalPages) {
      return 1;
    }
    return Math.max(1, Math.min(this.currentPage, this.totalPages));
  }

  private cancelCurrentRenderTask(): void {
    if (!this.pageRenderTask) {
      return;
    }
    this.pageRenderTask.cancel();
    this.pageRenderTask = null;
  }

  private clearDocument(): void {
    if (this.pdfDocument) {
      void this.pdfDocument.destroy();
    }
    this.resetTextLayer();
    this.pdfDocument = null;
    this.currentSourceUrl = null;
  }

  private async getPdfJsModule(): Promise<PdfJsModule> {
    if (this.pdfJsModule) {
      return this.pdfJsModule;
    }

    this.pdfJsModule = await import('pdfjs-dist/legacy/build/pdf.mjs');
    if (!this.pdfJsModule.GlobalWorkerOptions.workerSrc) {
      this.pdfJsModule.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/legacy/build/pdf.worker.mjs',
        import.meta.url
      ).toString();
    }

    return this.pdfJsModule;
  }

  private setPageRendering(isRendering: boolean): void {
    this.ngZone.run(() => {
      this.isPageRendering = isRendering;
      this.changeDetectorRef.markForCheck();
    });
  }

  private async renderTextLayer(page: PdfPageProxy, viewport: PdfPageViewport): Promise<void> {
    if (!this.pdfTextLayerRef) {
      return;
    }

    const textLayer = this.pdfTextLayerRef.nativeElement;
    textLayer.replaceChildren();
    textLayer.style.width = `${Math.floor(viewport.width)}px`;
    textLayer.style.height = `${Math.floor(viewport.height)}px`;

    const pdfjs = await this.getPdfJsModule();
    const textContent = (await page.getTextContent()) as PdfTextContent;

    for (const contentItem of textContent.items) {
      if (!('str' in contentItem)) {
        continue;
      }

      const textItem = contentItem as PdfTextItem;
      const textSpan = document.createElement('span');
      textSpan.textContent = textItem.str;

      const transformed = pdfjs.Util.transform(viewport.transform, textItem.transform);
      const fontHeight = Math.hypot(transformed[2], transformed[3]);
      const left = transformed[4];
      const top = transformed[5] - fontHeight;
      const scaleXBase = Math.hypot(transformed[0], transformed[1]);
      const scaleX = textItem.width ? scaleXBase / textItem.width : 1;

      textSpan.style.left = `${left}px`;
      textSpan.style.top = `${top}px`;
      textSpan.style.fontSize = `${fontHeight}px`;
      textSpan.style.transform = `scaleX(${scaleX})`;
      textSpan.style.fontFamily = textItem.fontName || 'sans-serif';
      textSpan.style.transformOrigin = '0 0';

      textLayer.appendChild(textSpan);
    }
  }

  private resetTextLayer(): void {
    if (!this.pdfTextLayerRef) {
      return;
    }

    const textLayer = this.pdfTextLayerRef.nativeElement;
    textLayer.replaceChildren();
    textLayer.style.width = '0';
    textLayer.style.height = '0';
  }
}
