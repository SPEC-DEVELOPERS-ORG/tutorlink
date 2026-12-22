import React from 'react';
import { render, screen } from '@testing-library/react';
import StatCard from '../components/ui/StatCard';
import EmptyState from '../components/ui/EmptyState';

describe('H5 shared UI', () => {
  test('renders a statistics card with its value and detail', () => {
    render(
      <StatCard
        label="Total users"
        value="42"
        detail="All registered accounts"
      />,
    );

    expect(screen.getByText('Total users')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('All registered accounts')).toBeInTheDocument();
  });

  test('announces an empty state politely', () => {
    render(<EmptyState title="No statistics" message="No data available." />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByText('No statistics')).toBeInTheDocument();
  });
});