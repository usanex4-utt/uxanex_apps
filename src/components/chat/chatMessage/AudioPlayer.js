import { useState, useEffect, useRef } from "react";
import { Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Audio } from "expo-av";

// =====================================================
// AUDIO PLAYER
// =====================================================
export const AudioPlayer = ({ uri, isMine }) => {
  const soundRef = useRef(null);
  const mountedRef = useRef(true);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      const sound = soundRef.current;
      soundRef.current = null;

      if (sound) {
        sound.unloadAsync().catch(() => {});
      }
    };
  }, []);

  const togglePlayback = async () => {
    if (isLoading || !uri) return;

    setIsLoading(true);

    try {
      if (!soundRef.current) {
        const { sound } = await Audio.Sound.createAsync({ uri }, { shouldPlay: true }, (status) => {
          if (status.isLoaded && mountedRef.current) {
            setIsPlaying(status.isPlaying);
          }
        });

        if (!mountedRef.current) {
          await sound.unloadAsync().catch(() => {});
          return;
        }

        soundRef.current = sound;
      } else {
        const status = await soundRef.current.getStatusAsync();

        if (!status.isLoaded) return;

        if (status.isPlaying) {
          await soundRef.current.pauseAsync();
        } else {
          if (status.didJustFinish) {
            await soundRef.current.setPositionAsync(0);
          }

          await soundRef.current.playAsync();
        }
      }
    } catch (error) {
      console.warn("Audio playback failed:", error);
    } finally {
      if (mountedRef.current) {
        setIsLoading(false);
      }
    }
  };

  return (
    <Pressable
      onPress={togglePlayback}
      className="flex-row items-center mb-1.5 pr-4 py-3 pl-3 rounded-xl active:opacity-70"
      style={{
        backgroundColor: isMine ? "#424242" : "#292929",
      }}
    >
      <Ionicons
        name={isLoading ? "hourglass-outline" : isPlaying ? "pause-circle" : "play-circle"}
        size={30}
        color="#FFFFFF"
      />

      <Text className="text-white text-[13px] font-semibold ml-2">
        {isLoading ? "Loading..." : isPlaying ? "Pause audio" : "Play audio"}
      </Text>
    </Pressable>
  );
};
