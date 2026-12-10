import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { AndroidSettings, IOSSettings, NativeSettings } from 'capacitor-native-settings';

export type MicPermissionState = 'granted' | 'denied' | 'prompt' | 'permanently_denied' | 'unknown';

export interface MicPermissionCheckResult {
  state: MicPermissionState;
  engine: 'native' | 'web';
  isNativePlatform: boolean;
  isAndroid: boolean;
}

export interface NativeSpeechStartCallbacks {
  onStart?: () => void;
  onPartialResult?: (text: string) => void;
  onFinalResult?: (text: string) => void;
  onEnd?: () => void;
  onFallbackToPopup?: (reason?: string, isFromError?: boolean) => void;
  onError?: (code: 'permission_denied' | 'permanently_denied' | 'unavailable' | 'start_failed', detail?: string) => void;
}

export interface NativeSpeechSession {
  stop: () => Promise<void>;
}

export function isCapacitorNativeRuntime(): boolean {
  try {
    return Boolean(Capacitor.isNativePlatform());
  } catch {
    return false;
  }
}

export function isCapacitorAndroidRuntime(): boolean {
  try {
    return Boolean(Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android');
  } catch {
    return false;
  }
}

export function isNativeSpeechPluginRegistered(): boolean {
  try {
    return Boolean(Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('SpeechRecognition'));
  } catch {
    return false;
  }
}

/**
 * Checks whether the device supports native Capacitor SpeechRecognition
 * (e.g. Android SpeechRecognizer / iOS SFSpeechRecognizer).
 */
export async function isNativeSpeechAvailable(): Promise<boolean> {
  if (!isNativeSpeechPluginRegistered()) return false;
  try {
    const res = await SpeechRecognition.available();
    return Boolean(res?.available);
  } catch {
    return false;
  }
}

/**
 * Checks current microphone / speech recognition permission without triggering a prompt.
 */
export async function checkMicrophonePermission(): Promise<MicPermissionCheckResult> {
  const isNative = isCapacitorNativeRuntime();
  const isAndroid = isCapacitorAndroidRuntime();

  if (isNativeSpeechPluginRegistered()) {
    try {
      const status = await SpeechRecognition.checkPermissions();
      const raw = status?.speechRecognition;
      if (raw === 'granted') {
        return { state: 'granted', engine: 'native', isNativePlatform: isNative, isAndroid };
      }
      if (raw === 'denied') {
        return { state: 'denied', engine: 'native', isNativePlatform: isNative, isAndroid };
      }
      return { state: 'prompt', engine: 'native', isNativePlatform: isNative, isAndroid };
    } catch {
      // Fall through to Web Permissions API check
    }
  }

  // Web / Android WebView fallback check via Permissions API
  try {
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      const perm = await navigator.permissions.query({ name: 'microphone' as PermissionName });
      if (perm.state === 'granted') {
        return { state: 'granted', engine: 'web', isNativePlatform: isNative, isAndroid };
      }
      if (perm.state === 'denied') {
        return {
          state: 'permanently_denied',
          engine: 'web',
          isNativePlatform: isNative,
          isAndroid,
        };
      }
      return { state: 'prompt', engine: 'web', isNativePlatform: isNative, isAndroid };
    }
  } catch {
    // Permissions API may not support 'microphone' in Safari / older WebViews
  }

  return { state: 'unknown', engine: 'web', isNativePlatform: isNative, isAndroid };
}

/**
 * Explicitly requests runtime microphone permission from Android/iOS (RECORD_AUDIO)
 * or triggers getUserMedia({ audio: true }) on Web / Android WebView so the OS
 * permission dialog is properly presented before starting speech recognition.
 */
