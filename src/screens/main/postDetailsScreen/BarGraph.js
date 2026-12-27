import { View, Text, ScrollView } from "react-native";
import { styles } from "./styles";

export function BarGraph({ points = [] }) {
  const maxValue = Math.max(1, ...points.map((p) => Number(p.value) || 0));
  const axisMax = Math.ceil(maxValue / 4) * 4 || 4;
  const ticks = [axisMax, axisMax * 0.75, axisMax * 0.5, axisMax * 0.25, 0];
  if (!points.length) return <Text style={styles.empty}>No recorded activity in this period.</Text>;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chartScroll}
    >
      <View style={styles.chart}>
        <View style={styles.chartAxis}>
          {ticks.map((tick, i) => (
            <Text key={i} style={[styles.axisValue, { bottom: 24 + i * 34 - 6 }]}>
              {Math.round(tick).toLocaleString("en-IN")}
            </Text>
          ))}
        </View>
        {[0, 1, 2, 3, 4].map((i) => (
          <View key={i} style={[styles.gridLine, { bottom: 24 + i * 34 }]} />
        ))}
        {points.map((point, index) => {
          const value = Number(point.value) || 0;
          const rawDate = String(point.date || "");
          const date =
            rawDate.length >= 10
              ? new Date(rawDate + "T00:00:00").toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                })
              : rawDate;
          return (
            <View key={point.date || index} style={styles.barColumn}>
              <Text style={styles.barValue}>{value.toLocaleString("en-IN")}</Text>
              <View style={[styles.bar, { height: Math.max(3, (136 * value) / axisMax) }]} />
              <Text style={styles.barLabel}>{date}</Text>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}
