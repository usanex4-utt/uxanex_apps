import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { api } from "../../api/client";

const PERIODS = [
  { key: "hour", label: "Last Hour" },
  { key: "24_hours", label: "Last 24 Hours" },
  { key: "weekly", label: "Weekly" },
  { key: "monthly", label: "Monthly" },
  { key: "6_months", label: "6 Months" },
  { key: "total", label: "Total" },
];

const METRICS = [
  { key: "views", label: "Views", icon: "eye-outline" },
  { key: "likes", label: "Likes", icon: "heart-outline" },
  { key: "comments", label: "Comments", icon: "chatbubble-outline" },
  { key: "interested", label: "Interested", icon: "thumbs-up-outline" },
  { key: "not_interested", label: "Not Interested", icon: "thumbs-down-outline" },
];

const COLORS = {
  bg: "#05070b",
  card: "#0c121c",
  border: "#172335",
  blue: "#247cff",
  white: "#ffffff",
  muted: "#8492a6",
  activeBg: "#142b4b",
};

const EMPTY = {
  summary: {
    total_watch_time_seconds: 0,
    views: 0,
    likes: 0,
    comments: 0,
    interested: 0,
    not_interested: 0,
  },
  graph: { labels: [], values: [] },
};

const PAD = { left: 40, right: 10, top: 12, bottom: 10 };

const formatNumber = (v) => Number(v || 0).toLocaleString("en-IN");

// Short form so Y-axis labels never overflow
function formatShort(v) {
  const short = (n) => Number(n.toFixed(1)).toString();
  if (v >= 1e7) return `${short(v / 1e7)}Cr`;
  if (v >= 1e5) return `${short(v / 1e5)}L`;
  if (v >= 1e3) return `${short(v / 1e3)}K`;
  return String(Math.round(v));
}

