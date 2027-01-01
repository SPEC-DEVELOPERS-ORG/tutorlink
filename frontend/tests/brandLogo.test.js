import { render } from '@testing-library/react-native';
import { BrandLogo } from '../src/components/BrandLogo';
import { LoginScreen } from '../src/features/auth/screens/LoginScreen';

jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    login: jest.fn(),
    sessionNotice: '',
    canRetryLogout: false,
    canRetryLocalCleanup: false,
    retryServerLogout: jest.fn(),
    retryLocalCleanup: jest.fn(),
  }),
}));

describe('BrandLogo', () => {
  test('renders full wordmark variant with accessible image label', () => {
    const { getByLabelText } = render(<BrandLogo variant="full" />);
    expect(getByLabelText('TutorLink')).toBeTruthy();
  });

  test('renders icon variant with accessible image label', () => {
    const { getByLabelText } = render(<BrandLogo variant="icon" />);
    expect(getByLabelText('TutorLink logo')).toBeTruthy();
  });

  test('renders header variant with logo and title', () => {
    const { getByLabelText, getByText } = render(
      <BrandLogo variant="header" title="TutorLink Sign In" />,
    );
    expect(getByLabelText('TutorLink')).toBeTruthy();
    expect(getByText('TutorLink Sign In')).toBeTruthy();
  });
});

describe('LoginScreen branding', () => {
  test('displays the TutorLink brand logo on the login screen', () => {
    const { getByLabelText, getByText } = render(
      <LoginScreen navigation={{ navigate: jest.fn() }} />,
    );
    expect(getByLabelText('TutorLink')).toBeTruthy();
    expect(getByText('Welcome to TutorLink')).toBeTruthy();
  });
});