export async function requestMicrophonePermission(): Promise<MicPermissionCheckResult> {
  const isNative = isCapacitorNativeRuntime();
  const isAndroid = isCapacitorAndroidRuntime();

  // 1. Native Capacitor SpeechRecognition permission flow (Android RECORD_AUDIO / iOS Speech + Mic)
  if (isNativeSpeechPluginRegistered()) {
    let priorState: string | undefined;
    try {
      const before = await SpeechRecognition.checkPermissions();
      priorState = before?.speechRecognition;
      if (priorState === 'granted') {
        return { state: 'granted', engine: 'native', isNativePlatform: isNative, isAndroid };
      }
    } catch {
      // Continue to requestPermissions
    }

    try {
      const after = await SpeechRecognition.requestPermissions();
      const nextState = after?.speechRecognition;
      if (nextState === 'granted') {
        return { state: 'granted', engine: 'native', isNativePlatform: isNative, isAndroid };
      }
      // On Android, if permission was already denied ("Don't ask again") or denied again
      // after calling requestPermissions(), treat it as permanently denied so we offer Open App Settings.
      const isPermanent = priorState === 'denied' || nextState === 'denied';
      return {
        state: isPermanent ? 'permanently_denied' : 'denied',
        engine: 'native',
        isNativePlatform: isNative,
        isAndroid,
      };
    } catch {
      // If plugin fails on this native build, fall through to WebView getUserMedia
    }
  }

  // 2. Web / Android WebView runtime microphone request via getUserMedia
  // Calling getUserMedia({ audio: true }) explicitly triggers WebChromeClient.onPermissionRequest
  // and prompts the user for RECORD_AUDIO before Web Speech API starts.
  if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
    let wasAlreadyDenied = false;
    try {
      if (navigator.permissions?.query) {
        const prev = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        wasAlreadyDenied = prev.state === 'denied';
      }
    } catch {
      // ignore unsupported Permissions API
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Release audio hardware immediately so SpeechRecognition can acquire the mic cleanly
      stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore track stop error
        }
      });
      return { state: 'granted', engine: 'web', isNativePlatform: isNative, isAndroid };
    } catch (err) {
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError' || errName === 'SecurityError') {
        return {
          state: wasAlreadyDenied || isNative ? 'permanently_denied' : 'denied',
          engine: 'web',
          isNativePlatform: isNative,
          isAndroid,
        };
      }
      if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        return { state: 'unknown', engine: 'web', isNativePlatform: isNative, isAndroid };
      }
      return {
        state: wasAlreadyDenied ? 'permanently_denied' : 'denied',
        engine: 'web',
        isNativePlatform: isNative,
        isAndroid,
      };
    }
  }

  return { state: 'unknown', engine: 'web', isNativePlatform: isNative, isAndroid };
}

/**
 * Opens native Android App Info / Permissions screen or iOS App Settings screen
 * so users who permanently denied microphone permission can re-enable it in one tap.
 */
export async function openAppPermissionSettings(): Promise<boolean> {
  if (!isCapacitorNativeRuntime()) return false;
  try {
    const platform = Capacitor.getPlatform();
    if (platform === 'android') {
      const res = await NativeSettings.openAndroid({
        option: AndroidSettings.ApplicationDetails,
      });
      return Boolean(res?.status ?? true);
    }
    if (platform === 'ios') {
      const res = await NativeSettings.openIOS({
        option: IOSSettings.App,
      });
      return Boolean(res?.status ?? true);
    }
    const res = await NativeSettings.open({
      optionAndroid: AndroidSettings.ApplicationDetails,
      optionIOS: IOSSettings.App,
    });
    return Boolean(res?.status ?? true);
  } catch {
    return false;
  }
}

export const GOOGLE_SPEECH_UNAVAILABLE_TH =
  'อุปกรณ์ยังไม่เปิดใช้งานบริการแปลงเสียงพูดของ Google';
export const GOOGLE_SPEECH_UNAVAILABLE_EN =
  'Google Speech Recognition service is not enabled on this device.';

export function extractSpeechErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  if (typeof err === 'object' && err !== null) {
    const maybeMsg = (err as { message?: unknown; errorMessage?: unknown }).message
      ?? (err as { errorMessage?: unknown }).errorMessage;
    if (typeof maybeMsg === 'string' && maybeMsg.trim()) {
      return maybeMsg.trim();
    }
  }
  const str = String(err || '').trim();
  return str && str !== '[object Object]' ? str : 'Unknown speech recognition error';
}

/**
 * Dispatches SpeechRecognition.stop() without hanging indefinitely.
 * On Android, @capacitor-community/speech-recognition's Java stop() method does not call
 * call.resolve(), so awaiting SpeechRecognition.stop() directly would block forever.
 */
