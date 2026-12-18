import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import SettingsScreen from '../settings';

const mockLoad = jest.fn();
const mockSave = jest.fn();
const mockCheck = jest.fn();

jest.mock('@/adapters/settingsStorage', () => ({
  createSettingsStorageAdapter: () => ({
    load: (...args: unknown[]) => mockLoad(...args),
    save: (...args: unknown[]) => mockSave(...args),
  }),
}));

jest.mock('@/adapters/remoteHealth', () => ({
  createRemoteHealthAdapter: () => ({
    check: (...args: unknown[]) => mockCheck(...args),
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
    mockCheck.mockReset();
    mockLoad.mockResolvedValue(null);
    mockSave.mockResolvedValue(undefined);
    mockCheck.mockResolvedValue({
      ok: true,
      mode: 'llm',
      model: 'qwen2.5-3b-instruct',
      status: 200,
    });
  });

  test('loads saved settings into the form', async () => {
    mockLoad.mockResolvedValue({
      remoteApiUrl: 'http://example.test:9000',
      remoteEnabled: true,
      onDeviceEnabled: true,
      remoteToken: 'tok',
    });

    await render(<SettingsScreen />);

    await waitFor(() =>
      expect(screen.getByTestId('settings-api-url-input').props.value).toBe(
        'http://example.test:9000',
      ),
    );
    expect(screen.getByTestId('settings-remote-toggle').props.value).toBe(true);
    expect(screen.getByTestId('settings-on-device-toggle').props.value).toBe(true);
    expect(screen.getByTestId('settings-token-input').props.value).toBe('tok');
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
    await fireEvent.press(screen.getByTestId('settings-save-button'));

    await waitFor(() =>
      expect(mockSave).toHaveBeenCalledWith({
        remoteApiUrl: 'http://example.test:9000',
        remoteEnabled: true,
        onDeviceEnabled: true,
        remoteToken: '',
      }),
    );
    expect(await screen.findByTestId('settings-saved-message')).toHaveTextContent(
      'Settings saved.',
    );
  });

  test('saves the remote token', async () => {
    await render(<SettingsScreen />);
    await waitFor(() =>
      expect(screen.getByTestId('settings-api-url-input').props.value).toBe(
        'http://localhost:8088',
      ),
    );

    await fireEvent.changeText(screen.getByTestId('settings-token-input'), '  sekrit  ');
    await fireEvent.press(screen.getByTestId('settings-save-button'));

    await waitFor(() =>
      expect(mockSave).toHaveBeenCalledWith({
        remoteApiUrl: 'http://localhost:8088',
        remoteEnabled: true,
        onDeviceEnabled: true,
        remoteToken: 'sekrit',
      }),
    );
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
        remoteToken: '',
      }),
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
  });

  test('checks the connection and shows the connected model', async () => {
    await render(<SettingsScreen />);
    await waitFor(() =>
      expect(screen.getByTestId('settings-api-url-input').props.value).toBe(
        'http://localhost:8088',
      ),
    );

    await fireEvent.press(screen.getByTestId('settings-check-connection'));

    expect(await screen.findByTestId('settings-connection-result')).toHaveTextContent(
      'Connected · qwen2.5-3b-instruct',
    );
  });

  test('reports a rejected token on HTTP 401', async () => {
    mockCheck.mockResolvedValue({ ok: false, mode: 'unknown', model: 'unknown', status: 401 });
    await render(<SettingsScreen />);
    await waitFor(() =>
      expect(screen.getByTestId('settings-api-url-input').props.value).toBe(
        'http://localhost:8088',
      ),
    );

    await fireEvent.press(screen.getByTestId('settings-check-connection'));

    expect(await screen.findByTestId('settings-connection-result')).toHaveTextContent(
      'Server rejected the token (HTTP 401).',
    );
  });

  test('reports an unreachable server', async () => {
    mockCheck.mockRejectedValue(new TypeError('Failed to fetch'));
    await render(<SettingsScreen />);
    await waitFor(() =>
      expect(screen.getByTestId('settings-api-url-input').props.value).toBe(
        'http://localhost:8088',
      ),
    );

    await fireEvent.press(screen.getByTestId('settings-check-connection'));

    expect(await screen.findByTestId('settings-connection-result')).toHaveTextContent(
      /Could not reach the server/,
    );
  });
});