function formatWatchTime(seconds) {
  const total = Math.floor(Number(seconds || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${s}s`;
  return `${s}s`;
}

function formatLabel(value, period) {
  if (!value) return "";
  // iOS cannot reliably parse "YYYY-MM-DD HH:mm:ss", so add the "T"
  const safe =
    typeof value === "string"
      ? value.replace(/^(\d{4}-\d{2}-\d{2}) /, "$1T")
      : value;
  const date = new Date(safe);
  if (Number.isNaN(date.getTime())) return String(value);

  if (period === "hour") {
    return date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  }
  if (period === "24_hours") {
    return date.toLocaleTimeString("en-IN", { hour: "2-digit" });
  }
  if (period === "6_months" || period === "total") {
    return date.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
  }
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function LineChart({ values, labels, period, height }) {
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState(null);

  const count = values.length;
  const usableW = Math.max(0, width - PAD.left - PAD.right);
  const usableH = height - PAD.top - PAD.bottom;
  // Multiple of 3 keeps the four Y labels unique whole numbers
  const maxValue = Math.max(3, Math.ceil(Math.max(0, ...values) / 3) * 3);
  const step = count > 1 ? usableW / (count - 1) : usableW;

  const points = values.map((value, i) => ({
    value,
    x: PAD.left + (count <= 1 ? usableW / 2 : i * step),
    y: PAD.top + usableH - (value / maxValue) * usableH,
  }));

  const xIndexes = [
    ...new Set([0, 0.33, 0.67, 1].map((f) => Math.round((count - 1) * f))),
  ];
  const point = selected !== null ? points[selected] : null;
  const dotSize = count > 20 ? 7 : 11;

  return (
    <View>
      <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && (
          <>
            {[0, 1, 2, 3].map((line) => {
              const y = PAD.top + (usableH / 3) * line;
              return (
                <React.Fragment key={line}>
                  <View
                    style={[styles.gridLine, { top: y, left: PAD.left, right: PAD.right }]}
                  />
                  <Text allowFontScaling={false} style={[styles.axisText, { top: y - 6 }]}>
                    {formatShort((maxValue * (3 - line)) / 3)}
                  </Text>
                </React.Fragment>
              );
            })}

            {/* Each line is centred on its midpoint, so rotation is exact */}
            {points.slice(0, -1).map((p, i) => {
              const next = points[i + 1];
              const dx = next.x - p.x;
              const dy = next.y - p.y;
              const length = Math.hypot(dx, dy);
              return (
                <View
                  key={`line-${i}`}
                  style={[
                    styles.line,
                    {
                      width: length,
                      left: (p.x + next.x) / 2 - length / 2,
                      top: (p.y + next.y) / 2 - 1,
                      transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
                    },
                  ]}
                />
              );
            })}

            {points.map((p, i) => {
              const size = selected === i ? 15 : dotSize;
              return (
                <View
                  key={`dot-${i}`}
                  style={[
                    styles.dot,
                    {
                      width: size,
                      height: size,
                      borderRadius: size / 2,
                      left: p.x - size / 2,
                      top: p.y - size / 2,
                    },
                    selected === i && { backgroundColor: COLORS.white },
                  ]}
                />
              );
            })}

            {/* Full-height touch columns: much easier to tap than tiny dots */}
            {points.map((p, i) => (
              <Pressable
                key={`hit-${i}`}
                accessibilityLabel={`${formatLabel(labels[i], period)}: ${p.value}`}
                onPress={() => setSelected(selected === i ? null : i)}
                style={[styles.hit, { left: p.x - step / 2, width: step }]}
              />
            ))}

            {point && (
              <View
                pointerEvents="none"
                style={[
                  styles.tooltip,
                  {
                    left: Math.max(PAD.left, Math.min(point.x - 50, width - 100)),
                    top: point.y > 55 ? point.y - 52 : point.y + 12,
                  },
                ]}
              >
                <Text style={styles.tooltipValue}>{formatNumber(point.value)}</Text>
                <Text style={styles.tooltipLabel}>
                  {formatLabel(labels[selected], period)}
                </Text>
              </View>
            )}
          </>
        )}
      </View>

      <View style={styles.xAxis}>
        {width > 0 &&
          xIndexes.map((i) => (
            <Text
              key={i}
              allowFontScaling={false}
              numberOfLines={1}
              style={[
                styles.xLabel,
                { left: Math.max(0, Math.min(points[i].x - 28, width - 56)) },
              ]}
            >
              {formatLabel(labels[i], period)}
            </Text>
          ))}
      </View>
    </View>
  );
}

export default function ReelAnalysisScreen({ navigation }) {
  const [period, setPeriod] = useState("24_hours");
  const [metric, setMetric] = useState("views");
  const [data, setData] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestId = useRef(0);

  const { width, height } = useWindowDimensions();
  const compact = width < 380; // iPhone SE and mini
  const gutter = compact ? 12 : 16;
  const chartHeight = Math.round(Math.min(240, Math.max(160, height * 0.23)));

  const loadAnalytics = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError("");

    try {
      const result = await api(`/api/reels/analytics?period=${period}&metric=${metric}`);
      if (id !== requestId.current) return; // ignore outdated responses
      if (!result?.success) throw new Error("Analytics data could not be loaded.");

      setData({
        summary: { ...EMPTY.summary, ...(result.summary || {}) },
        graph: {
          labels: result.graph?.labels || [],
          values: (result.graph?.values || []).map((v) => Number(v) || 0),
        },
      });
    } catch (e) {
      if (id === requestId.current) setError(e.message || "Something went wrong.");
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [period, metric]);

  useEffect(() => {
    loadAnalytics();
    return () => {
      requestId.current += 1;
    };
  }, [loadAnalytics]);

  const { summary, graph } = data;
  const hasData = graph.values.some((v) => v > 0);
  const metricLabel = METRICS.find((m) => m.key === metric).label;
  const periodLabel = PERIODS.find((p) => p.key === period).label;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={[styles.header, { paddingHorizontal: gutter }]}>
        <Pressable
          onPress={() => navigation.canGoBack() && navigation.goBack()}
          style={styles.back}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={23} color={COLORS.white} />
        </Pressable>
        <Text style={styles.headerTitle} maxFontSizeMultiplier={1.2}>
          Reel Analysis
        </Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { padding: gutter }]}
      >
        <View style={styles.watchCard}>
          <View style={styles.watchIcon}>
            <Ionicons name="time-outline" size={25} color={COLORS.blue} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.muted}>Total Watch Time</Text>
            <Text style={styles.watchValue} numberOfLines={1} adjustsFontSizeToFit>
              {formatWatchTime(summary.total_watch_time_seconds)}
            </Text>
            <Text style={styles.hint}>Selected period</Text>
          </View>
        </View>

        <Text style={styles.section}>Select Period</Text>
        <View style={styles.periodGrid}>
          {PERIODS.map((item) => {
            const active = period === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setPeriod(item.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.periodButton, active && styles.activePeriod]}
              >
                <Text
                  style={[styles.periodText, active && { color: COLORS.white }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.section}>Performance Overview</Text>
        <View style={styles.metricGrid}>
          {METRICS.map((item) => {
            const active = metric === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setMetric(item.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  styles.metricCard,
                  active && styles.activeMetric,
                ]}
              >
                <Ionicons
                  name={item.icon}
                  size={21}
                  color={active ? COLORS.blue : COLORS.muted}
                />
                <Text style={styles.metricLabel} numberOfLines={1} adjustsFontSizeToFit>
                  {item.label}
                </Text>
                <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit>
                  {formatNumber(summary[item.key])}
                </Text>
                {active && <View style={styles.indicator} />}
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.chartCard, { padding: compact ? 12 : 15 }]}>
          <View style={styles.chartHeading}>
            <View style={{ flex: 1 }}>
              <Text style={styles.chartTitle}>{metricLabel}</Text>
              <Text style={styles.hint}>{periodLabel}</Text>
            </View>
            <Text style={styles.chartTotal}>{formatNumber(summary[metric])}</Text>
          </View>

          {loading ? (
            <View style={[styles.stateBox, { minHeight: chartHeight }]}>
              <ActivityIndicator size="large" color={COLORS.blue} />
              <Text style={styles.stateText}>Loading analytics...</Text>
            </View>
          ) : error ? (
            <View style={[styles.stateBox, { minHeight: chartHeight }]}>
              <Ionicons name="alert-circle-outline" size={30} color="#ff6464" />
              <Text style={styles.stateText}>{error}</Text>
              <Pressable onPress={loadAnalytics} style={styles.retry}>
                <Text style={styles.retryText}>Try Again</Text>
              </Pressable>
            </View>
          ) : !hasData ? (
            <View style={[styles.stateBox, { minHeight: chartHeight }]}>
              <Ionicons name="analytics-outline" size={34} color={COLORS.muted} />
              <Text style={styles.stateText}>No data for this period</Text>
              <Text style={[styles.hint, { textAlign: "center" }]}>
                Your analytics will appear here when activity is recorded.
              </Text>
            </View>
          ) : (
            <>
              <LineChart
                key={`${period}-${metric}`}
                values={graph.values}
                labels={graph.labels}
                period={period}
                height={chartHeight}
              />
              <Text style={[styles.hint, styles.tapHint]}>
                Tap the graph to see exact counts.
              </Text>
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const card = {
  backgroundColor: COLORS.card,
  borderWidth: 1,
  borderColor: COLORS.border,
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  back: { width: 44, height: 44, justifyContent: "center" },
  headerTitle: { color: COLORS.white, fontSize: 19, fontWeight: "700" },
  content: { width: "100%", maxWidth: 600, alignSelf: "center", paddingBottom: 45 },
  watchCard: {
    ...card,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 17,
    padding: 16,
    marginBottom: 24,
  },
  watchIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.activeBg,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  muted: { color: COLORS.muted, fontSize: 13 },
  hint: { color: COLORS.muted, fontSize: 11, marginTop: 4 },
  watchValue: { color: COLORS.white, fontSize: 25, fontWeight: "800", marginTop: 3 },
  section: { color: COLORS.white, fontSize: 16, fontWeight: "700", marginBottom: 12 },
  periodGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  periodButton: {
    ...card,
    width: "31.5%",
    minHeight: 44,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 9,
    paddingHorizontal: 5,
  },
  activePeriod: { backgroundColor: COLORS.activeBg, borderColor: COLORS.blue },
  periodText: { color: COLORS.muted, fontSize: 12, fontWeight: "600" },
  metricGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  metricCard: {
    ...card,
    width: "48.5%", // same size for all cards, including the 5th
    minHeight: 112,
    padding: 12,
    marginBottom: 10,
    borderRadius: 13,
    justifyContent: "space-between",
    overflow: "hidden",
  },
  activeMetric: { borderColor: COLORS.blue, backgroundColor: "#101e32" },
  metricLabel: { color: COLORS.muted, fontSize: 11, fontWeight: "600", marginTop: 8 },
  metricValue: { color: COLORS.white, fontSize: 20, fontWeight: "800", marginTop: 6 },
  indicator: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
    backgroundColor: COLORS.blue,
  },
  chartCard: { ...card, marginTop: 10, borderRadius: 17 },
  chartHeading: { flexDirection: "row", alignItems: "center", marginBottom: 18 },
  chartTitle: { color: COLORS.white, fontSize: 16, fontWeight: "700" },
  chartTotal: { color: COLORS.blue, fontSize: 21, fontWeight: "800" },
  gridLine: { position: "absolute", height: 1, backgroundColor: "#1c2939" },
  axisText: { position: "absolute", left: 0, width: 36, color: COLORS.muted, fontSize: 9 },
  line: { position: "absolute", height: 2, backgroundColor: COLORS.blue },
  dot: {
    position: "absolute",
    backgroundColor: COLORS.blue,
    borderWidth: 2,
    borderColor: "#dceaff",
  },
  hit: { position: "absolute", top: 0, bottom: 0 },
  tooltip: {
    position: "absolute",
    width: 100,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.blue,
    backgroundColor: "#18365c",
    alignItems: "center",
  },
  tooltipValue: { color: COLORS.white, fontSize: 13, fontWeight: "800" },
  tooltipLabel: { color: "#c5d8f3", fontSize: 9, marginTop: 2 },
  xAxis: { height: 16, marginTop: 6 },
  xLabel: {
    position: "absolute",
    width: 56,
    textAlign: "center",
    color: COLORS.muted,
    fontSize: 9,
  },
  tapHint: { textAlign: "center", marginTop: 12 },
  stateBox: { alignItems: "center", justifyContent: "center", padding: 15 },
  stateText: { color: COLORS.white, fontSize: 13, marginTop: 12, textAlign: "center" },
  retry: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 20,
    borderRadius: 9,
    marginTop: 13,
    backgroundColor: COLORS.blue,
  },
  retryText: { color: COLORS.white, fontWeight: "700" },
});