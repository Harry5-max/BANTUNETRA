// Import React Hooks
import React, { useRef, useState, useEffect } from 'react';

// Import user interface elements
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Switch,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';

// Import components related to obtaining Android device permissions
import { PermissionsAndroid, Platform } from 'react-native';

// Import Agora SDK
import {
  createAgoraRtcEngine,
  ChannelProfileType,
  ClientRoleType,
  RtcSurfaceView,
  VideoSourceType,
} from 'react-native-agora';

// ── Server URL ────────────────────────────────────────────────────────────────
// Change this to your server's IP when running on a physical device
// e.g. 'http://192.168.1.x:3000'  (NOT localhost — that won't reach your PC from a phone)
const SERVER_URL = 'http://10.0.2.2:3000'; // 10.0.2.2 = host machine from Android emulator

const localUid = 0; // Local user Uid, no need to modify

const App = () => {
  const agoraEngineRef = useRef(null);       // IRtcEngine instance
  const [isJoined, setIsJoined]   = useState(false);  // Whether the local user has joined
  const [isHost,   setIsHost]     = useState(true);   // User role
  const [remoteUid, setRemoteUid] = useState(0);      // Uid of the remote user
  const [message,   setMessage]   = useState('');     // User prompt message
  const [channelName, setChannelName] = useState('IRIS-room'); // Channel to join
  const [loading, setLoading]     = useState(false);  // Loading state while fetching token
  const eventHandler = useRef(null);                  // Implement callback functions

  useEffect(() => {
    const init = async () => {
      await setupVideoSDKEngine();
      setupEventHandler();
    };
    init();
    return () => {
      cleanupAgoraEngine();
    };
  }, []);

  const setupEventHandler = () => {
    eventHandler.current = {
      onJoinChannelSuccess: () => {
        showMessage('Successfully joined channel: ' + channelName);
        setupLocalVideo();
        setIsJoined(true);
      },
      onUserJoined: (_connection, uid) => {
        showMessage('Remote user ' + uid + ' joined');
        setRemoteUid(uid);
      },
      onUserOffline: (_connection, uid) => {
        showMessage('Remote user ' + uid + ' left the channel');
        setRemoteUid(0);
      },
    };
    agoraEngineRef.current?.registerEventHandler(eventHandler.current);
  };

  const setupVideoSDKEngine = async () => {
    try {
      if (Platform.OS === 'android') {
        await getPermission();
      }
      agoraEngineRef.current = createAgoraRtcEngine();
      const agoraEngine = agoraEngineRef.current;
      // App ID is fetched from the server alongside the token
      // We initialise with a placeholder and re-init after token fetch if needed.
      // For simplicity, fetch once here with a dummy channel to get the appId.
      const { appId } = await fetchToken(channelName || 'init');
      await agoraEngine.initialize({ appId });
    } catch (e) {
      console.error(e);
      showMessage('Engine init error: ' + e.message);
    }
  };

  const setupLocalVideo = () => {
    agoraEngineRef.current?.enableVideo();
    agoraEngineRef.current?.startPreview();
  };

  // Fetch token + appId from your Express server
  const fetchToken = async (channel) => {
    const params = new URLSearchParams({ channelName: channel, uid: localUid });
    const res = await fetch(`${SERVER_URL}/agora/rtc-token?${params}`);
    if (!res.ok) throw new Error(`Token fetch failed: ${res.status}`);
    return res.json(); // { token, appId, channelName, uid, expiresIn }
  };

  // Define the join method called after clicking the join channel button
  const join = async () => {
    if (isJoined) return;
    if (!channelName.trim()) {
      showMessage('Please enter a channel name.');
      return;
    }
    try {
      setLoading(true);
      const { token } = await fetchToken(channelName.trim());

      if (isHost) {
        // Join the channel as a broadcaster
        agoraEngineRef.current?.joinChannel(token, channelName.trim(), localUid, {
          channelProfile: ChannelProfileType.ChannelProfileCommunication,
          clientRoleType: ClientRoleType.ClientRoleBroadcaster,
          publishMicrophoneTrack: true,
          publishCameraTrack: true,
          autoSubscribeAudio: true,
          autoSubscribeVideo: true,
        });
      } else {
        // Join the channel as an audience
        agoraEngineRef.current?.joinChannel(token, channelName.trim(), localUid, {
          channelProfile: ChannelProfileType.ChannelProfileCommunication,
          clientRoleType: ClientRoleType.ClientRoleAudience,
          publishMicrophoneTrack: false,
          publishCameraTrack: false,
          autoSubscribeAudio: true,
          autoSubscribeVideo: true,
        });
      }
    } catch (e) {
      console.log(e);
      showMessage('Join error: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  // Define the leave method called after clicking the leave channel button
  const leave = () => {
    try {
      agoraEngineRef.current?.leaveChannel();
      setRemoteUid(0);
      setIsJoined(false);
      showMessage('Left the channel');
    } catch (e) {
      console.log(e);
    }
  };

  const cleanupAgoraEngine = () => {
    if (eventHandler.current) {
      agoraEngineRef.current?.unregisterEventHandler(eventHandler.current);
    }
    agoraEngineRef.current?.release();
  };

  // Display information
  function showMessage(msg) {
    setMessage(msg);
  }

  // Render user interface
  return (
    <SafeAreaView style={styles.main}>
      <Text style={styles.head}>IRIS – Video Call</Text>

      {/* Channel name input */}
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Channel name"
          placeholderTextColor="#888"
          value={channelName}
          onChangeText={setChannelName}
          editable={!isJoined}
        />
      </View>

      {/* Join / Leave buttons */}
      <View style={styles.btnContainer}>
        <TouchableOpacity onPress={join} style={[styles.button, isJoined && styles.buttonDisabled]} disabled={isJoined || loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Join Channel</Text>}
        </TouchableOpacity>
        <TouchableOpacity onPress={leave} style={[styles.button, styles.buttonDanger, !isJoined && styles.buttonDisabled]} disabled={!isJoined}>
          <Text style={styles.buttonText}>Leave Channel</Text>
        </TouchableOpacity>
      </View>

      {/* Host / Audience toggle */}
      <View style={styles.btnContainer}>
        <Text style={styles.roleLabel}>Audience</Text>
        <Switch
          onValueChange={switchValue => {
            setIsHost(switchValue);
            if (isJoined) { leave(); }
          }}
          value={isHost}
          thumbColor={isHost ? '#3b82f6' : '#f4f3f4'}
          trackColor={{ false: '#767577', true: '#93c5fd' }}
        />
        <Text style={styles.roleLabel}>Host</Text>
      </View>

      {/* Video views */}
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContainer}>
        {isJoined && isHost ? (
          <React.Fragment key={localUid}>
            <Text style={styles.uidLabel}>Local user uid: {localUid}</Text>
            <RtcSurfaceView
              canvas={{ uid: localUid, sourceType: VideoSourceType.VideoSourceCamera }}
              style={styles.videoView}
            />
          </React.Fragment>
        ) : (
          <Text style={styles.uidLabel}>{isJoined ? '' : 'Join a channel'}</Text>
        )}

        {isJoined && remoteUid !== 0 ? (
          <React.Fragment key={remoteUid}>
            <Text style={styles.uidLabel}>Remote user uid: {remoteUid}</Text>
            <RtcSurfaceView
              canvas={{ uid: remoteUid, sourceType: VideoSourceType.VideoSourceCamera }}
              style={styles.videoView}
            />
          </React.Fragment>
        ) : (
          <Text style={styles.uidLabel}>
            {isJoined && !isHost ? 'Waiting for remote user to join' : ''}
          </Text>
        )}

        <Text style={styles.info}>{message}</Text>
      </ScrollView>
    </SafeAreaView>
  );
};

// Define user interface styles
const styles = StyleSheet.create({
  main:            { flex: 1, alignItems: 'center', backgroundColor: '#0f172a' },
  head:            { fontSize: 22, fontWeight: 'bold', color: '#60a5fa', marginTop: 20, marginBottom: 12 },
  inputRow:        { width: '90%', marginBottom: 12 },
  input:           { borderWidth: 1, borderColor: '#334155', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10, color: '#f8fafc', backgroundColor: '#1e293b', fontSize: 15 },
  btnContainer:    { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: 12, gap: 12 },
  button:          { paddingHorizontal: 24, paddingVertical: 10, borderRadius: 8, backgroundColor: '#3b82f6' },
  buttonDanger:    { backgroundColor: '#ef4444' },
  buttonDisabled:  { opacity: 0.4 },
  buttonText:      { color: '#fff', fontWeight: '600', fontSize: 15 },
  roleLabel:       { color: '#94a3b8', fontSize: 14, marginHorizontal: 6 },
  scroll:          { flex: 1, width: '100%', backgroundColor: '#1e293b' },
  scrollContainer: { alignItems: 'center', paddingVertical: 12 },
  videoView:       { width: '92%', height: 220, borderRadius: 10, marginVertical: 8, backgroundColor: '#000' },
  uidLabel:        { color: '#94a3b8', fontSize: 13, marginTop: 8 },
  info:            { backgroundColor: '#1e3a5f', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, color: '#93c5fd', marginTop: 12, fontSize: 13 },
});

const getPermission = async () => {
  if (Platform.OS === 'android') {
    await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      PermissionsAndroid.PERMISSIONS.CAMERA,
    ]);
  }
};

export default App;
