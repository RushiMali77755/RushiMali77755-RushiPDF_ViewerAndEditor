import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-editor-sidebar',
  standalone: true,
  templateUrl: './editor-sidebar.component.html',
  styleUrls: ['./editor-sidebar.component.css']
})
export class EditorSidebarComponent {
  @Input() pages: number[] = [];
  @Input() currentPage = 1;
  @Input() collapsed = false;

  @Output() toggleCollapsed = new EventEmitter<void>();
  @Output() selectPage = new EventEmitter<number>();
  @Output() addPage = new EventEmitter<void>();
  @Output() deletePage = new EventEmitter<void>();
}
