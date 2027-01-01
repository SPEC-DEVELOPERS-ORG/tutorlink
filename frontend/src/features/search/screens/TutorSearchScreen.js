import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import EmptyState from '../../../components/EmptyState';
import ErrorState from '../../../components/ErrorState';
import LoadingState from '../../../components/LoadingState';
import ScreenContainer from '../../../components/ScreenContainer';
import { tokens } from '../../../theme/tokens';
import TutorCard from '../components/TutorCard';
import SearchFiltersModal from '../components/SearchFiltersModal';
import { searchTutors } from '../services/searchApi';

export default function TutorSearchScreen({ navigation }) {
  const [filters, setFilters] = useState({ page: 1, limit: 10 });
  const [query, setQuery] = useState('');
  const [tutors, setTutors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [filterVisible, setFilterVisible] = useState(false);
  const [pagination, setPagination] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const requestSequence = useRef(0);

  const loadTutors = useCallback(async (nextFilters = filters) => {
    const sequence = ++requestSequence.current;
    setLoadingMore(false);
    setError(null);
    try {
      const result = await searchTutors(nextFilters);
      if (sequence !== requestSequence.current) return;
      setTutors(result.tutors);
      setPagination(result.pagination);
    } catch (requestError) {
      if (sequence !== requestSequence.current) return;
      setError(requestError);
      setTutors([]);
    } finally {
      if (sequence === requestSequence.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [filters]);

  useEffect(() => {
    loadTutors(filters);
  }, [filters, loadTutors]);

  const visibleTutors = tutors;

  const applyFilters = (nextFilters) => {
    setFilters(nextFilters);
    setFilterVisible(false);
  };

  const applyQuery = () => {
    setFilters((current) => ({
      ...current,
      query: query.trim() || undefined,
      page: 1,
    }));
  };

  const loadMore = async () => {
    if (loadingMore || !pagination) return;
    const currentPage = Number(pagination.page ?? filters.page ?? 1);
    const totalPages = Number(pagination.totalPages ?? 0);
    if (totalPages && currentPage >= totalPages) return;

    setLoadingMore(true);
    const sequence = requestSequence.current;
    try {
      const nextFilters = { ...filters, page: currentPage + 1 };
      const result = await searchTutors(nextFilters);
      if (sequence !== requestSequence.current) return;
      setTutors((current) => [...current, ...result.tutors]);
      setPagination(result.pagination);
    } catch (requestError) {
      if (sequence !== requestSequence.current) return;
      setError(requestError);
    } finally {
      if (sequence === requestSequence.current) setLoadingMore(false);
    }
  };

  const activeFilterCount = Object.entries(filters).filter(
    ([key, value]) => !['page', 'limit'].includes(key) && value !== undefined && value !== '',
  ).length;

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.title}>Find a tutor</Text>
        <Text style={styles.subtitle}>Approved tutors in and around Jimma</Text>
        <View style={styles.searchRow}>
          <TextInput
            accessibilityLabel="Search tutors"
            onChangeText={setQuery}
            placeholder="Search name, subject, grade, or area"
            returnKeyType="search"
            onSubmitEditing={applyQuery}
            style={styles.searchInput}
            value={query}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => setFilterVisible(true)}
            style={styles.filterButton}
          >
            <Text style={styles.filterText}>Filters{activeFilterCount ? ` (${activeFilterCount})` : ''}</Text>
          </Pressable>
        </View>
      </View>

      {loading ? <LoadingState /> : null}
      {!loading && error ? (
        <ErrorState
          message={error.message || 'Unable to load tutors.'}
          retryLabel="Try again"
          onRetry={() => loadTutors(filters)}
        />
      ) : null}
      {!loading && !error ? (
        <FlatList
          data={visibleTutors}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <EmptyState
              title="No tutors found"
              message="Try a different name or clear one or more filters."
            />
          }
          onRefresh={() => {
            setRefreshing(true);
            loadTutors(filters);
          }}
          refreshing={refreshing}
          ListFooterComponent={
            pagination &&
            Number(pagination.page ?? 1) < Number(pagination.totalPages ?? 0) ? (
              <Pressable
                accessibilityRole="button"
                onPress={loadMore}
                disabled={loadingMore}
                style={styles.loadMoreButton}
              >
                <Text style={styles.loadMoreText}>
                  {loadingMore ? 'Loading...' : 'Load more tutors'}
                </Text>
              </Pressable>
            ) : null
          }
          renderItem={({ item }) => (
            <TutorCard
              tutor={item}
              onPress={(tutor) =>
                navigation?.navigate('TutorDetail', { tutorId: tutor.id, tutor })
              }
            />
          )}
        />
      ) : null}

      <SearchFiltersModal
        visible={filterVisible}
        filters={filters}
        onApply={applyFilters}
        onClose={() => setFilterVisible(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: tokens.colors.surface,
    borderBottomColor: tokens.colors.border,
    borderBottomWidth: 1,
    padding: tokens.spacing.lg,
  },
  title: { color: tokens.colors.textPrimary, fontSize: 24, fontWeight: '800' },
  subtitle: { color: tokens.colors.textSecondary, marginTop: 4 },
  searchRow: { flexDirection: 'row', gap: tokens.spacing.sm, marginTop: tokens.spacing.md },
  searchInput: {
    backgroundColor: tokens.colors.surfaceMuted,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radii.md,
    borderWidth: 1,
    flex: 1,
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: 10,
  },
  filterButton: {
    alignItems: 'center',
    backgroundColor: tokens.colors.primary,
    borderRadius: tokens.radii.md,
    justifyContent: 'center',
    paddingHorizontal: tokens.spacing.md,
  },
  filterText: { color: tokens.colors.white, fontWeight: '800' },
  list: { paddingTop: tokens.spacing.md, paddingBottom: tokens.spacing.xxl },
  loadMoreButton: {
    alignItems: 'center',
    borderColor: tokens.colors.primary,
    borderRadius: tokens.radii.md,
    borderWidth: 1,
    marginHorizontal: tokens.spacing.md,
    paddingVertical: tokens.spacing.md,
  },
  loadMoreText: {
    color: tokens.colors.primary,
    fontWeight: '700',
  },
});
