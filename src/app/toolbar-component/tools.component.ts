import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';

type ToolCard = {
  title: string;
  slug: string;
  glyph: string;
};

@Component({
  selector: 'app-tools',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './tools.component.html',
  styleUrls: ['./tools.component.css']
})
export class ToolsComponent {
  readonly tools: readonly ToolCard[] = [
    { title: 'Annotate PDF', slug: 'annotate-pdf', glyph: 'A' },
    { title: 'Edit PDF', slug: 'edit-pdf', glyph: 'E' },
    { title: 'Sign PDF', slug: 'sign-pdf', glyph: 'S' },
    { title: 'Convert Document', slug: 'convert-document', glyph: 'C' },
    { title: 'Merge Documents', slug: 'merge-documents', glyph: 'M' },
    { title: 'Compress PDF', slug: 'compress-pdf', glyph: 'Cp' },
    { title: 'Redact PDF', slug: 'redact-pdf', glyph: 'R' },
    { title: 'Organize Pages', slug: 'organize-pages', glyph: 'O' },
    { title: 'Split & Extract Pages', slug: 'split-extract-pages', glyph: 'Sp' },
    { title: 'Password Protect', slug: 'password-protect', glyph: 'P' },
    { title: 'Unlock PDF', slug: 'unlock-pdf', glyph: 'U' },
    { title: 'Add Watermark', slug: 'add-watermark', glyph: 'W' },
    { title: 'Rotate Pages', slug: 'rotate-pages', glyph: 'Rt' },
    { title: 'Delete Pages', slug: 'delete-pages', glyph: 'D' },
    { title: 'Crop Pages', slug: 'crop-pages', glyph: 'Cr' }
  ];

  trackBySlug(_: number, tool: ToolCard): string {
    return tool.slug;
  }

  onToolSelect(tool: ToolCard): void {
    // Placeholder for future tool routing/actions.
    console.log('Tool selected:', tool.slug);
  }
}
