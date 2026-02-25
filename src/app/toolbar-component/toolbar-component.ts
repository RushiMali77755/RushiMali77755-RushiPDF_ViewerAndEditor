import { Component } from '@angular/core';
import { ToolsComponent } from './tools.component';

@Component({
  selector: 'app-toolbar',
  standalone: true,
  imports: [ToolsComponent],
  template: `<app-tools></app-tools>`
})
export class ToolbarComponent {}
