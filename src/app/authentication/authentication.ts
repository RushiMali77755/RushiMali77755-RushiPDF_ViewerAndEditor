import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, DestroyRef, inject } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  ValidationMessageMap,
  getControlErrorMessage,
  matchingFieldsValidator,
  shouldShowControlError
} from '../shared/forms/validation-helpers';

type AuthMode = 'login' | 'register';
type PasswordTarget = 'login' | 'register' | 'confirmRegister';

type LoginFormControls = {
  email: FormControl<string>;
  password: FormControl<string>;
};

type RegisterFormControls = {
  fullName: FormControl<string>;
  email: FormControl<string>;
  password: FormControl<string>;
  confirmPassword: FormControl<string>;
  acceptTerms: FormControl<boolean>;
};

@Component({
  selector: 'app-authentication',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './authentication.html',
  styleUrls: ['./authentication.css']
})
export class Authentication {
  private readonly formBuilder = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  mode: AuthMode = 'login';

  loginSubmitted = false;
  registerSubmitted = false;

  isLoginSubmitting = false;
  isRegisterSubmitting = false;

  loginErrorMessage: string | null = null;
  registerErrorMessage: string | null = null;
  registerSuccessMessage: string | null = null;

  showLoginPassword = false;
  showRegisterPassword = false;
  showRegisterConfirmPassword = false;

  readonly loginForm: FormGroup<LoginFormControls> = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });

  readonly registerForm: FormGroup<RegisterFormControls> = this.formBuilder.nonNullable.group(
    {
      fullName: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', [Validators.required]],
      acceptTerms: [false, [Validators.requiredTrue]]
    },
    {
      validators: [matchingFieldsValidator('password', 'confirmPassword', 'passwordMismatch')]
    }
  );

  private readonly loginValidationMessages: Readonly<Record<keyof LoginFormControls, ValidationMessageMap>> = {
    email: {
      required: 'Email is required.',
      email: 'Enter a valid email address.'
    },
    password: {
      required: 'Password is required.',
      minlength: 'Password must be at least 8 characters.'
    }
  };

  private readonly registerValidationMessages: Readonly<Record<keyof RegisterFormControls, ValidationMessageMap>> = {
    fullName: {
      required: 'Full name is required.',
      minlength: 'Use at least 2 characters.'
    },
    email: {
      required: 'Email is required.',
      email: 'Enter a valid email address.'
    },
    password: {
      required: 'Password is required.',
      minlength: 'Password must be at least 8 characters.'
    },
    confirmPassword: {
      required: 'Confirm password is required.'
    },
    acceptTerms: {
      requiredTrue: 'You must accept the terms and conditions.'
    }
  };

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((queryParams) => {
      const nextMode: AuthMode = queryParams.get('mode') === 'register' ? 'register' : 'login';
      if (nextMode !== this.mode) {
        this.mode = nextMode;
        this.clearStatusMessages();
      }
    });
  }

  get forgotPasswordQueryParams(): { email?: string } {
    const email = this.loginForm.controls.email.value.trim();
    return email ? { email } : {};
  }

  get loginPasswordInputType(): 'text' | 'password' {
    return this.showLoginPassword ? 'text' : 'password';
  }

  get registerPasswordInputType(): 'text' | 'password' {
    return this.showRegisterPassword ? 'text' : 'password';
  }

  get registerConfirmPasswordInputType(): 'text' | 'password' {
    return this.showRegisterConfirmPassword ? 'text' : 'password';
  }

  setMode(nextMode: AuthMode): void {
    if (this.mode === nextMode) {
      return;
    }

    this.mode = nextMode;
    this.clearStatusMessages();
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { mode: nextMode },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }

  togglePasswordVisibility(target: PasswordTarget): void {
    if (target === 'login') {
      this.showLoginPassword = !this.showLoginPassword;
      return;
    }

    if (target === 'register') {
      this.showRegisterPassword = !this.showRegisterPassword;
      return;
    }

    this.showRegisterConfirmPassword = !this.showRegisterConfirmPassword;
  }

  isLoginFieldInvalid(field: keyof LoginFormControls): boolean {
    return shouldShowControlError(this.loginForm.controls[field], this.loginSubmitted);
  }

  isRegisterFieldInvalid(field: keyof RegisterFormControls): boolean {
    return shouldShowControlError(this.registerForm.controls[field], this.registerSubmitted);
  }

  getLoginFieldError(field: keyof LoginFormControls): string | null {
    return getControlErrorMessage(
      this.loginForm.controls[field],
      this.loginSubmitted,
      this.loginValidationMessages[field]
    );
  }

  getRegisterFieldError(field: keyof RegisterFormControls): string | null {
    return getControlErrorMessage(
      this.registerForm.controls[field],
      this.registerSubmitted,
      this.registerValidationMessages[field]
    );
  }

  getRegisterPasswordMismatchError(): string | null {
    const shouldShowMismatch = this.registerForm.hasError('passwordMismatch') && (this.registerSubmitted || this.registerForm.touched);
    return shouldShowMismatch ? 'Password and confirm password must match.' : null;
  }

  async handleLoginSubmit(): Promise<void> {
    this.loginSubmitted = true;
    this.loginErrorMessage = null;
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isLoginSubmitting = true;

    try {
      const payload = this.loginForm.getRawValue();
      await this.simulateNetworkRequest(payload.email.includes('fail'));
      console.log('Login payload ready for API integration:', payload);
    } catch {
      this.loginErrorMessage = 'Unable to sign in right now. Please try again in a moment.';
    } finally {
      this.isLoginSubmitting = false;
    }
  }

  async handleRegisterSubmit(): Promise<void> {
    this.registerSubmitted = true;
    this.registerErrorMessage = null;
    this.registerSuccessMessage = null;
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    this.isRegisterSubmitting = true;

    try {
      const payload = this.registerForm.getRawValue();
      await this.simulateNetworkRequest(payload.email.includes('fail'));
      this.registerSuccessMessage = 'Account created. You can now sign in with your credentials.';
      console.log('Register payload ready for API integration:', payload);
      this.setMode('login');
    } catch {
      this.registerErrorMessage = 'Unable to create account right now. Please try again.';
    } finally {
      this.isRegisterSubmitting = false;
    }
  }

  private clearStatusMessages(): void {
    this.loginErrorMessage = null;
    this.registerErrorMessage = null;
  }

  private simulateNetworkRequest(shouldFail: boolean): Promise<void> {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        if (shouldFail) {
          reject(new Error('Simulated request failure.'));
          return;
        }

        resolve();
      }, 950);
    });
  }
}
