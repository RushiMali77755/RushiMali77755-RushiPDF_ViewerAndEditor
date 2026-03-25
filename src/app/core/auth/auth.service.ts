import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  LoginRequest,
  MessageResponse,
  OAuthProvider,
  RegisterRequest,
  TokenResponse
} from './auth.types';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  private readonly accessTokenSignal = signal<string | null>(null);
  private readonly userSignal = signal<TokenResponse['user'] | null>(null);

  readonly accessToken = this.accessTokenSignal.asReadonly();
  readonly currentUser = this.userSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.accessTokenSignal() !== null);

  login(email: string, password: string): Observable<TokenResponse> {
    const payload: LoginRequest = { email, password };
    return this.http
      .post<TokenResponse>(`${environment.apiBaseUrl}/auth/login`, payload, { withCredentials: true })
      .pipe(tap((response) => this.storeSession(response)));
  }

  register(payload: RegisterRequest): Observable<TokenResponse> {
    return this.http
      .post<TokenResponse>(`${environment.apiBaseUrl}/auth/register`, payload, { withCredentials: true })
      .pipe(tap((response) => this.storeSession(response)));
  }

  refresh(): Observable<TokenResponse> {
    return this.http
      .post<TokenResponse>(`${environment.apiBaseUrl}/auth/refresh`, {}, { withCredentials: true })
      .pipe(tap((response) => this.storeSession(response)));
  }

  logout(): Observable<MessageResponse> {
    return this.http
      .post<MessageResponse>(`${environment.apiBaseUrl}/auth/logout`, {}, { withCredentials: true })
      .pipe(tap(() => this.clearSession()));
  }

  getAccessToken(): string | null {
    return this.accessTokenSignal();
  }

  clearSession(): void {
    this.accessTokenSignal.set(null);
    this.userSignal.set(null);
  }

  getOAuthAuthorizationUrl(provider: OAuthProvider): string {
    return `${resolveBackendBaseUrl()}/oauth2/authorization/${provider}`;
  }

  private storeSession(response: TokenResponse): void {
    this.accessTokenSignal.set(response.accessToken);
    this.userSignal.set(response.user);
  }
}

function resolveBackendBaseUrl(): string {
  return environment.apiBaseUrl.replace(/\/api\/v1\/?$/, '');
}
