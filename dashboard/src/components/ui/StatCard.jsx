import React from 'react';

export default function StatCard({ label, value, detail, tone = 'primary', icon: Icon }) {
  return (
    <article className={`stat-card stat-card-${tone}`}>
      <div className="stat-card-main">
        <div>
          <span className="stat-card-label">{label}</span>
          <strong className="stat-card-value">{value}</strong>
          {detail ? <span className="stat-card-detail">{detail}</span> : null}
        </div>
        {Icon ? (
          <span className="stat-card-icon" aria-hidden="true">
            <Icon size={20} />
          </span>
        ) : null}
      </div>
    </article>
  );
}