import { useEffect, useState } from "react";
import { View, Text } from "react-native";

// ==================================================
// COUNTDOWN BODY
// ==================================================
export const CountdownBody = ({ current }) => {
  const [left, setLeft] = useState("");
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const target = new Date(current.metadata?.target_date || Date.now()).getTime();

    const tick = () => {
      if (!Number.isFinite(target)) {
        setLeft("Invalid date");
        setStarted(false);
        return;
      }

      const ms = Math.max(0, target - Date.now());

      if (ms <= 0) {
        setLeft("0d 00h 00m 00s");
        setStarted(true);
        return;
      }

      const d = Math.floor(ms / 86400000);
      const h = Math.floor((ms % 86400000) / 3600000);
      const m = Math.floor((ms % 3600000) / 60000);
      const s = Math.floor((ms % 60000) / 1000);

      setLeft(
        `${d}d ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`,
      );
      setStarted(false);
    };

    tick();

    const t = setInterval(tick, 1000);

    return () => clearInterval(t);
  }, [current.metadata?.target_date]);

  return (
    <View className="items-center justify-center px-6 flex-1">
      <Text className="text-white/80 text-[14px] font-semibold mb-3">
        {current.metadata?.title || "Countdown"}
      </Text>

      <Text
        className="text-white text-[34px] font-extrabold text-center"
        style={{ letterSpacing: 1 }}
      >
        {started ? "Event Started" : left}
      </Text>
    </View>
  );
};
