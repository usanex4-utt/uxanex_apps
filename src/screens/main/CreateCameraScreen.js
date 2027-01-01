import { useMemo } from "react";
import { useIsFocused } from "@react-navigation/native";
import CameraScreen from "./CameraScreen";

// Full-screen swipe camera, opened by the "+" button on Reels and Posts.
export default function CreateCameraScreen({ navigation, route }) {
  const isFocused = useIsFocused();
  const mode = route.params?.mode || "post";
  const openRequest = useMemo(() => ({ mode }), [mode]);

  // isActive turns the camera off while another screen is on top.
  return <CameraScreen navigation={navigation} isActive={isFocused} openRequest={openRequest} />;
}
