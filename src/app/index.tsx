import * as Clipboard from 'expo-clipboard';
import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { createClipboardAdapter } from '@/adapters/clipboard';
import { createOnDeviceAnalysisAdapter } from '@/adapters/onDeviceAnalysis';
import { onDeviceRuntime } from '@/adapters/onDeviceRuntime';
import { createRemoteAnalysisAdapter } from '@/adapters/remoteAnalysis';
import { createRemoteHealthAdapter } from '@/adapters/remoteHealth';
import { createRuleAnalysisAdapter } from '@/adapters/ruleAnalysis';
import { createSettingsStorageAdapter } from '@/adapters/settingsStorage';
import { EngineStatusBar } from '@/components/EngineStatusBar';
import { FlagList } from '@/components/FlagList';
import { ResultInsights } from '@/components/ResultInsights';
import { RiskGauge } from '@/components/RiskGauge';
import type { AnalysisResult, AppSettings, EngineStatus } from '@/domain/types';
import { testIDs } from '@/testIDs';
import { colors, spacing } from '@/theme';
import { analyzeText } from '@/usecases/analyzeText';
import {
  ENGINE_STATUS_POLL_INTERVAL_MS,
  getEngineStatuses,
} from '@/usecases/getEngineStatus';
import { mergePastedText, pasteFromClipboard } from '@/usecases/pasteFromClipboard';
import { DEFAULT_SETTINGS, getSettings } from '@/usecases/settings';

const clipboard = createClipboardAdapter();
const analysis = createRuleAnalysisAdapter();
const settingsStorage = createSettingsStorageAdapter();

