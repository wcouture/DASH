import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, beforeEach, vi } from 'vitest';
import { App } from './app.ts';
import AsyncStorage from '@react-native-async-storage/async-storage';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(() => Promise.resolve(null)),
    setItem: vi.fn(() => Promise.resolve()),
  },
}));

test('renders unregistered view when user is not registered', async () => {
  await render(App);

  expect(screen.getByText('You are not registered.')).toBeTruthy();
});

test('calls checkUserStatus callback when user registers', async () => {
  await render(App);

  const usernameInput = screen.getByDisplayValue('');
  await userEvent.setup().type(usernameInput, 'testuser');
  
  const registerButton = screen.getByRole('button', { name: 'Register' });
  await userEvent.setup().press(registerButton);

  expect(AsyncStorage.setItem).toHaveBeenCalledWith('userIsRegistered', 'true');
});
