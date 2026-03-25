import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-editor-toolbar',
  standalone: true,
  templateUrl: './editor-toolbar.component.html',
  styleUrls: ['./editor-toolbar.component.css']
})
export class EditorToolbarComponent {
  @Input() fileName = 'Untitled.pdf';
  @Input() zoom = 100;
  @Input() sidebarCollapsed = false;
  searchQuery = '';

  @Output() toggleSidebar = new EventEmitter<void>();
  @Output() undo = new EventEmitter<void>();
  @Output() redo = new EventEmitter<void>();
  @Output() search = new EventEmitter<string>();
  @Output() print = new EventEmitter<void>();
  @Output() share = new EventEmitter<void>();
  @Output() done = new EventEmitter<void>();
  @Output() zoomIn = new EventEmitter<void>();
  @Output() zoomOut = new EventEmitter<void>();
  @Output() resetZoom = new EventEmitter<void>();
  @Output() download = new EventEmitter<void>();

  onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement | null;
    this.searchQuery = input?.value ?? '';
  }

  onSearchSubmit(): void {
    this.search.emit(this.searchQuery.trim());
  }
}
