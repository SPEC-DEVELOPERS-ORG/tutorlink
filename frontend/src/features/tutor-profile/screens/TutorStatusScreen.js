import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { AppButton } from '../../../components/AppButton';
import { LoadingState } from '../../../components/LoadingState';
import { tutorProfileApi } from '../services/tutorProfileApi';

export function TutorStatusScreen({ navigation }) {
  const [data, setData] = useState(null); const [busy, setBusy] = useState(false); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const refresh = () => tutorProfileApi.status().then(setData).catch((e) => setError(e.message)).finally(() => setLoading(false));
  useEffect(() => { refresh(); }, []);
  const submit = async () => { setBusy(true); setError(''); try { await tutorProfileApi.submit(); await refresh(); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  if (loading) return <ScreenContainer><LoadingState message="Loading review status…" /></ScreenContainer>;
  return <ScreenContainer><Text style={{ fontSize: 22, fontWeight: '700' }}>Profile review</Text>{error ? <Text accessibilityRole="alert">{error}</Text> : null}<Text>Profile approval: {data?.approvalStatus || data?.profileStatus || 'Unavailable'}</Text><Text>Credential verification: {data?.credentialStatus || 'Unavailable'}</Text><Text>These statuses are separate. Submitting documents does not approve a profile.</Text><AppButton title="Edit profile" variant="secondary" onPress={() => navigation.navigate('TutorProfileForm')} /><AppButton title="Submit profile for review" loading={busy} onPress={submit} /></ScreenContainer>;
}