async function safeStopNativeSpeech(): Promise<void> {
  if (!isCapacitorNativeRuntime()) return;
  try {
    await Promise.race([
      SpeechRecognition.stop().catch(() => {
        // ignore stop errors when already stopped
      }),
      new Promise<void>((resolve) => setTimeout(resolve, 180)),
    ]);
  } catch {
    // ignore stop errors
  }
}

/**
 * Safely stops any active native speech recognition session and removes all plugin listeners.
 * Called on explicit user stop, modal close, or component unmount to prevent leaked listeners.
 */
export async function stopAndCleanupNativeSpeech(): Promise<void> {
  if (!isCapacitorNativeRuntime()) return;
  await safeStopNativeSpeech();
  try {
    await SpeechRecognition.removeAllListeners();
  } catch {
    // ignore listener cleanup errors
  }
}

/**
 * Starts a native Capacitor SpeechRecognition session (Android / iOS) in silent background mode
 * with automatic fallback to popup: true if Android blocks background recognition or fails to
 * emit partialResults within 2 seconds.
 *
 * Strictly enforces:
 * 1) SpeechRecognition.available() check
 * 2) SpeechRecognition.checkPermissions() + requestPermissions() before start()
 * 3) await SpeechRecognition.removeAllListeners() before attaching fresh listeners
 * 4) partialResults (data.matches?.[0]) + listeningState ('stopped') listeners
 * 5) try/catch around SpeechRecognition.start({ language, maxResults: 3, partialResults: true, popup: false })
 * 6) Automatic popup: true fallback on background error or 2s timeout with zero partialResults
 * 7) Real system error message (err.message) reporting without silent swallowing.
 */
