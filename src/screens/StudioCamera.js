import { useEffect, useRef, useState } from 'react';
import { View, Text, Image, Pressable, StyleSheet } from 'react-native';
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { useAudioPlayer } from 'expo-audio';
import { useVideoPlayer, VideoView } from 'expo-video';

const MODES = ['POST', 'MOMENT', 'REEL'];

const Btn = ({ label, onPress, style }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={[s.btn, style]}>
    <Text style={s.text}>{label}</Text>
  </Pressable>
);

function VideoPreview({ uri, muted }) {
  const player = useVideoPlayer(uri, (p) => { p.loop = true; p.play(); });
  useEffect(() => { player.muted = muted; }, [player, muted]);
  return <VideoView player={player} style={s.fill} contentFit="contain" />;
}

function Preview({ item, onShare, onClose }) {
  const audio = useAudioPlayer(item.music?.uri ?? null);
  const [status, setStatus] = useState('');
  useEffect(() => {
    if (item.music) { audio.loop = true; audio.play(); }
  }, [audio, item.music]);

  const share = async () => {
    if (!onShare) return setStatus('Upload abhi juda nahi hai');
    try {
      setStatus('Share ho raha hai…');
      await onShare(item);
      setStatus('Share ho gaya');
      if (item.music) audio.play();
    } catch {
      setStatus('Share nahi hua, dobara try karo');
    }
  };

  return (
    <View style={s.screen}>
      {item.isVideo
        ? <VideoPreview uri={item.uri} muted={!!item.music} />
        : <Image source={{ uri: item.uri }} style={s.fill} resizeMode="contain" />}
      <Text style={[s.text, s.center]}>{status}</Text>
      <View style={s.row}>
        <Btn label="Band karo" onPress={onClose} />
        <Btn label={`${item.type} share karo`} onPress={share} style={s.blue} />
      </View>
    </View>
  );
}

export default function StudioCamera({ onShare, onExit }) {
  const camera = useRef(null);
  const [camPerm, askCam] = useCameraPermissions();
  const [micPerm, askMic] = useMicrophonePermissions();
  const [mode, setMode] = useState('POST');
  const [facing, setFacing] = useState('back');
  const [music, setMusic] = useState(null);
  const [media, setMedia] = useState(null);
  const [recording, setRecording] = useState(false);

  if (!camPerm?.granted || !micPerm?.granted) {
    return (
      <View style={[s.screen, s.middle]}>
        <Btn label="Camera aur mic allow karo" onPress={async () => { await askCam(); await askMic(); }} />
      </View>
    );
  }
  if (media) {
    return <Preview item={{ ...media, music, type: mode }} onShare={onShare} onClose={() => setMedia(null)} />;
  }

  const capture = async () => {
    if (mode !== 'REEL') {
      const photo = await camera.current?.takePictureAsync();
      if (photo) setMedia({ uri: photo.uri, isVideo: false });
      return;
    }
    if (recording) return camera.current?.stopRecording();
    setRecording(true);
    try {
      const video = await camera.current?.recordAsync({ maxDuration: 60 });
      if (video) setMedia({ uri: video.uri, isVideo: true });
    } finally {
      setRecording(false);
    }
  };

  const gallery = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: mode === 'REEL' ? ['videos'] : ['images', 'videos'],
    });
    if (!res.canceled) {
      const a = res.assets[0];
      setMedia({ uri: a.uri, isVideo: a.type === 'video' });
    }
  };

  const pickMusic = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: 'audio/*' });
    if (!res.canceled) setMusic(res.assets[0]);
  };

  return (
    <View style={s.screen}>
      <CameraView ref={camera} style={s.fill} facing={facing} mode={mode === 'REEL' ? 'video' : 'picture'} />
      <View style={s.row}>
        {onExit && <Btn label="✕" onPress={onExit} />}
        <Btn label={music ? `♫ ${music.name.slice(0, 20)}` : '♫ Add audio'} onPress={pickMusic} />
      </View>
      <View style={s.row}>
        <Btn label="Gallery" onPress={gallery} />
        <Pressable accessibilityLabel="Capture" onPress={capture} style={[s.shutter, recording && s.rec]} />
        <Btn label="Flip" onPress={() => !recording && setFacing(facing === 'back' ? 'front' : 'back')} />
      </View>
      <View style={s.row}>
        {MODES.map((m) => (
          <Btn key={m} label={m} onPress={() => !recording && setMode(m)} style={m === mode && s.blue} />
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#05070a', paddingVertical: 24 },
  middle: { justifyContent: 'center', alignItems: 'center' },
  fill: { flex: 1 },
  row: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12, padding: 8 },
  btn: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: '#1c1e23', justifyContent: 'center' },
  blue: { backgroundColor: '#1e88ff' },
  text: { color: '#fff', fontWeight: '700' },
  center: { textAlign: 'center', padding: 4 },
  shutter: { width: 76, height: 76, borderRadius: 38, backgroundColor: '#fff', borderWidth: 5, borderColor: '#888' },
  rec: { backgroundColor: '#ef4444' },
});
