import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class GlobalErrorService {
  private readonly messageSignal = signal<string | null>(null);

  readonly message = this.messageSignal.asReadonly();

  setMessage(message: string): void {
    this.messageSignal.set(message);
  }

  clear(): void {
    this.messageSignal.set(null);
  }
}
