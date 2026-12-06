import React from "react";
import { clsx } from "clsx";

interface MagneticButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost";
  strength?: number;
}

export const MagneticButton: React.FC<MagneticButtonProps> = ({
  children,
  className,
  variant = "primary",
  strength: _strength,
  disabled,
  ...props
}) => {
  void _strength;

  return (
    <button
      disabled={disabled}
      className={clsx(
        "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-[2px] font-mono text-xs font-semibold uppercase tracking-wider transition-colors duration-150 focus-visible:outline focus-visible:outline-1 focus-visible:outline-[var(--accent)] focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-45",
        variant === "primary" &&
          "border border-[var(--accent)] bg-transparent text-[var(--accent)] enabled:hover:bg-[var(--accent)] enabled:hover:text-[var(--bg)]",
        variant === "secondary" &&
          "border border-[var(--rule)] bg-[var(--surface)] text-[var(--text)] enabled:hover:border-[var(--accent)] enabled:hover:text-[var(--accent)]",
        variant === "ghost" &&
          "border border-transparent bg-transparent text-[var(--muted-text)] enabled:hover:border-[var(--rule)] enabled:hover:text-[var(--text)]",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
};
