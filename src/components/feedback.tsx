import { Ionicons } from '@expo/vector-icons';
import React, { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from '@/motion';
import { colors, motion, radius, shadows, type } from '@/theme';
import { Button, IconButton, useWide } from './ui';

// ---------------------------------------------------------------- Bottom sheet

/** Bottom sheet on phones, centred dialog on wide screens. Drag the header down to dismiss. */
export function Sheet({
  visible,
  onClose,
  title,
  children,
  footer,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Pinned under the scrolling body: put the primary action here. */
  footer?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const wide = useWide();
  const reduce = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const [p] = useState(() => new Animated.Value(0));
  const [drag] = useState(() => new Animated.Value(0));
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (visible) drag.setValue(0);
    const anim = Animated.timing(p, {
      toValue: visible ? 1 : 0,
      duration: reduce ? 0 : visible ? 380 : 200,
      easing: motion.out,
      useNativeDriver: true,
    });
    anim.start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
    return () => anim.stop();
  }, [visible, p, drag, reduce]);

  const pan = useMemo(
    () => PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && g.dy > Math.abs(g.dx),
      onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 110 || g.vy > 0.9) onClose();
        else Animated.spring(drag, { toValue: 0, bounciness: 0, useNativeDriver: true }).start();
      },
      onPanResponderTerminate: () =>
        Animated.spring(drag, { toValue: 0, bounciness: 0, useNativeDriver: true }).start(),
    }),
    [drag, onClose]
  );

  if (!mounted) return null;
  const travel = wide ? 24 : height * 0.6;
  return (
    <Modal transparent visible statusBarTranslucent animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior="padding"
        enabled={Platform.OS === 'ios'} // Android windows already resize; padding too would double it
        style={{ flex: 1, justifyContent: wide ? 'center' : 'flex-end', alignItems: 'center' }}
      >
        <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, { opacity: p }]}>
          <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close" accessibilityRole="button" />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            wide ? styles.dialog : { paddingBottom: Math.max(insets.bottom, 16) },
            { maxHeight: height * 0.88 },
            wide && { opacity: p },
            {
              transform: [
                {
                  translateY: Animated.add(
                    p.interpolate({ inputRange: [0, 1], outputRange: [travel, 0] }),
                    drag
                  ),
                },
              ],
            },
          ]}
        >
          <View {...(wide ? {} : pan.panHandlers)}>
            {wide ? null : <View style={styles.grabber} />}
            <View style={styles.sheetHeader}>
              <Text style={[type.heading, { flex: 1 }]} accessibilityRole="header">
                {title}
              </Text>
              <IconButton icon="close" label="Close" onPress={onClose} size={36} />
            </View>
          </View>
          <ScrollView
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
          {footer ? <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>{footer}</View> : null}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Confirmation for destructive or bulk actions. Works on web, where Alert.alert is a no-op. */
export function Confirm({
  visible,
  title,
  message,
  confirmLabel,
  destructive,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  title: string;
  message: string;
  /** Say what happens: "Delete all data", not "OK". */
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      footer={
        <View style={{ gap: 10 }}>
          <Button
            label={confirmLabel}
            variant={destructive ? 'danger' : 'primary'}
            onPress={() => {
              onClose();
              onConfirm();
            }}
          />
          <Button label="Cancel" variant="quiet" onPress={onClose} />
        </View>
      }
    >
      <Text style={[type.body, { color: colors.inkMuted }]}>{message}</Text>
    </Sheet>
  );
}

// ---------------------------------------------------------------- Toast

const ToastContext = createContext<(message: string) => void>(() => {});

/** const toast = useToast(); toast('Added to lunch') */
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState('');
  const [p] = useState(() => new Animated.Value(0));

  const show = useCallback(
    (m: string) => {
      setMessage(m);
      p.stopAnimation();
      Animated.sequence([
        Animated.timing(p, { toValue: 1, duration: 240, easing: motion.out, useNativeDriver: true }),
        Animated.delay(2200),
        Animated.timing(p, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start(({ finished }) => finished && setMessage(''));
    },
    [p]
  );

  return (
    <ToastContext.Provider value={show}>
      {children}
      {message ? (
        <Animated.View
          pointerEvents="none"
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
          style={[
            styles.toast,
            {
              top: insets.top + 12,
              opacity: p,
              transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }) }],
            },
          ]}
        >
          <Ionicons name="checkmark-circle" size={20} color={colors.haldi} />
          <Text style={[type.smallStrong, { color: colors.onInk, flexShrink: 1 }]}>{message}</Text>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: 'rgba(18,24,27,0.55)' },
  sheet: {
    width: '100%',
    maxWidth: 640,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  dialog: { maxWidth: 520, borderRadius: radius.xl, paddingTop: 12, paddingBottom: 20 },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.line,
    marginTop: 10,
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 14 },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: '88%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: radius.pill,
    backgroundColor: colors.ink,
    ...shadows.floating,
  },
});
