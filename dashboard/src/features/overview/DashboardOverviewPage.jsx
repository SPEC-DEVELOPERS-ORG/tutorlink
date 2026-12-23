import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  GraduationCap,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import PageHeader from '../../components/ui/PageHeader';
import Spinner from '../../components/ui/Spinner';
import StatCard from '../../components/ui/StatCard';
import { getAdministratorStatistics } from '../../services/api/adminApi';

function numberOrDash(value) {
  if (value === null || value === undefined) return '—';
  return Number.isFinite(Number(value)) ? Number(value).toLocaleString() : '—';
}

function pick(stats, ...keys) {
  for (const key of keys) {
    if (stats?.[key] !== undefined && stats[key] !== null) return stats[key];
  }
  return null;
}

export default function DashboardOverviewPage() {
  const [statistics, setStatistics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStatistics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getAdministratorStatistics();
      setStatistics(data);
    } catch (requestError) {
      setError(requestError.message || 'Unable to load dashboard statistics.');
      setStatistics(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatistics();
  }, [loadStatistics]);

  if (loading) return <Spinner label="Loading dashboard statistics..." />;

  if (error) {
    return (
      <div className="stack-md">
        <PageHeader
          title="Overview"
          subtitle="Platform health and administrator activity"
        />
        <ErrorState
          title="Statistics unavailable"
          message={error}
          onRetry={loadStatistics}
        />
      </div>
    );
  }

  if (!statistics) {
    return (
      <div className="stack-md">
        <PageHeader title="Overview" subtitle="Platform health and administrator activity" />
        <EmptyState
          title="No statistics available"
          message="The statistics endpoint returned no dashboard data."
        />
      </div>
    );
  }

  const cards = [
    {
      label: 'Total users',
      value: numberOrDash(pick(statistics, 'totalUsers', 'users', 'userCount')),
      detail: 'All registered accounts',
      icon: Users,
    },
    {
      label: 'Total parents',
      value: numberOrDash(pick(statistics, 'totalParents', 'parents', 'parentCount')),
      detail: 'Parent and guardian accounts',
      icon: UserRound,
    },
    {
      label: 'Total tutors',
      value: numberOrDash(pick(statistics, 'totalTutors', 'tutors', 'tutorCount')),
      detail: 'Tutor accounts',
      icon: GraduationCap,
    },
    {
      label: 'Pending tutor approvals',
      value: numberOrDash(pick(statistics, 'pendingTutorApprovals', 'pendingApprovals')),
      detail: 'Profiles awaiting review',
      icon: AlertTriangle,
      tone: 'warning',
    },
    {
      label: 'Approved tutors',
      value: numberOrDash(pick(statistics, 'approvedTutors', 'approvedTutorCount')),
      detail: 'Profiles eligible for discovery',
      icon: CheckCircle2,
      tone: 'success',
    },
    {
      label: 'Suspended accounts',
      value: numberOrDash(pick(statistics, 'suspendedAccounts', 'suspendedUsers')),
      detail: 'Accounts with restricted access',
      icon: ShieldCheck,
      tone: 'warning',
    },
    {
      label: 'Pending reports',
      value: numberOrDash(pick(statistics, 'pendingReports', 'openReports')),
      detail: 'Reports awaiting handling',
      icon: AlertTriangle,
      tone: 'warning',
    },
    {
      label: 'Tutoring requests',
      value: numberOrDash(pick(statistics, 'totalRequests', 'tutoringRequests', 'requestCount')),
      detail: 'Requests recorded by the platform',
      icon: Users,
    },
  ];

  return (
    <div className="stack-md">
      <PageHeader
        title="Overview"
        subtitle="Platform health and administrator activity"
      />
      <section className="stats-grid" aria-label="Platform statistics">
        {cards.map((card) => (
          <StatCard
            key={card.label}
            label={card.label}
            value={card.value}
            detail={card.detail}
            tone={card.tone}
            icon={card.icon}
          />
        ))}
      </section>
    </div>
  );
}