export async function startNativeSpeechRecognition(
  lang: string,
  callbacks: NativeSpeechStartCallbacks
): Promise<NativeSpeechSession | null> {
  if (!isCapacitorNativeRuntime()) return null;

  const effectiveLang = (lang || 'th-TH').trim() || 'th-TH';
  const isEnglish = effectiveLang.toLowerCase().startsWith('en');
  const promptText = isEnglish ? 'Listening...' : 'กำลังฟังเสียงพูด...';

  // Step 1: Verify Google Speech Recognition service availability BEFORE starting
  try {
    const availRes = await SpeechRecognition.available();
    if (!availRes?.available) {
      callbacks.onError?.(
        'unavailable',
        isEnglish ? GOOGLE_SPEECH_UNAVAILABLE_EN : GOOGLE_SPEECH_UNAVAILABLE_TH
      );
      return null;
    }
  } catch (err) {
    const msg = extractSpeechErrorMessage(err);
    callbacks.onError?.('unavailable', msg);
    return null;
  }

  // Step 2: Always checkPermissions() and requestPermissions() if not granted before start()
  try {
    const before = await SpeechRecognition.checkPermissions();
    let permState = before?.speechRecognition;

    if (permState !== 'granted') {
      const requested = await SpeechRecognition.requestPermissions();
      permState = requested?.speechRecognition;
    }

    if (permState !== 'granted') {
      const isPermanent = before?.speechRecognition === 'denied' || permState === 'denied';
      callbacks.onError?.(
        isPermanent ? 'permanently_denied' : 'permission_denied',
        `Permission status: ${permState || 'denied'}`
      );
      return null;
    }
  } catch (err) {
    const msg = extractSpeechErrorMessage(err);
    callbacks.onError?.('permission_denied', msg);
    return null;
  }

  let cleanedUp = false;
  let endedNotified = false;
  let stoppedByUser = false;
  let fallbackStarted = false;
  let receivedPartial = false;
  let receivedStarted = false;
  let receivedNativeStopped = false;
  let latestPartial = '';
  const handles: PluginListenerHandle[] = [];

  let silentProbeTimer: ReturnType<typeof setTimeout> | null = null;
  let fallbackWatchdogTimer: ReturnType<typeof setTimeout> | null = null;
  let postStopTimer: ReturnType<typeof setTimeout> | null = null;

  const clearFallbackTimers = () => {
    if (silentProbeTimer !== null) {
      clearTimeout(silentProbeTimer);
      silentProbeTimer = null;
    }
    if (fallbackWatchdogTimer !== null) {
      clearTimeout(fallbackWatchdogTimer);
      fallbackWatchdogTimer = null;
    }
  };

  const clearAllTimers = () => {
    clearFallbackTimers();
    if (postStopTimer !== null) {
      clearTimeout(postStopTimer);
      postStopTimer = null;
    }
  };

  const detachListeners = async () => {
    await Promise.all(
      handles.map((h) =>
        h.remove().catch(() => {
          // ignore individual handle cleanup errors
        })
      )
    );
    handles.length = 0;
    try {
      await SpeechRecognition.removeAllListeners();
    } catch {
      // ignore global listener cleanup errors
    }
  };

  const cleanup = async () => {
    clearAllTimers();
    if (cleanedUp) return;
    cleanedUp = true;
    await detachListeners();
  };

  const notifyEndOnce = () => {
    if (endedNotified) return;
    endedNotified = true;
    callbacks.onEnd?.();
  };

  const reportError = (msg: string) => {
    const lower = msg.toLowerCase();
    if (lower.includes('permission') || lower.includes('denied') || lower.includes('not allowed')) {
      callbacks.onError?.('permanently_denied', msg);
    } else if (lower.includes('not available') || lower.includes('unavailable')) {
      callbacks.onError?.('unavailable', msg);
    } else {
      callbacks.onError?.('start_failed', msg);
    }
  };

  const startPopupFallback = async (reason?: string, isFromError = false) => {
    if (stoppedByUser || endedNotified || fallbackStarted) return;
    fallbackStarted = true;
    clearAllTimers();

    // Stop any stalled background recognizer and clear stale listeners before opening popup
    await safeStopNativeSpeech();
    await detachListeners();

    if (stoppedByUser || endedNotified) return;

    // Keep the red pulsing Mic icon active while transitioning seamlessly to popup: true
    callbacks.onFallbackToPopup?.(reason, isFromError);
    callbacks.onStart?.();

    try {
      const res = await SpeechRecognition.start({
        language: effectiveLang,
        maxResults: 3,
        prompt: promptText,
        partialResults: false,
        popup: true,
      });

      if (stoppedByUser || endedNotified) {
        await cleanup();
        return;
      }

      const finalBest = (res?.matches?.[0] || '').trim();
      if (finalBest) {
        latestPartial = '';
        callbacks.onFinalResult?.(finalBest);
      }
      await cleanup();
      notifyEndOnce();
    } catch (fallbackErr: unknown) {
      if (stoppedByUser || endedNotified) {
        await cleanup();
        return;
      }
      const fallbackMsg = extractSpeechErrorMessage(fallbackErr);
      await cleanup();
      // On Android, Activity.RESULT_CANCELED resolves to "0" when the user taps outside to dismiss the popup
      if (fallbackMsg === '0') {
        notifyEndOnce();
        return;
      }
      reportError(fallbackMsg);
    }
  };

  try {
    // Step 3: Always stop any stale native session (non-blocking) and clear old listeners BEFORE start()
    try {
      const status = await SpeechRecognition.isListening();
      if (status?.listening) {
        await safeStopNativeSpeech();
      }
    } catch {
      // ignore stale status check errors
    }
    try {
      await SpeechRecognition.removeAllListeners();
    } catch {
      // ignore stale listener cleanup errors
    }

    // Step 4: Attach fresh partialResults & listeningState listeners before start()
    const partialHandle = await SpeechRecognition.addListener('partialResults', (data) => {
      if (stoppedByUser || fallbackStarted || endedNotified) return;
      const best = (data?.matches?.[0] || '').trim();
      if (!best) return;

      receivedPartial = true;
      clearFallbackTimers();
      latestPartial = best;
      callbacks.onPartialResult?.(best);

      // If Android already emitted listeningState: 'stopped' (onEndOfSpeech) and this is the
      // trailing onResults() delivery, commit immediately and finish cleanly.
      if (receivedNativeStopped) {
        if (postStopTimer !== null) {
          clearTimeout(postStopTimer);
          postStopTimer = null;
        }
        latestPartial = '';
        callbacks.onFinalResult?.(best);
        void cleanup().then(notifyEndOnce);
      }
    });
    handles.push(partialHandle);

    const stateHandle = await SpeechRecognition.addListener('listeningState', (data) => {
      if (stoppedByUser || fallbackStarted || endedNotified) return;
      if (data?.status === 'started') {
        receivedStarted = true;
        callbacks.onStart?.();
      } else if (data?.status === 'stopped') {
        receivedNativeStopped = true;
        if (latestPartial) {
          callbacks.onFinalResult?.(latestPartial);
          latestPartial = '';
        }

        // Wait briefly (~450ms) so Android's SpeechRecognizer.onResults() can still deliver the
        // final transcript right after onEndOfSpeech(), then automatically stop & reset the button.
        if (postStopTimer !== null) {
          clearTimeout(postStopTimer);
        }
        postStopTimer = setTimeout(() => {
          postStopTimer = null;
          if (stoppedByUser || fallbackStarted || endedNotified) return;
          if (!receivedPartial && !receivedStarted && isCapacitorAndroidRuntime()) {
            void startPopupFallback('Background speech stopped without results', false);
            return;
          }
          if (latestPartial) {
            callbacks.onFinalResult?.(latestPartial);
            latestPartial = '';
          }
          void cleanup().then(notifyEndOnce);
        }, 450);
      }
    });
    handles.push(stateHandle);

    callbacks.onStart?.();

    // Step 5: Start silent background recognition wrapped in try / catch
    try {
      const res = await SpeechRecognition.start({
        language: effectiveLang,
        maxResults: 3,
        partialResults: true,
        popup: false,
      });

      if (stoppedByUser || endedNotified) {
        await cleanup();
        return null;
      }

      const finalBest = (res?.matches?.[0] || '').trim();
      if (finalBest) {
        receivedPartial = true;
        latestPartial = '';
        callbacks.onFinalResult?.(finalBest);
        await cleanup();
        notifyEndOnce();
        return null;
      }

      // Step 6: Arm Android fallback detection when background start() returns without matches:
      //  a) 650ms probe detects Java onError() silently flipping isListening() to false
      //  b) 2000ms watchdog automatically falls back to popup: true if no partialResults arrive
      if (isCapacitorAndroidRuntime()) {
        silentProbeTimer = setTimeout(() => {
          silentProbeTimer = null;
          if (
            stoppedByUser ||
            fallbackStarted ||
            endedNotified ||
            receivedPartial ||
            receivedStarted ||
            receivedNativeStopped
          ) {
            return;
          }
          void SpeechRecognition.isListening()
            .then((status) => {
              if (
                !stoppedByUser &&
                !fallbackStarted &&
                !endedNotified &&
                !receivedPartial &&
                !receivedStarted &&
                !receivedNativeStopped &&
                status &&
                status.listening === false
              ) {
                void startPopupFallback('Background speech recognition stopped silently', false);
              }
            })
            .catch(() => {
              // ignore probe error; 2-second watchdog below still guarantees fallback
            });
        }, 650);

        fallbackWatchdogTimer = setTimeout(() => {
          fallbackWatchdogTimer = null;
          if (
            stoppedByUser ||
            fallbackStarted ||
            endedNotified ||
            receivedPartial ||
            receivedNativeStopped
          ) {
            return;
          }
          void startPopupFallback('No partialResults received within 2 seconds', false);
        }, 2000);
      }
    } catch (err: unknown) {
      const msg = extractSpeechErrorMessage(err);
      const lower = msg.toLowerCase();

      if (lower.includes('permission') || lower.includes('denied') || lower.includes('not allowed')) {
        await cleanup();
        callbacks.onError?.('permanently_denied', msg);
        return null;
      }
      if (lower.includes('not available') || lower.includes('unavailable')) {
        await cleanup();
        callbacks.onError?.('unavailable', msg);
        return null;
      }

      // On Android, automatically fall back to popup: true while surfacing the real err.message
      if (isCapacitorAndroidRuntime()) {
        void startPopupFallback(msg, true);
      } else {
        await cleanup();
        reportError(msg);
        return null;
      }
    }

    return {
      stop: async () => {
        stoppedByUser = true;
        clearAllTimers();
        await safeStopNativeSpeech();
        if (latestPartial) {
          callbacks.onFinalResult?.(latestPartial);
          latestPartial = '';
        }
        await cleanup();
        notifyEndOnce();
      },
    };
  } catch (err) {
    await cleanup();
    const msg = extractSpeechErrorMessage(err);
    reportError(msg);
    return null;
  }
}
