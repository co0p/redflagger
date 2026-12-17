import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import SettingsScreen from '../settings';

const mockLoad = jest.fn();
const mockSave = jest.fn();

jest.mock('@/adapters/settingsStorage', () => ({
  createSettingsStorageAdapter: () => ({
    load: (...args: unknown[]) => mockLoad(...args),
    save: (...args: unknown[]) => mockSave(...args),
  }),
}));

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    Link: ({ children }: { children?: unknown }) =>
      React.createElement(Text, null, children),
  };
});

describe('SettingsScreen', () => {
  beforeEach(() => {
    mockLoad.mockReset();
    mockSave.mockReset();
    mockLoad.mockResolvedValue(null);
    mockSave.mockResolvedValue(undefined);
  });

  test('loads saved settings into the form', async () => {
    mockLoad.mockResolvedValue({
      remoteApiUrl: 'http://example.test:9000',
      remoteEnabled: true,
      onDeviceEnabled: true,
    });

    await render(<SettingsScreen />);

    await waitFor(() =>
      expect(screen.getByTestId('settings-api-url-input').props.value).toBe(
        'http://example.test:9000',
      ),
    );
    expect(screen.getByTestId('settings-remote-toggle').props.value).toBe(true);
    expect(screen.getByTestId('settings-on-device-toggle').props.value).toBe(true);
  });

  test('saves normalized settings and shows confirmation', async () => {
    await render(<SettingsScreen />);
    await waitFor(() =>
      expect(screen.getByTestId('settings-api-url-input').props.value).toBe(
        'http://localhost:8088',
      ),
    );

    await fireEvent.changeText(
      screen.getByTestId('settings-api-url-input'),
      '  http://example.test:9000/  ',
    );
    await fireEvent(screen.getByTestId('settings-remote-toggle'), 'valueChange', true);
    await fireEvent.press(screen.getByTestId('settings-save-button'));

    await waitFor(() =>
      expect(mockSave).toHaveBeenCalledWith({
        remoteApiUrl: 'http://example.test:9000',
        remoteEnabled: true,
        onDeviceEnabled: true,
      }),
    );
    expect(await screen.findByTestId('settings-saved-message')).toHaveTextContent(
      'Settings saved.',
    );
    await waitFor(() =>
      expect(screen.getByTestId('settings-api-url-input').props.value).toBe(
        'http://example.test:9000',
      ),
    );
    expect(screen.getByTestId('settings-remote-toggle').props.value).toBe(true);
  });

  test('saves the on-device toggle off', async () => {
    await render(<SettingsScreen />);
    await waitFor(() =>
      expect(screen.getByTestId('settings-api-url-input').props.value).toBe(
        'http://localhost:8088',
      ),
    );

    await fireEvent(screen.getByTestId('settings-on-device-toggle'), 'valueChange', false);
    await fireEvent.press(screen.getByTestId('settings-save-button'));

    await waitFor(() =>
      expect(mockSave).toHaveBeenCalledWith({
        remoteApiUrl: 'http://localhost:8088',
        remoteEnabled: true,
        onDeviceEnabled: false,
      }),
    );
    await waitFor(() =>
      expect(screen.getByTestId('settings-on-device-toggle').props.value).toBe(false),
    );
  });

  test('shows a validation error and does not save an invalid URL', async () => {
    await render(<SettingsScreen />);
    await waitFor(() =>
      expect(screen.getByTestId('settings-api-url-input').props.value).toBe(
        'http://localhost:8088',
      ),
    );

    await fireEvent.changeText(screen.getByTestId('settings-api-url-input'), 'not a url');
    await fireEvent.press(screen.getByTestId('settings-save-button'));

    expect(await screen.findByTestId('settings-error')).toHaveTextContent(/valid API URL/i);
    expect(mockSave).not.toHaveBeenCalled();
    expect(screen.queryByTestId('settings-saved-message')).toBeNull();
  });
});
