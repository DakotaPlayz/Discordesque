package io.mirlume.chat;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(MirlumeFileWriter.class);
        super.onCreate(savedInstanceState);
        // SafeArea plugin handles WebView insets across Android WebView versions.
        // Enable real edge-to-edge so CSS env(safe-area-inset-*) can keep
        // controls clear of status bars, navigation gestures, and cutouts.
        EdgeToEdge.enable(this);
        // Remote WebRTC tracks arrive asynchronously after the user joins a call.
        // Allow their media elements to play without requiring another tap.
        getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
        setVolumeControlStream(android.media.AudioManager.STREAM_VOICE_CALL);
    }
}
