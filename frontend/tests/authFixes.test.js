import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ChipSelector } from '../src/components/ChipSelector';
import { validateChangePassword, validateRegisterAcknowledgments } from '../src/utils/validators';

describe('H2 authentication fixes', () => {
  test('single-select chips remain selected after reselecting', () => {
    const onChange = jest.fn();
    render(
      <ChipSelector
        label="I am registering as"
        options={['Parent / Guardian', 'Tutor']}
        selected={['Tutor']}
        multi={false}
        onChange={onChange}
      />,
    );

    fireEvent.press(screen.getByText('Tutor'));
    expect(onChange).toHaveBeenCalledWith(['Tutor']);
  });

  test('forced-password validation requires all password fields', () => {
    expect(validateChangePassword({
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    })).toEqual({
      currentPassword: 'Current password is required.',
      newPassword: 'New password must be at least 6 characters.',
      confirmPassword: 'Confirm your new password.',
    });
  });

  test('registration acknowledgments require role-specific declarations', () => {
    expect(validateRegisterAcknowledgments('tutor', {
      termsAccepted: true,
      privacyAccepted: true,
    })).toMatchObject({
      conductAccepted: expect.any(String),
      ageConfirmed: expect.any(String),
    });
  });
});
