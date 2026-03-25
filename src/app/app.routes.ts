import { Routes } from '@angular/router';
import { UploadComponent } from './upload/upload';
import { EditorComponent } from './editor-component/editor-component';
import { ToolbarComponent } from './toolbar-component/toolbar-component';
import { Authentication } from './authentication/authentication';
import { ForgotPasswordComponent } from './forgot-password/forgot-password';
import { ResetPasswordComponent } from './reset-password/reset-password';
import { OAuthCallbackComponent } from './oauth-callback/oauth-callback';

export const routes: Routes = [
  {
    path: '',
    component: UploadComponent,
    data: { animation: 'home' }
  },
  {
    path: 'editor',
    component: EditorComponent,
    data: { animation: 'editor' }
  },
  {
    path: 'toolbar',
    component: ToolbarComponent,
    data: { animation: 'toolbar' }
  },
  {
    path: 'login',
    component: Authentication,
    data: { animation: 'auth' }
  },
  {
    path: 'forgot-password',
    component: ForgotPasswordComponent,
    data: { animation: 'forgotPassword' }
  },
  {
    path: 'reset-password',
    component: ResetPasswordComponent,
    data: { animation: 'resetPassword' }
  },
  {
    path: 'auth/callback',
    component: OAuthCallbackComponent,
    data: { animation: 'oauthCallback' }
  },
  {
    path: '**',
    redirectTo: '',
    pathMatch: 'full'
  }
];
