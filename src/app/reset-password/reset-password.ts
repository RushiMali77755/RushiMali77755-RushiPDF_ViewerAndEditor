import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  ValidationMessageMap,
  getControlErrorMessage,
  matchingFieldsValidator,
  shouldShowControlError
} from '../shared/forms/validation-helpers';

type ResetPasswordFormControls = {
  password: FormControl<string>;
  confirmPassword: FormControl<string>;
};

type ResetPasswordField = keyof ResetPasswordFormControls;

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './reset-password.html',
  styleUrls: ['./reset-password.css']
})
export class ResetPasswordComponent {
  private readonly formBuilder = inject(FormBuilder);

  submitted = false;
  isSubmitting = false;
  successMessage: string | null = null;
  errorMessage: string | null = null;

  showPassword = false;
  showConfirmPassword = false;

  readonly resetPasswordForm: FormGroup<ResetPasswordFormControls> = this.formBuilder.nonNullable.group(
    {
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', [Validators.required]]
    },
    {
      validators: [matchingFieldsValidator('password', 'confirmPassword', 'passwordMismatch')]
    }
  );

  private readonly validationMessages: Readonly<Record<ResetPasswordField, ValidationMessageMap>> = {
    password: {
      required: 'New password is required.',
      minlength: 'Password must be at least 8 characters.'
    },
    confirmPassword: {
      required: 'Confirm password is required.'
    }
  };

  get passwordInputType(): 'text' | 'password' {
    return this.showPassword ? 'text' : 'password';
  }

  get confirmPasswordInputType(): 'text' | 'password' {
    return this.showConfirmPassword ? 'text' : 'password';
  }

  togglePasswordVisibility(field: ResetPasswordField): void {
    if (field === 'password') {
      this.showPassword = !this.showPassword;
      return;
    }

    this.showConfirmPassword = !this.showConfirmPassword;
  }

  isFieldInvalid(field: ResetPasswordField): boolean {
    return shouldShowControlError(this.resetPasswordForm.controls[field], this.submitted);
  }

  getFieldError(field: ResetPasswordField): string | null {
    return getControlErrorMessage(this.resetPasswordForm.controls[field], this.submitted, this.validationMessages[field]);
  }

  getPasswordMismatchError(): string | null {
    const shouldShowMismatch = this.resetPasswordForm.hasError('passwordMismatch') && (this.submitted || this.resetPasswordForm.touched);
    return shouldShowMismatch ? 'Password and confirm password must match.' : null;
  }

  async handleResetPasswordSubmit(): Promise<void> {
    this.submitted = true;
    this.successMessage = null;
    this.errorMessage = null;

    if (this.resetPasswordForm.invalid) {
      this.resetPasswordForm.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;

    try {
      const payload = this.resetPasswordForm.getRawValue();
      await this.simulateResetPasswordRequest(payload.password.includes('fail'));
      this.successMessage = 'Password updated successfully. You can now log in with your new password.';
      console.log('Reset password payload ready for API integration.');
      this.resetPasswordForm.reset();
      this.submitted = false;
    } catch {
      this.errorMessage = 'Unable to reset password right now. Please try again.';
    } finally {
      this.isSubmitting = false;
    }
  }

  private simulateResetPasswordRequest(shouldFail: boolean): Promise<void> {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        if (shouldFail) {
          reject(new Error('Simulated reset password failure.'));
          return;
        }

        resolve();
      }, 900);
    });
  }
}
