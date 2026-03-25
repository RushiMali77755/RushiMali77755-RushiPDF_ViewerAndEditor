import { Component, inject } from '@angular/core';
import { animate, group, query, style, transition, trigger } from '@angular/animations';
import { Router, RouterModule, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth/auth.service';
import { GlobalErrorService } from './core/http/global-error.service';

const routeTransitionAnimation = trigger('routeTransition', [
  transition('* <=> *', [
    group([
      query(
        ':leave',
        [
          animate(
            '220ms cubic-bezier(0.4, 0, 1, 1)',
            style({ opacity: 0, transform: 'translate3d(0, -10px, 0)' })
          )
        ],
        { optional: true }
      ),
      query(
        ':enter',
        [
          style({ opacity: 0, transform: 'translate3d(0, 14px, 0)' }),
          animate(
            '420ms cubic-bezier(0.22, 1, 0.36, 1)',
            style({ opacity: 1, transform: 'translate3d(0, 0, 0)' })
          )
        ],
        { optional: true }
      )
    ])
  ])
]);

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './app.html',
  styleUrls: ['./app.css'],
  animations: [routeTransitionAnimation]
})
export class App {
  protected readonly authService = inject(AuthService);
  protected readonly globalErrorService = inject(GlobalErrorService);
  private readonly router = inject(Router);

  getRouteAnimationData(outlet: RouterOutlet): string {
    return (outlet.activatedRouteData?.['animation'] as string | undefined) ?? 'default';
  }

  dismissGlobalError(): void {
    this.globalErrorService.clear();
  }

  handleLogout(): void {
    this.authService.logout().subscribe({
      next: () => {
        void this.router.navigateByUrl('/');
      },
      error: () => {
        this.authService.clearSession();
        void this.router.navigateByUrl('/');
      }
    });
  }
}