export default function HomeScreen() {
  const [text, setText] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isDeepScanning, setIsDeepScanning] = useState(false);
  const [deepScanError, setDeepScanError] = useState<string | null>(null);
  const [isOnDeviceScanning, setIsOnDeviceScanning] = useState(false);
  const [onDeviceScanError, setOnDeviceScanError] = useState<string | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [engineStatuses, setEngineStatuses] = useState<EngineStatus[]>([]);

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;

    const poll = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const currentSettings = await getSettings({ storage: settingsStorage });
        if (!cancelled) {
          setSettings((previous) =>
            previous.remoteApiUrl === currentSettings.remoteApiUrl &&
            previous.remoteEnabled === currentSettings.remoteEnabled &&
            previous.onDeviceEnabled === currentSettings.onDeviceEnabled
              ? previous
              : currentSettings,
          );
        }
        const statuses = await getEngineStatuses({
          remoteHealth: createRemoteHealthAdapter(currentSettings.remoteApiUrl),
          onDevice: {
            available: onDeviceRuntime.isAvailable(),
            detail: onDeviceRuntime.detail,
          },
        });
        if (!cancelled) setEngineStatuses(statuses);
      } finally {
        inFlight = false;
      }
    };

    void poll();
    const timer = setInterval(() => {
      void poll();
    }, ENGINE_STATUS_POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const clearAnalysis = () => {
    setResult(null);
    setAnalyzeError(null);
    setDeepScanError(null);
    setOnDeviceScanError(null);
  };

  const handleChangeText = (value: string) => {
    setText(value);
    if (pasteError) setPasteError(null);
    clearAnalysis();
  };

  const handlePaste = async () => {
    try {
      setPasteError(null);
      const pasted = await pasteFromClipboard({ clipboard });
      if (!pasted) {
        setPasteError(
          'Your clipboard is empty or paste access was denied. Copy a message first, then try again.',
        );
        return;
      }
      clearAnalysis();
      setText((current) => mergePastedText(current, pasted));
    } catch {
      setPasteError('Could not read your clipboard. Try pasting manually with a long press.');
    }
  };

  const handleAnalyze = async () => {
    try {
      setAnalyzeError(null);
      setDeepScanError(null);
      setOnDeviceScanError(null);
      setResult(null);
      setIsAnalyzing(true);
      const nextResult = await analyzeText(text, { analysis });
      setResult(nextResult);
    } catch (error) {
      setResult(null);
      setAnalyzeError(
        error instanceof Error ? error.message : 'Could not analyze this message.',
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDeepScan = async () => {
    if (!result) return;
    try {
      setDeepScanError(null);
      setIsDeepScanning(true);
      const remoteAnalysis = createRemoteAnalysisAdapter(settings.remoteApiUrl);
      const nextResult = await analyzeText(text, { analysis: remoteAnalysis });
      setResult(nextResult);
    } catch (error) {
      setDeepScanError(
        error instanceof Error
          ? error.message
          : 'Remote analysis is unavailable. Check the server URL and try again.',
      );
    } finally {
      setIsDeepScanning(false);
    }
  };

  const handleOnDeviceScan = async () => {
    if (!result) return;
    try {
      setOnDeviceScanError(null);
      setIsOnDeviceScanning(true);
      const onDeviceAnalysis = createOnDeviceAnalysisAdapter();
      const nextResult = await analyzeText(text, { analysis: onDeviceAnalysis });
      setResult(nextResult);
    } catch (error) {
      setOnDeviceScanError(
        error instanceof Error
          ? error.message
          : 'On-device analysis is unavailable. A development build is required.',
      );
    } finally {
      setIsOnDeviceScanning(false);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      testID={testIDs.homeScreen}
    >
      <Text style={styles.title}>Paste a message</Text>
      <Text style={styles.subtitle}>
        Copy a conversation from Tinder, Bumble, or anywhere else and paste it here.
      </Text>

      <TextInput
        testID={testIDs.messageInput}
        style={styles.input}
        multiline
        value={text}
        onChangeText={handleChangeText}
        placeholder="Paste the message here…"
        placeholderTextColor={colors.textMuted}
        textAlignVertical="top"
        accessibilityLabel="Message to analyze"
      />

      <View style={styles.metaRow}>
        <Text testID={testIDs.characterCount} style={styles.characterCount}>
          {text.length} characters
        </Text>
      </View>

      {pasteError ? (
        <Text testID={testIDs.pasteError} style={styles.error}>
          {pasteError}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <Pressable
          testID={testIDs.pasteButton}
          accessibilityRole="button"
          onPress={handlePaste}
          style={({ pressed }) => [styles.pasteButton, pressed && styles.buttonPressed]}
        >
          <Text style={styles.pasteLabel}>Paste from clipboard</Text>
        </Pressable>

        {Clipboard.isPasteButtonAvailable ? (
          <Clipboard.ClipboardPasteButton
            testID={testIDs.nativePasteButton}
            displayMode="labelOnly"
            onPress={(data) => {
              if (data.type !== 'text' || !data.text) return;
              setPasteError(null);
              clearAnalysis();
              setText((current) => mergePastedText(current, data.text));
            }}
            style={styles.nativePasteButton}
          />
        ) : null}

        <Pressable
          testID={testIDs.analyzeButton}
          accessibilityRole="button"
          disabled={isAnalyzing}
          onPress={handleAnalyze}
          style={({ pressed }) => [
            styles.analyzeButton,
            pressed && styles.buttonPressed,
            isAnalyzing && styles.analyzeButtonDisabled,
          ]}
        >
          {isAnalyzing ? (
            <ActivityIndicator testID={testIDs.analyzeSpinner} size="small" color="#FFFFFF" />
          ) : null}
          <Text style={styles.analyzeLabel}>{isAnalyzing ? 'Analyzing…' : 'Analyze'}</Text>
        </Pressable>
      </View>

      {analyzeError ? (
        <Text testID={testIDs.analyzeError} style={styles.error}>
          {analyzeError}
        </Text>
      ) : null}

      {isAnalyzing ? (
        <View testID={testIDs.analysisLoading} style={styles.loadingCard}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.loadingText}>Analyzing message…</Text>
        </View>
      ) : null}

      {result ? (
        <View testID={testIDs.resultsSection} style={styles.results}>
          <RiskGauge
            rating={result.rating}
            riskScore={result.riskScore}
            confidence={result.overallConfidence}
          />
          <ResultInsights result={result} />

          {result.source === 'rules' && settings.remoteEnabled ? (
            <View style={styles.deepScan}>
              <Pressable
                testID={testIDs.deepScanButton}
                accessibilityRole="button"
                disabled={isDeepScanning}
                onPress={handleDeepScan}
                style={({ pressed }) => [
                  styles.deepScanButton,
                  pressed && styles.buttonPressed,
                  isDeepScanning && styles.analyzeButtonDisabled,
                ]}
              >
                {isDeepScanning ? (
                  <ActivityIndicator
                    testID={testIDs.deepScanSpinner}
                    size="small"
                    color={colors.primary}
                  />
                ) : null}
                <Text style={styles.deepScanLabel}>
                  {isDeepScanning ? 'Deep scanning…' : 'Deep scan (server)'}
                </Text>
              </Pressable>

              {isDeepScanning ? (
                <View testID={testIDs.deepScanLoading} style={styles.loadingCard}>
                  <ActivityIndicator color={colors.primary} />
                  <Text style={styles.loadingText}>Deep scanning with remote LLM…</Text>
                </View>
              ) : null}

              {deepScanError ? (
                <Text testID={testIDs.deepScanError} style={styles.error}>
                  {deepScanError}
                </Text>
              ) : null}
            </View>
          ) : null}

          {result.source === 'rules' && settings.onDeviceEnabled ? (
            <View style={styles.deepScan}>
              <Pressable
                testID={testIDs.onDeviceScanButton}
                accessibilityRole="button"
                disabled={isOnDeviceScanning}
                onPress={handleOnDeviceScan}
                style={({ pressed }) => [
                  styles.deepScanButton,
                  pressed && styles.buttonPressed,
                  isOnDeviceScanning && styles.analyzeButtonDisabled,
                ]}
              >
                {isOnDeviceScanning ? (
                  <ActivityIndicator
                    testID={testIDs.onDeviceScanSpinner}
                    size="small"
                    color={colors.primary}
                  />
                ) : null}
                <Text style={styles.deepScanLabel}>
                  {isOnDeviceScanning ? 'On-device scanning…' : 'On-device scan (Qwen2.5 1.5B)'}
                </Text>
              </Pressable>

              {isOnDeviceScanning ? (
                <View testID={testIDs.onDeviceScanLoading} style={styles.loadingCard}>
                  <ActivityIndicator color={colors.primary} />
                  <Text style={styles.loadingText}>Analyzing on-device…</Text>
                </View>
              ) : null}

              {onDeviceScanError ? (
                <Text testID={testIDs.onDeviceScanError} style={styles.error}>
                  {onDeviceScanError}
                </Text>
              ) : null}
            </View>
          ) : null}

          <FlagList flags={result.flags} />
        </View>
      ) : null}

      <Link href="/settings" testID={testIDs.settingsLink} style={styles.link}>
        Settings
      </Link>

      <View testID={testIDs.appFooter} style={styles.footer}>
        <EngineStatusBar statuses={engineStatuses} />
      </View>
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
  input: {
    marginTop: spacing.lg,
    minHeight: 160,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: spacing.xs,
  },
  characterCount: {
    fontSize: 12,
    color: colors.textMuted,
  },
  error: {
    marginTop: spacing.sm,
    color: colors.danger,
    fontSize: 14,
  },
  actions: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  pasteButton: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  pasteLabel: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '600',
  },
  analyzeButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  analyzeButtonDisabled: {
    opacity: 0.6,
  },
  analyzeLabel: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  buttonPressed: {
    opacity: 0.8,
  },
  nativePasteButton: {
    width: 220,
    height: 44,
    alignSelf: 'center',
  },
  loadingCard: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: 12,
    padding: spacing.md,
    backgroundColor: colors.surface,
  },
  loadingText: {
    fontSize: 15,
    color: colors.textMuted,
  },
  results: {
    marginTop: spacing.lg,
    gap: spacing.md,
  },
  deepScan: {
    gap: spacing.sm,
  },
  deepScanButton: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
  deepScanLabel: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: '600',
  },
  link: {
    marginTop: spacing.lg,
    color: colors.primary,
    fontSize: 16,
    textAlign: 'center',
  },
  footer: {
    marginTop: spacing.xl,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
