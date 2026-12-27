import { View, ActivityIndicator } from "react-native";
import { WebImg } from "./helpers";

export function renderWebImageBody({ uri, setImgLoading, setFailedUrl, setImgError, imgLoading }) {
  return (
    <View
      style={{
        flex: 1,
        width: "100%",
        height: "100%",
        position: "relative",
      }}
    >
      <WebImg
        src={uri}
        onLoad={() => setImgLoading(false)}
        onErr={(_, src) => {
          setFailedUrl(src);
          setImgError(true);
          setImgLoading(false);
        }}
      />

      {imgLoading && (
        <View
          className="absolute inset-0 items-center justify-center bg-black/60"
          style={{
            pointerEvents: "none",
          }}
        >
          <ActivityIndicator color="#fff" size="large" />
        </View>
      )}
    </View>
  );
}
