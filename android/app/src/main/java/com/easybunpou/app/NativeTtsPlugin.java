package com.easybunpou.app;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;
import java.util.Set;

@CapacitorPlugin(name = "NativeTts")
public class NativeTtsPlugin extends Plugin implements TextToSpeech.OnInitListener {

    private TextToSpeech tts;
    private AudioManager audioManager;
    private AudioFocusRequest audioFocusRequest;
    private boolean initialized = false;
    private boolean initializing = false;
    private boolean initFailed = false;
    private boolean japaneseAvailable = false;

    private String pendingText = null;
    private float pendingRate = 1.0f;
    private PluginCall pendingCall = null;

    @Override
    public void load() {
        audioManager = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        initTtsEngine();
    }

    private void initTtsEngine() {
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (Exception ignored) {
                // Ignore cleanup failure
            }
            tts = null;
        }
        initialized = false;
        initFailed = false;
        initializing = true;
        tts = new TextToSpeech(getContext().getApplicationContext(), this);
    }

    @Override
    public void onInit(int status) {
        initializing = false;
        if (status == TextToSpeech.SUCCESS && tts != null) {
            configureAudioAttributes();
            attachProgressListener();
            japaneseAvailable = selectJapaneseVoiceOrLocale();
            initialized = true;
            initFailed = false;

            if (pendingCall != null && pendingText != null) {
                PluginCall call = pendingCall;
                String text = pendingText;
                float rate = pendingRate;
                pendingCall = null;
                pendingText = null;
                performSpeak(text, rate, call, true);
            }
        } else {
            initialized = false;
            initFailed = true;
            if (pendingCall != null) {
                resolveFailure(
                    pendingCall,
                    "Mesin Text-to-Speech Android tidak tersedia di perangkat ini."
                );
                pendingCall = null;
                pendingText = null;
            }
        }
    }

    private void configureAudioAttributes() {
        if (tts == null) return;
        AudioAttributes attrs = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build();
        tts.setAudioAttributes(attrs);
    }

    private void attachProgressListener() {
        if (tts == null) return;
        tts.setOnUtteranceProgressListener(
            new UtteranceProgressListener() {
                @Override
                public void onStart(String utteranceId) {}

                @Override
                public void onDone(String utteranceId) {
                    abandonAudioFocus();
                }

                @Override
                @SuppressWarnings("deprecation")
                public void onError(String utteranceId) {
                    abandonAudioFocus();
                    initialized = false;
                }

                @Override
                public void onError(String utteranceId, int errorCode) {
                    abandonAudioFocus();
                    initialized = false;
                }
            }
        );
    }

    private boolean selectJapaneseVoiceOrLocale() {
        if (tts == null) return false;
        int res = tts.setLanguage(Locale.JAPAN);
        if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
            res = tts.setLanguage(Locale.JAPANESE);
        }

        // Prefer an installed offline Japanese voice when available
        try {
            Set<Voice> voices = tts.getVoices();
            if (voices != null) {
                Voice bestOffline = null;
                for (Voice v : voices) {
                    if (v == null || v.getLocale() == null) continue;
                    if (!"ja".equalsIgnoreCase(v.getLocale().getLanguage())) continue;
                    Set<String> features = v.getFeatures();
                    boolean missingData =
                        features != null &&
                        features.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED);
                    if (missingData) continue;
                    if (!v.isNetworkConnectionRequired()) {
                        bestOffline = v;
                        break;
                    }
                }
                if (bestOffline != null) {
                    tts.setVoice(bestOffline);
                    return true;
                }
            }
        } catch (Exception ignored) {
            // Fall back to setLanguage result
        }

        return (
            res != TextToSpeech.LANG_MISSING_DATA &&
            res != TextToSpeech.LANG_NOT_SUPPORTED
        );
    }

    @SuppressWarnings("deprecation")
    private void requestAudioFocus() {
        if (audioManager == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (audioFocusRequest == null) {
                    AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build();
                    audioFocusRequest = new AudioFocusRequest.Builder(
                        AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK
                    )
                        .setAudioAttributes(attrs)
                        .build();
                }
                audioManager.requestAudioFocus(audioFocusRequest);
            } else {
                audioManager.requestAudioFocus(
                    null,
                    AudioManager.STREAM_MUSIC,
                    AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK
                );
            }
        } catch (Exception ignored) {
            // Ignore audio focus exceptions
        }
    }

    @SuppressWarnings("deprecation")
    private void abandonAudioFocus() {
        if (audioManager == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (audioFocusRequest != null) {
                    audioManager.abandonAudioFocusRequest(audioFocusRequest);
                }
            } else {
                audioManager.abandonAudioFocus(null);
            }
        } catch (Exception ignored) {
            // Ignore audio focus exceptions
        }
    }

    @PluginMethod
    public void isAvailable(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("available", !initFailed && (tts != null));
        ret.put("japaneseAvailable", japaneseAvailable);
        call.resolve(ret);
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        if (text == null || text.trim().isEmpty()) {
            resolveFailure(call, "Teks suara kosong.");
            return;
        }
        Float rateObj = call.getFloat("rate", 1.0f);
        float rate = rateObj != null ? Math.max(0.5f, Math.min(1.6f, rateObj)) : 1.0f;

        if (tts == null || initFailed) {
            if (pendingCall != null) {
                resolveFailure(pendingCall, "Digantikan oleh permintaan suara baru.");
            }
            pendingCall = call;
            pendingText = text;
            pendingRate = rate;
            initTtsEngine();
            return;
        }

        if (!initialized || initializing) {
            if (pendingCall != null) {
                resolveFailure(pendingCall, "Digantikan oleh permintaan suara baru.");
            }
            pendingCall = call;
            pendingText = text;
            pendingRate = rate;
            return;
        }

        performSpeak(text, rate, call, true);
    }

    private void performSpeak(
        String text,
        float rate,
        PluginCall call,
        boolean allowReinitRetry
    ) {
        if (tts == null) {
            resolveFailure(call, "Mesin TTS belum siap.");
            return;
        }

        if (!japaneseAvailable) {
            japaneseAvailable = selectJapaneseVoiceOrLocale();
        }

        if (!japaneseAvailable) {
            resolveFailure(
                call,
                "Data suara bahasa Jepang belum terpasang di Setelan Text-to-Speech perangkat Android Anda."
            );
            return;
        }

        configureAudioAttributes();
        requestAudioFocus();
        tts.setSpeechRate(rate);

        Bundle params = new Bundle();
        params.putString(
            TextToSpeech.Engine.KEY_PARAM_STREAM,
            String.valueOf(AudioManager.STREAM_MUSIC)
        );
        params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 1.0f);

        String utteranceId = "easybunpou-" + System.currentTimeMillis();
        int result = tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, utteranceId);
        if (result == TextToSpeech.ERROR) {
            if (allowReinitRetry) {
                pendingCall = call;
                pendingText = text;
                pendingRate = rate;
                initTtsEngine();
                return;
            }
            abandonAudioFocus();
            resolveFailure(call, "Gagal memutar suara Jepang lewat TTS perangkat.");
            return;
        }

        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (tts != null) {
            try {
                tts.stop();
            } catch (Exception ignored) {
                // Ignore stop failure
            }
        }
        abandonAudioFocus();
        call.resolve();
    }

    private void resolveFailure(PluginCall call, String reason) {
        JSObject ret = new JSObject();
        ret.put("ok", false);
        ret.put("reason", reason);
        call.resolve(ret);
    }

    @Override
    protected void handleOnDestroy() {
        abandonAudioFocus();
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (Exception ignored) {
                // Ignore cleanup error
            }
            tts = null;
        }
        super.handleOnDestroy();
    }
}
