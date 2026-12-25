import { fireEvent, render } from '@testing-library/react-native';
import { HelpScreen } from '../src/features/help/screens/HelpScreen';
import { HelpDetailScreen } from '../src/features/help/screens/HelpDetailScreen';
import { HELP_FAQS, HELP_TOPICS, findHelpTopic } from '../src/features/help/data/helpContent';
import { t } from '../src/i18n';

describe('AY3 Help & Information content compliance', () => {
  test('uses exact credential wording and avoids prohibited marketing words', () => {
    const allTexts = [];
    for (const topic of HELP_TOPICS) {
      allTexts.push(t(topic.titleKey), t(topic.summaryKey));
      for (const key of topic.bodyKeys) allTexts.push(t(key));
    }
    for (const faq of HELP_FAQS) {
      allTexts.push(t(faq.questionKey), t(faq.answerKey));
    }
    const combined = allTexts.join(' ');

    expect(combined).toContain('Credentials reviewed');
    expect(combined).toContain('Not yet verified');
    expect(combined).toMatch(/not a .*background check/i);
    expect(combined).not.toMatch(/\b(safe|trusted|vetted|certified)\b/i);
  });

  test('findHelpTopic returns matching topic or null', () => {
    expect(findHelpTopic('credential-verification')?.id).toBe('credential-verification');
    expect(findHelpTopic('nonexistent-topic')).toBeNull();
  });
});

describe('AY3 HelpScreen', () => {
  test('renders guides, navigates to HelpDetail, and toggles FAQ items', () => {
    const navigation = { navigate: jest.fn() };
    const { getByText, queryByText } = render(<HelpScreen navigation={navigation} />);

    expect(getByText('Help & Information')).toBeTruthy();
    expect(getByText('How TutorLink Works')).toBeTruthy();

    fireEvent.press(getByText('Profile Approval & Credentials'));
    expect(navigation.navigate).toHaveBeenCalledWith('HelpDetail', {
      topicId: 'credential-verification',
    });

    const faqQuestion = 'Does TutorLink process tutoring payments?';
    expect(queryByText(/Parents and tutors agree on fees/i)).toBeNull();

    fireEvent.press(getByText(faqQuestion));
    expect(getByText(/Parents and tutors agree on fees/i)).toBeTruthy();

    fireEvent.press(getByText(faqQuestion));
    expect(queryByText(/Parents and tutors agree on fees/i)).toBeNull();
  });
});

describe('AY3 HelpDetailScreen', () => {
  test('renders credential-verification badges and disclaimer', () => {
    const navigation = { goBack: jest.fn() };
    const { getByText } = render(
      <HelpDetailScreen
        navigation={navigation}
        route={{ params: { topicId: 'credential-verification' } }}
      />,
    );

    expect(getByText('Profile Approval & Credentials')).toBeTruthy();
    expect(getByText('Credentials reviewed')).toBeTruthy();
    expect(getByText('Not yet verified')).toBeTruthy();
    expect(getByText(/not a background check/i)).toBeTruthy();

    fireEvent.press(getByText('Back'));
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });

  test('renders EmptyState fallback when topicId is unknown', () => {
    const navigation = { goBack: jest.fn() };
    const { getByText } = render(
      <HelpDetailScreen
        navigation={navigation}
        route={{ params: { topicId: 'unknown-id' } }}
      />,
    );

    expect(getByText('Topic not found')).toBeTruthy();
    fireEvent.press(getByText('Back'));
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });
});
