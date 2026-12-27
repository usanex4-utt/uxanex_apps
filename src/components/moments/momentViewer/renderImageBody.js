import { View, Image, ActivityIndicator } from "react-native";

export function renderImageBody({ uri, setImgLoading, setFailedUrl, setImgError, imgLoading }) {
  return (
    <View
      style={{
        flex: 1,
        width: "100%",
        height: "100%",
      }}
    >
      <Image
        source={{ uri }}
        style={{
          width: "100%",
          height: "100%",
        }}
        resizeMode="contain"
        onLoadStart={() => setImgLoading(true)}
        onLoadEnd={() => setImgLoading(false)}
        onError={() => {
          setFailedUrl(uri);
          setImgError(true);
          setImgLoading(false);
        }}
      />

      {imgLoading && (
        <View
          className="absolute inset-0 items-center justify-center bg-black/50"
          style={{
            pointerEvents: "none",
          }}
        >
          <ActivityIndicator color="#fff" />
        </View>
      )}
    </View>
  );
}
