import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export type ValidationMessageMap = Readonly<Record<string, string>>;

export function matchingFieldsValidator(
  primaryFieldName: string,
  confirmFieldName: string,
  errorKey = 'fieldsMismatch'
): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const primaryControl = group.get(primaryFieldName);
    const confirmControl = group.get(confirmFieldName);

    if (!primaryControl || !confirmControl) {
      return null;
    }

    const primaryValue = primaryControl.value as string | null | undefined;
    const confirmValue = confirmControl.value as string | null | undefined;

    if (!primaryValue || !confirmValue) {
      return null;
    }

    return primaryValue === confirmValue ? null : { [errorKey]: true };
  };
}

export function shouldShowControlError(control: AbstractControl | null, submitted: boolean): boolean {
  return !!control && control.invalid && (control.touched || submitted);
}

export function getControlErrorMessage(
  control: AbstractControl | null,
  submitted: boolean,
  messages: ValidationMessageMap
): string | null {
  if (!shouldShowControlError(control, submitted) || !control?.errors) {
    return null;
  }

  for (const errorKey of Object.keys(messages)) {
    if (control.errors[errorKey]) {
      return messages[errorKey];
    }
  }

  return 'Please review this field.';
}
