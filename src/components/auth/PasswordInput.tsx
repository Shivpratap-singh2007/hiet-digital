import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { cn } from '../../lib/cn';

export interface PasswordInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  labelClassName?: string;
  error?: string;
  helperText?: string;
  showRules?: boolean;
  containerClassName?: string;
}

export function PasswordRules({ className }: { className?: string }) {
  return (
    <div className={cn('text-[11px] text-slate-500 space-y-0.5 mt-1.5', className)}>
      <p className="font-semibold text-slate-600">Password must contain:</p>
      <ul className="list-disc list-inside space-y-0.5 pl-1 text-[10px] text-slate-500">
        <li>At least 8 characters</li>
        <li>One uppercase letter</li>
        <li>One lowercase letter</li>
        <li>One number</li>
        <li>One special character</li>
      </ul>
    </div>
  );
}

export const PasswordInput: React.FC<PasswordInputProps> = ({
  label,
  labelClassName,
  error,
  helperText,
  showRules = false,
  containerClassName = '',
  className = '',
  id,
  disabled,
  autoComplete,
  ...props
}) => {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className={cn('space-y-1.5', containerClassName)}>
      {label && (
        <Label
          htmlFor={id}
          className={labelClassName}
        >
          {label}
        </Label>
      )}

      <div className="relative">
        <Input
          id={id}
          type={showPassword ? 'text' : 'password'}
          autoComplete={autoComplete ?? 'current-password'}
          disabled={disabled}
          className={cn('pr-11', className)}
          {...props}
        />

        <button
          type="button"
          onClick={() => setShowPassword(prev => !prev)}
          disabled={disabled}
          tabIndex={0}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-[#0f2942] hover:bg-slate-100 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0f2942]/30 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          title={showPassword ? 'Hide password' : 'Show password'}
        >
          {showPassword ? (
            <EyeOff className="w-4 h-4" />
          ) : (
            <Eye className="w-4 h-4" />
          )}
        </button>
      </div>

      {error && (
        <p className="text-xs text-rose-600 mt-1 font-medium">{error}</p>
      )}

      {helperText && !error && (
        <p className="text-[11px] text-slate-500 mt-1">{helperText}</p>
      )}

      {showRules && <PasswordRules />}
    </div>
  );
};
