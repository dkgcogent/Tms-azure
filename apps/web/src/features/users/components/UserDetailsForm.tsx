import type { UseFormReturn } from 'react-hook-form';
import type { UserDetails } from '../schemas';

interface Props {
  form: UseFormReturn<UserDetails>;
  isNew: boolean;
}

export function UserDetailsForm({ form, isNew }: Props) {
  const { register, formState: { errors } } = form;
  return (
    <div>
      <div className="s-grid-2">
        <label className="s-field">
          <span className="s-field__label">Full name</span>
          <input className="s-input" {...register('fullName')} aria-invalid={!!errors.fullName} />
          {errors.fullName && <span className="s-field__error">{errors.fullName.message}</span>}
        </label>
        <label className="s-field">
          <span className="s-field__label">Email</span>
          <input className="s-input" type="email" disabled={!isNew} {...register('email')} aria-invalid={!!errors.email} />
          {!isNew && <span className="s-field__hint">Email is the identity key and cannot be changed here.</span>}
          {errors.email && <span className="s-field__error">{errors.email.message}</span>}
        </label>
        <label className="s-field">
          <span className="s-field__label">Username (optional)</span>
          <input className="s-input" autoComplete="off" {...register('username')} />
          <span className="s-field__hint">HRMS staff usually sign in with their employee code.</span>
          {errors.username && <span className="s-field__error">{errors.username.message}</span>}
        </label>
        <label className="s-field">
          <span className="s-field__label">Mobile (optional)</span>
          <input className="s-input" inputMode="tel" {...register('mobile')} />
          {errors.mobile && <span className="s-field__error">{errors.mobile.message}</span>}
        </label>
      </div>
      {isNew && <p className="s-muted s-m0">A temporary password is generated and shown once after you create the user.</p>}
    </div>
  );
}
