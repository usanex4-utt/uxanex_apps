import { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Modal,
  Pressable,
  ScrollView,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { api } from "../../api/client";
import {
  PERIODS,
  METRICS,
  COLORS,
  EMPTY,
  formatNumber,
  formatWatchTime,
} from "./reelAnalysisScreen/helpers";
import { LineChart } from "./reelAnalysisScreen/LineChart";
import { styles } from "./reelAnalysisScreen/styles";

export default function ReelAnalysisScreen({ navigation }) {
  const [period, setPeriod] = useState("24_hours");
  const [metric, setMetric] = useState("views");
  const [data, setData] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [periodPopup, setPeriodPopup] = useState(false);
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
          Analysis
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

        <View style={styles.periodHeading}>
          <Text style={styles.section}>Summary</Text>
          <Pressable
            onPress={() => setPeriodPopup(true)}
            style={styles.periodTrigger}
            accessibilityRole="button"
            accessibilityLabel={`Selected period: ${periodLabel}. Change period`}
          >
            <Text style={styles.periodTriggerText} numberOfLines={1}>{periodLabel}</Text>
            <Ionicons name="chevron-down" size={14} color="#858592" />
          </Pressable>
        </View>

        <Modal
          visible={periodPopup}
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => setPeriodPopup(false)}
        >
          <Pressable style={styles.periodOverlay} onPress={() => setPeriodPopup(false)}>
            <Pressable
              style={[styles.periodPopup, { top: 112, right: gutter, width: Math.min(width * 0.48, 205) }]}
              onPress={() => {}}
            >
              <View style={styles.periodPopupHeader}>
                <Text style={styles.periodPopupTitle}>Time range</Text>
                <Pressable onPress={() => setPeriodPopup(false)} hitSlop={10}>
                  <Ionicons name="close" size={16} color="#777985" />
                </Pressable>
              </View>
              {PERIODS.map((item) => {
                const active = period === item.key;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => { setPeriod(item.key); setPeriodPopup(false); }}
                    style={styles.periodPopupOption}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.periodPopupText, active && styles.periodPopupSelected]}>{item.label}</Text>
                    {active && <Ionicons name="checkmark" size={14} color="#C65BEA" />}
                  </Pressable>
                );
              })}
            </Pressable>
          </Pressable>
        </Modal>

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
                style={[styles.metricCard, active && styles.activeMetric]}
              >
                <Ionicons name={item.icon} size={21} color={active ? COLORS.blue : COLORS.muted} />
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
              <Text style={[styles.hint, styles.tapHint]}>Tap the graph to see exact counts.</Text>
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

