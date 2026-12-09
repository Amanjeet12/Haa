import React, { PropsWithChildren, useEffect, useRef } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  ScrollView,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  screenGradientColors,
  screenGradientLocations,
  useAppTheme,
} from '../theme';

type AuthScaffoldProps = PropsWithChildren<{
  contentContainerStyle?: StyleProp<ViewStyle>;
  preserveContentPosition?: boolean;
}>;

export function AuthScaffold({
  children,
  contentContainerStyle,
  preserveContentPosition = false,
}: AuthScaffoldProps) {
  const { theme } = useAppTheme();
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (!preserveContentPosition) return;
    const subscription = Keyboard.addListener('keyboardDidShow', () => {
      scrollRef.current?.scrollToEnd({ animated: true });
    });
    return () => subscription.remove();
  }, [preserveContentPosition]);

  return (
    <LinearGradient
      colors={screenGradientColors(theme)}
      end={{ x: 0, y: 1 }}
      locations={screenGradientLocations}
      start={{ x: 0, y: 0 }}
      style={styles.gradient}
    >
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior="padding"
          style={styles.safeArea}
        >
          <ScrollView
            ref={scrollRef}
            bounces={false}
            keyboardShouldPersistTaps="handled"
            scrollsChildToFocus={!preserveContentPosition}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[styles.content, contentContainerStyle]}
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 12,
  },
});
