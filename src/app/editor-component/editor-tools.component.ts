import { Component, EventEmitter, Input, Output } from '@angular/core';

interface EditorTool {
  id: string;
  name: string;
  hint: string;
}

@Component({
  selector: 'app-editor-tools',
  standalone: true,
  templateUrl: './editor-tools.component.html',
  styleUrls: ['./editor-tools.component.css']
})
export class EditorToolsComponent {
  @Input() activeToolId = 'text';
  @Output() toolChange = new EventEmitter<string>();

  readonly tools: EditorTool[] = [
    { id: 'text', name: 'Text', hint: 'T' },
    { id: 'highlight', name: 'Highlight', hint: 'H' },
    { id: 'draw', name: 'Draw', hint: 'D' },
    { id: 'shape', name: 'Shapes', hint: 'S' },
    { id: 'image', name: 'Image', hint: 'I' },
    { id: 'signature', name: 'Signature', hint: 'Sig' }
  ];
}
