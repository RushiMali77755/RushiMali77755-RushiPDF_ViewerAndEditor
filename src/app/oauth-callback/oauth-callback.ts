import { isPlatformBrowser } from '@angular/common';
import { Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';

@Component({
  selector: 'app-oauth-callback',
  standalone: true,
  templateUrl: './oauth-callback.html',
  styleUrls: ['./oauth-callback.css']
})
export class OAuthCallbackComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.authService.refresh().subscribe({
      next: () => {
        void this.router.navigateByUrl('/toolbar');
      },
      error: () => {
        this.authService.clearSession();
        void this.router.navigate(['/login'], {
          queryParams: { mode: 'login', reason: 'oauthFailed' }
        });
      }
    });
  }
}
