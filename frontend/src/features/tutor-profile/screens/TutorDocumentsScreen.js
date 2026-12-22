import { useCallback, useEffect, useState, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { AppButton } from '../../../components/AppButton';
import { AppInput } from '../../../components/AppInput';
import { LoadingState } from '../../../components/LoadingState';
import { tutorProfileApi } from '../services/tutorProfileApi';

export function TutorDocumentsScreen({ navigation }) {
  const [items, setItems] = useState([]); const [type, setType] = useState(''); const [busy, setBusy] = useState(false); const [loading, setLoading] = useState(true); const [message, setMessage] = useState('');
  const requestGeneration = useRef(0);
  const refresh = useCallback((generation = requestGeneration.current) => {
    const activeGeneration = generation;
    return tutorProfileApi.documents()
      .then((v) => {
        if (requestGeneration.current === activeGeneration) {
          setItems(Array.isArray(v) ? v : v?.documents || []);
        }
      })
      .catch((e) => {
        if (requestGeneration.current === activeGeneration) setMessage(e.message);
      })
      .finally(() => {
        if (requestGeneration.current === activeGeneration) setLoading(false);
      });
  }, []);
  useEffect(() => () => { requestGeneration.current += 1; }, []);
  useFocusEffect(useCallback(() => {
    const generation = ++requestGeneration.current;
    setLoading(true);
    refresh(generation);
  }, [refresh]));
  const upload = async () => {
    if (!type) {
      setMessage('Choose a document type.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const result = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        type: ['application/pdf', 'image/jpeg', 'image/png'],
      });
      if (result.canceled) return;
      if (!result.assets?.[0]) throw new Error('No document was selected.');
      await tutorProfileApi.uploadDocument(result.assets[0], type);
      await refresh();
      setMessage('Document submitted.');
    } catch (e) {
      setMessage(e?.message || 'Unable to select or submit the document.');
    } finally {
      setBusy(false);
    }
  };
  if (loading) return <ScreenContainer><LoadingState message="Loading documents…" /></ScreenContainer>;
  return <ScreenContainer><Text style={{ fontSize: 22, fontWeight: '700' }}>Supporting documents</Text><Text>Files are submitted privately for credential review.</Text>{message ? <Text accessibilityRole="alert">{message}</Text> : null}<AppInput label="Document type" value={type} onChangeText={setType} hint="Enter the type requested for your tutor category." /><AppButton title="Choose and submit file" onPress={upload} loading={busy} /><AppButton title="View profile review status" variant="secondary" onPress={() => navigation.navigate('TutorStatus')} />{items.length ? items.map((item, i) => <View key={item.id || item._id || i} style={{ padding: 12 }}><Text>{item.documentType || item.type || 'Supporting document'}</Text><Text>Status: {item.status || 'Pending'}</Text></View>) : <Text>No submitted documents yet.</Text>}</ScreenContainer>;
}
