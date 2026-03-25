export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
}

export interface TokenResponse {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  user: AuthenticatedUser;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
}

export interface MessageResponse {
  message: string;
}

export type OAuthProvider = 'google' | 'facebook' | 'twitter';
