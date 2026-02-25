import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, DestroyRef, inject } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  ValidationMessageMap,
  getControlErrorMessage,
  shouldShowControlError
} from '../shared/forms/validation-helpers';

type ForgotPasswordFormControls = {
  email: FormControl<string>;
};

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './forgot-password.html',
  styleUrls: ['./forgot-password.css']
})
export class ForgotPasswordComponent {
  private readonly formBuilder = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  submitted = false;
  isSubmitting = false;
  successMessage: string | null = null;
  errorMessage: string | null = null;

  readonly forgotPasswordForm: FormGroup<ForgotPasswordFormControls> = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]]
  });

  private readonly emailValidationMessages: ValidationMessageMap = {
    required: 'Email is required.',
    email: 'Enter a valid email address.'
  };

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((queryParams) => {
      const email = queryParams.get('email');
      if (email) {
        this.forgotPasswordForm.patchValue({ email });
      }
    });
  }

  isEmailInvalid(): boolean {
    return shouldShowControlError(this.forgotPasswordForm.controls.email, this.submitted);
  }

  getEmailError(): string | null {
    return getControlErrorMessage(
      this.forgotPasswordForm.controls.email,
      this.submitted,
      this.emailValidationMessages
    );
  }

  async handleForgotPasswordSubmit(): Promise<void> {
    this.submitted = true;
    this.errorMessage = null;
    this.successMessage = null;

    if (this.forgotPasswordForm.invalid) {
      this.forgotPasswordForm.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;

    try {
      const email = this.forgotPasswordForm.controls.email.value.trim();
      await this.simulateForgotPasswordRequest(email.includes('fail'));
      this.successMessage = `Reset link sent to ${email}. Check your inbox and spam folder.`;
    } catch {
      this.errorMessage = 'Unable to send reset link right now. Please try again shortly.';
    } finally {
      this.isSubmitting = false;
    }
  }

  private simulateForgotPasswordRequest(shouldFail: boolean): Promise<void> {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        if (shouldFail) {
          reject(new Error('Simulated forgot password failure.'));
          return;
        }

        resolve();
      }, 900);
    });
  }
}
