import * as Clipboard from 'expo-clipboard';
import { Link } from 'expo-router';
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { createClipboardAdapter } from '@/adapters/clipboard';
import { testIDs } from '@/testIDs';
import { colors, spacing } from '@/theme';
import { mergePastedText, pasteFromClipboard } from '@/usecases/pasteFromClipboard';

const clipboard = createClipboardAdapter();

export default function HomeScreen() {
  const [text, setText] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);

  const handleChangeText = (value: string) => {
    setText(value);
    if (pasteError) setPasteError(null);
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
      setText((current) => mergePastedText(current, pasted));
    } catch {
      setPasteError('Could not read your clipboard. Try pasting manually with a long press.');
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
          style={({ pressed }) => [styles.pasteButton, pressed && styles.pasteButtonPressed]}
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
              setText((current) => mergePastedText(current, data.text));
            }}
            style={styles.nativePasteButton}
          />
        ) : null}
      </View>

      <Link href="/settings" testID={testIDs.settingsLink} style={styles.link}>
        Settings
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
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  pasteButtonPressed: {
    opacity: 0.8,
  },
  pasteLabel: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  nativePasteButton: {
    width: 220,
    height: 44,
    alignSelf: 'center',
  },
  link: {
    marginTop: spacing.lg,
    color: colors.primary,
    fontSize: 16,
    textAlign: 'center',
  },
});
