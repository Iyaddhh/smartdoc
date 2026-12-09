"use client";

import { ReactNode } from "react";
import Link from "next/link";
import { FolderOpen } from "lucide-react";

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  actionText?: string;
  actionHref?: string;
  onActionClick?: () => void;
}

export default function EmptyState({
  icon = <FolderOpen size={36} strokeWidth={1.5} style={{ color: "var(--color-graphite)" }} />,
  title,
  description,
  actionText,
  actionHref,
  onActionClick,
}: EmptyStateProps) {
  return (
    <div
      className="card animate-fade-in"
      style={{
        textAlign: "center",
        padding: "var(--card-padding)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        className="stat-icon"
        style={{
          width: "40px",
          height: "40px",
          borderRadius: "var(--radius-icons)",
          marginBottom: "var(--spacing-16)",
          background: "var(--color-canvas-white)",
        }}
      >
        {icon}
      </div>

      <h3 style={{ fontSize: "var(--text-body-lg)", fontWeight: 500, color: "var(--color-midnight-ink)", marginBottom: "var(--spacing-4)" }}>
        {title}
      </h3>

      <p
        style={{
          color: "var(--color-graphite)",
          fontSize: "var(--text-body-sm)",
          maxWidth: "420px",
          lineHeight: 1.6,
          marginBottom: actionText ? "var(--spacing-20)" : "0",
        }}
      >
        {description}
      </p>

      {actionText && (
        actionHref ? (
          <Link href={actionHref} className="btn btn-primary btn-sm">{actionText}</Link>
        ) : (
          <button className="btn btn-primary btn-sm" onClick={onActionClick}>
            {actionText}
          </button>
        )
      )}
    </div>
  );
}
