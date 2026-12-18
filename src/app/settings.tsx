import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { createRemoteHealthAdapter } from '@/adapters/remoteHealth';
import { createSettingsStorageAdapter } from '@/adapters/settingsStorage';
import { testIDs } from '@/testIDs';
import { colors, spacing } from '@/theme';
import { checkRemoteConnection } from '@/usecases/checkRemoteConnection';
import { getSettings, saveSettings } from '@/usecases/settings';

const settingsStorage = createSettingsStorageAdapter();

export default function SettingsScreen() {
  const [apiUrl, setApiUrl] = useState('');
  const [remoteToken, setRemoteToken] = useState('');
  const [remoteEnabled, setRemoteEnabled] = useState(false);
  const [onDeviceEnabled, setOnDeviceEnabled] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isCheckingConnection, setIsCheckingConnection] = useState(false);
  const [connectionResult, setConnectionResult] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getSettings({ storage: settingsStorage }).then((settings) => {
      if (cancelled) return;
      setApiUrl(settings.remoteApiUrl);
      setRemoteToken(settings.remoteToken);
      setRemoteEnabled(settings.remoteEnabled);
      setOnDeviceEnabled(settings.onDeviceEnabled);
      setIsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleCheckConnection = async () => {
    setConnectionResult(null);
    setIsCheckingConnection(true);
    try {
      const result = await checkRemoteConnection({
        remoteHealth: createRemoteHealthAdapter(apiUrl, { token: remoteToken }),
      });
      if (result.ok) {
        setConnectionResult(`Connected · ${result.detail}`);
      } else if (result.kind === 'unauthorized') {
        setConnectionResult('Server rejected the token (HTTP 401).');
      } else if (result.kind === 'http') {
        setConnectionResult(`Server responded with HTTP ${result.status}.`);
      } else {
        setConnectionResult('Could not reach the server. Check the URL and try again.');
      }
    } finally {
      setIsCheckingConnection(false);
    }
  };

  const handleSave = async () => {
    setSavedMessage(null);
    setErrorMessage(null);
    setIsSaving(true);
    try {
      const saved = await saveSettings(
        { remoteApiUrl: apiUrl, remoteEnabled, onDeviceEnabled, remoteToken },
        { storage: settingsStorage },
      );
      setApiUrl(saved.remoteApiUrl);
      setRemoteToken(saved.remoteToken);
      setRemoteEnabled(saved.remoteEnabled);
      setOnDeviceEnabled(saved.onDeviceEnabled);
      setSavedMessage('Settings saved.');
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Could not save settings.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      testID={testIDs.settingsScreen}
    >
      <Text style={styles.title}>Settings</Text>
      <Text style={styles.subtitle}>
        Configure optional on-device (Tier 2) and remote (Tier 3) LLMs. Local rules (Tier 1)
        always run when you press Analyze.
      </Text>

      {isLoading ? (
        <View testID={testIDs.settingsLoading} style={styles.loadingRow}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.loadingText}>Loading settings…</Text>
        </View>
      ) : null}

      <Text style={styles.label}>Remote API URL</Text>
      <TextInput
        testID={testIDs.settingsApiUrlInput}
        style={styles.input}
        value={apiUrl}
        onChangeText={(value) => {
          setApiUrl(value);
          setSavedMessage(null);
          setErrorMessage(null);
        }}
        placeholder="http://localhost:8088"
        placeholderTextColor={colors.textMuted}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        accessibilityLabel="Remote API URL"
      />

      <Text style={styles.label}>Remote API token</Text>
      <TextInput
        testID={testIDs.settingsTokenInput}
        style={styles.input}
        value={remoteToken}
        onChangeText={(value) => {
          setRemoteToken(value);
          setSavedMessage(null);
          setErrorMessage(null);
        }}
        placeholder="Optional bearer token"
        placeholderTextColor={colors.textMuted}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
        accessibilityLabel="Remote API token"
      />

      <View style={styles.checkRow}>
        <Pressable
          testID={testIDs.settingsCheckConnection}
          accessibilityRole="button"
          disabled={isCheckingConnection}
          onPress={handleCheckConnection}
          style={({ pressed }) => [
            styles.checkButton,
            pressed && styles.buttonPressed,
            isCheckingConnection && styles.saveButtonDisabled,
          ]}
        >
          {isCheckingConnection ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : null}
          <Text style={styles.checkLabel}>
            {isCheckingConnection ? 'Checking…' : 'Check connection'}
          </Text>
        </Pressable>
      </View>
      {connectionResult ? (
        <Text
          testID={testIDs.settingsConnectionResult}
          style={connectionResult.startsWith('Connected') ? styles.saved : styles.error}
        >
          {connectionResult}
        </Text>
      ) : null}

      <View style={styles.switchRow}>
        <View style={styles.switchText}>
          <Text style={styles.switchLabel}>Enable remote LLM (Tier 3)</Text>
          <Text style={styles.switchHint}>
            Runs the server LLM automatically alongside local rules whenever you press
            Analyze.
          </Text>
        </View>
        <Switch
          testID={testIDs.settingsRemoteToggle}
          value={remoteEnabled}
          onValueChange={(value) => {
            setRemoteEnabled(value);
            setSavedMessage(null);
            setErrorMessage(null);
          }}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor="#FFFFFF"
        />
      </View>

      <Text style={styles.note}>
        When enabled, pressing Analyze sends the pasted text to your server for a more
        accurate LLM analysis. The model is chosen by the server (MODEL env, e.g.
        qwen2.5-3b-instruct). Nothing is sent remotely without your action.
      </Text>

      <View style={styles.switchRow}>
        <View style={styles.switchText}>
          <Text style={styles.switchLabel}>Enable on-device LLM (Tier 2)</Text>
          <Text style={styles.switchHint}>
            Qwen2.5 1.5B runs privately on your phone and is used automatically on Analyze.
            Requires a development build (not Expo Go); the model (~1.1 GB) downloads on first
            use.
          </Text>
        </View>
        <Switch
          testID={testIDs.settingsOnDeviceToggle}
          value={onDeviceEnabled}
          onValueChange={(value) => {
            setOnDeviceEnabled(value);
            setSavedMessage(null);
            setErrorMessage(null);
          }}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor="#FFFFFF"
        />
      </View>

      <Text style={styles.note}>
        When enabled, pressing Analyze also runs Qwen2.5 1.5B on this device. All on-device
        analysis stays on this device.
      </Text>

      {errorMessage ? (
        <Text testID={testIDs.settingsError} style={styles.error}>
          {errorMessage}
        </Text>
      ) : null}
      {savedMessage ? (
        <Text testID={testIDs.settingsSavedMessage} style={styles.saved}>
          {savedMessage}
        </Text>
      ) : null}

      <Pressable
        testID={testIDs.settingsSaveButton}
        accessibilityRole="button"
        disabled={isSaving || isLoading}
        onPress={handleSave}
        style={({ pressed }) => [
          styles.saveButton,
          pressed && styles.buttonPressed,
          (isSaving || isLoading) && styles.saveButtonDisabled,
        ]}
      >
        <Text style={styles.saveLabel}>{isSaving ? 'Saving…' : 'Save settings'}</Text>
      </Pressable>

      <Text style={styles.disclaimer}>
        Redflagger offers automated, educational guidance only — it is not professional
        safety, psychological, or legal advice. Local rules and on-device analysis never
        leave this device; remote analysis sends the pasted text to your configured server.
      </Text>

      <Link href="/" testID={testIDs.backHomeLink} style={styles.link}>
        Back home
      </Link>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text,
  },
  subtitle: {
    marginTop: spacing.sm,
    color: colors.textMuted,
    lineHeight: 20,
  },
  loadingRow: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  loadingText: {
    fontSize: 13,
    color: colors.textMuted,
  },
  label: {
    marginTop: spacing.lg,
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  input: {
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  checkRow: {
    marginTop: spacing.sm,
  },
  checkButton: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
  checkLabel: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: '600',
  },
  switchRow: {
    marginTop: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  switchText: {
    flex: 1,
  },
  switchLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  switchHint: {
    marginTop: 2,
    fontSize: 12,
    color: colors.textMuted,
  },
  note: {
    marginTop: spacing.md,
    fontSize: 13,
    lineHeight: 19,
    color: colors.textMuted,
  },
  error: {
    marginTop: spacing.md,
    fontSize: 14,
    color: colors.danger,
  },
  saved: {
    marginTop: spacing.md,
    fontSize: 14,
    color: colors.success,
  },
  saveButton: {
    marginTop: spacing.lg,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveLabel: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  buttonPressed: {
    opacity: 0.8,
  },
  disclaimer: {
    marginTop: spacing.lg,
    fontSize: 12,
    lineHeight: 18,
    color: colors.textMuted,
  },
  link: {
    marginTop: spacing.lg,
    color: colors.primary,
    fontSize: 16,
    textAlign: 'center',
  },
});
