import React from "react";

export const AmbientBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="bg-grid-pattern pointer-events-none fixed inset-0 -z-10 bg-[var(--bg)]"
    />
  );
};
