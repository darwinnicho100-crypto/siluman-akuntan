import React from 'react';

export type GameButtonVariant =
  | 'utama'
  | 'aksi-malam'
  | 'stempel'
  | 'garis'
  | 'tab'
  | 'ikon';

export type GameButtonSize = 'besar' | 'sedang' | 'mark';

export interface GameButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  variant: GameButtonVariant;
  size?: GameButtonSize;
  theme?: 'light' | 'dark';
  fullWidth?: boolean;
  loading?: boolean;
  active?: boolean;
  /** Testing/preview helpers for rendering pressed/focused states statically */
  forcePressed?: boolean;
  forceFocused?: boolean;
  children?: React.ReactNode;
}

export const GameButton: React.FC<GameButtonProps> = ({
  variant,
  size,
  theme = 'light',
  fullWidth = false,
  loading = false,
  active = false,
  forcePressed = false,
  forceFocused = false,
  disabled = false,
  className = '',
  type = 'button',
  onClick,
  children,
  ...rest
}) => {
  const resolvedSize: GameButtonSize =
    size ??
    (variant === 'utama' || variant === 'aksi-malam' || variant === 'stempel'
      ? 'besar'
      : 'sedang');

  const sizeClass =
    resolvedSize === 'mark'
      ? 'game-btn-mark'
      : variant === 'ikon'
      ? 'game-btn-ikon'
      : resolvedSize === 'besar'
      ? 'game-btn-besar'
      : 'game-btn-sedang';

  const variantClass =
    variant === 'ikon' ? 'game-btn-ikon-v' : `game-btn-${variant}`;

  const isDisabled = disabled || loading;

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (isDisabled) {
      e.preventDefault();
      return;
    }
    onClick?.(e);
  };

  return (
    <button
      type={type}
      disabled={isDisabled}
      data-variant={variant}
      data-theme={theme}
      data-active={active ? 'true' : undefined}
      data-pressed={forcePressed ? 'true' : undefined}
      data-focused={forceFocused ? 'true' : undefined}
      aria-busy={loading || undefined}
      onClick={handleClick}
      className={`game-btn ${variantClass} ${sizeClass} ${fullWidth ? 'w-full' : ''} ${className}`.trim()}
      {...rest}
    >
      {loading ? (
        <span className="relative inline-flex items-center justify-center">
          <span className="invisible inline-flex items-center gap-2" aria-hidden="true">
            {children}
          </span>
          <span className="absolute inset-0 inline-flex items-center justify-center">
            Mengirim...
          </span>
        </span>
      ) : (
        children
      )}
    </button>
  );
};
