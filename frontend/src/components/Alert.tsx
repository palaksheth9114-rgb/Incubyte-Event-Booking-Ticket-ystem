interface AlertProps {
  variant: 'error' | 'success' | 'info';
  message: string;
}

const VARIANT_CLASSES: Record<AlertProps['variant'], string> = {
  error: 'border-red-200 bg-red-50 text-red-800',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  info: 'border-indigo-200 bg-indigo-50 text-indigo-800',
};

export const Alert = ({ variant, message }: AlertProps) => (
  <div
    role={variant === 'error' ? 'alert' : 'status'}
    className={`rounded-lg border px-4 py-3 text-sm font-medium ${VARIANT_CLASSES[variant]}`}
  >
    {message}
  </div>
);
