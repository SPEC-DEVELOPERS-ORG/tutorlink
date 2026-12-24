/**
 * Structured topic and FAQ definitions for AY3 Help & Information screens.
 * All displayed text comes from src/i18n/en.js (localization-ready).
 */
export const HELP_TOPICS = [
  {
    id: 'how-it-works',
    icon: 'compass-outline',
    titleKey: 'help.topics.howItWorks.title',
    summaryKey: 'help.topics.howItWorks.summary',
    bodyKeys: [
      'help.topics.howItWorks.step1',
      'help.topics.howItWorks.step2',
      'help.topics.howItWorks.step3',
      'help.topics.howItWorks.step4',
    ],
  },
  {
    id: 'credential-verification',
    icon: 'document-text-outline',
    titleKey: 'help.topics.credentials.title',
    summaryKey: 'help.topics.credentials.summary',
    showCredentialBadges: true,
    bodyKeys: [
      'help.topics.credentials.p1',
      'help.topics.credentials.p2',
      'help.topics.credentials.p3',
    ],
  },
  {
    id: 'privacy-and-contact',
    icon: 'lock-closed-outline',
    titleKey: 'help.topics.privacy.title',
    summaryKey: 'help.topics.privacy.summary',
    bodyKeys: [
      'help.topics.privacy.p1',
      'help.topics.privacy.p2',
      'help.topics.privacy.p3',
    ],
  },
  {
    id: 'safeguarding',
    icon: 'shield-outline',
    titleKey: 'help.topics.safeguarding.title',
    summaryKey: 'help.topics.safeguarding.summary',
    bodyKeys: [
      'help.topics.safeguarding.p1',
      'help.topics.safeguarding.p2',
      'help.topics.safeguarding.p3',
    ],
  },
  {
    id: 'limitations',
    icon: 'information-circle-outline',
    titleKey: 'help.topics.limitations.title',
    summaryKey: 'help.topics.limitations.summary',
    bodyKeys: [
      'help.topics.limitations.p1',
      'help.topics.limitations.p2',
      'help.topics.limitations.p3',
    ],
  },
];

export const HELP_FAQS = [
  {
    id: 'faq-address',
    questionKey: 'help.faqs.address.q',
    answerKey: 'help.faqs.address.a',
  },
  {
    id: 'faq-payments',
    questionKey: 'help.faqs.payments.q',
    answerKey: 'help.faqs.payments.a',
  },
  {
    id: 'faq-credentials',
    questionKey: 'help.faqs.credentials.q',
    answerKey: 'help.faqs.credentials.a',
  },
  {
    id: 'faq-reviews',
    questionKey: 'help.faqs.reviews.q',
    answerKey: 'help.faqs.reviews.a',
  },
  {
    id: 'faq-completion',
    questionKey: 'help.faqs.completion.q',
    answerKey: 'help.faqs.completion.a',
  },
  {
    id: 'faq-password',
    questionKey: 'help.faqs.password.q',
    answerKey: 'help.faqs.password.a',
  },
];

export function findHelpTopic(topicId) {
  return HELP_TOPICS.find((topic) => topic.id === topicId) || null;
}
