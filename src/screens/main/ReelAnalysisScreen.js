import { useCallback, useEffect, useRef, useState } from "react";
import {
  View, Text, Pressable, ScrollView, ActivityIndicator, useWindowDimensions,
  Share, Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../api/client";
import {
  PERIODS, METRICS, COLORS, EMPTY, formatNumber, formatWatchTime,
} from "./reelAnalysisScreen/helpers";
import { LineChart } from "./reelAnalysisScreen/LineChart";
import { styles } from "./reelAnalysisScreen/styles";
import LocationStats from "../../components/reels/LocationStats";

const TABS = ["Home", "Performance", "Content", "Audience"];
const TOOL_ITEMS = [
  { title: "Account Status", icon: "checkmark-circle", color: "#24c76a" },
  { title: "Ad tools", icon: "trending-up", color: "#e6eaf0" },
  { title: "Monetization", icon: "cash-outline", color: "#e6eaf0" },
  { title: "Monthly recap", icon: "time-outline", color: "#e6eaf0" },
  { title: "Competitive insights", icon: "analytics-outline", color: "#67b7ff" },
  { title: "Scheduled content", icon: "calendar-outline", color: "#e6eaf0" },
];

export default function ReelAnalysisScreen({ navigation }) {
  const [period, setPeriod] = useState("24_hours");
  const [metric, setMetric] = useState("views");
  const [tab, setTab] = useState("Home");
  const [periodOpen, setPeriodOpen] = useState(false);
  const [data, setData] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestId = useRef(0);
  const { width, height } = useWindowDimensions();
  const compact = width < 380;
  const gutter = compact ? 16 : 20;
  const chartHeight = Math.round(Math.min(240, Math.max(160, height * 0.23)));

  const loadAnalytics = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const result = await api(`/api/reels/analytics?period=${period}&metric=${metric}`);
      if (id !== requestId.current) return;
      if (!result?.success) throw new Error("Analytics data could not be loaded.");
      setData({
        summary: { ...EMPTY.summary, ...(result.summary || {}) },
        graph: { labels: result.graph?.labels || [], values: (result.graph?.values || []).map(v => Number(v) || 0) },
      });
    } catch (e) {
      if (id === requestId.current) setError(e.message || "Something went wrong.");
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [period, metric]);

  useEffect(() => {
    loadAnalytics();
    return () => { requestId.current += 1; };
  }, [loadAnalytics]);

  const { summary, graph } = data;
  const hasData = graph.values.some(v => v > 0);
  const metricLabel = METRICS.find(m => m.key === metric)?.label || "Views";
  const periodLabel = PERIODS.find(p => p.key === period)?.label || "Last 24 Hours";

  const shareDashboard = async () => {
    try {
      await Share.share({ message: `My UtaNexa Reel analytics: ${formatNumber(summary.views)} views, ${formatNumber(summary.likes)} likes.` });
    } catch (e) {}
  };

  const showToolInfo = (title) => {
    Alert.alert(title, "This dashboard tool will be available here soon.");
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={[styles.header, { paddingHorizontal: gutter }]}>
        <Pressable onPress={() => navigation.canGoBack() && navigation.goBack()} style={styles.back} hitSlop={8}>
          <Ionicons name="arrow-back" size={27} color={COLORS.white} />
        </Pressable>
        <Text style={styles.headerTitle}>Analysis</Text>
        <View style={styles.headerActions}>
          <Pressable onPress={shareDashboard} hitSlop={8} style={styles.headerAction}>
            <Ionicons name="share-outline" size={27} color={COLORS.white} />
          </Pressable>
          <Pressable onPress={() => Alert.alert("Your dashboard", "Your Reel performance and audience insights.")} hitSlop={8} style={styles.headerAction}>
            <Ionicons name="information-circle-outline" size={29} color={COLORS.white} />
          </Pressable>
        </View>
      </View>

      <View style={styles.tabs}>
        {TABS.map(item => {
          const active = tab === item;
          return (
            <Pressable key={item} onPress={() => setTab(item)} style={styles.tabItem}>
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{item}</Text>
              {active && <View style={styles.tabUnderline} />}
            </Pressable>
          );
        })}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingHorizontal: gutter }]}>
        <View style={styles.sectionHeading}>
          <Text style={styles.section}>Summary</Text>
          <Pressable onPress={() => setPeriodOpen(v => !v)} style={styles.periodSelect}>
            <Text style={styles.periodSelectText}>{periodLabel}</Text>
            <Ionicons name={periodOpen ? "chevron-up" : "chevron-down"} size={18} color={COLORS.muted} />
          </Pressable>
        </View>

        {periodOpen && (
          <View style={styles.periodMenu}>
            {PERIODS.map(item => (
              <Pressable key={item.key} onPress={() => { setPeriod(item.key); setPeriodOpen(false); }} style={styles.periodMenuItem}>
                <Text style={[styles.periodMenuText, period === item.key && styles.periodMenuTextActive]}>{item.label}</Text>
                {period === item.key && <Ionicons name="checkmark" size={17} color="#fff" />}
              </Pressable>
            ))}
          </View>
        )}

        <View style={styles.summaryGrid}>
          <View style={styles.viewsCard}>
            <Text style={styles.summaryLabel}>Views</Text>
            <Text style={styles.summaryValue}>{loading ? "—" : formatNumber(summary.views)}</Text>
            <Text style={styles.growthText}>Reel views</Text>
            <View style={[styles.miniChartWrap, { height: chartHeight - 20 }]}>
              {loading ? <ActivityIndicator color="#d946ef" /> : error ? (
                <Text style={styles.stateText}>Could not load graph</Text>
              ) : hasData ? (
                <LineChart key={`home-${period}-${metric}`} values={graph.values} labels={graph.labels} period={period} height={chartHeight - 20} />
              ) : <Text style={styles.stateText}>No views yet</Text>}
            </View>
            <View style={styles.dateRow}>
              <Text style={styles.dateText}>{graph.labels[0] || "Start"}</Text>
              <Text style={styles.dateText}>{graph.labels[graph.labels.length - 1] || "Today"}</Text>
            </View>
          </View>

          <View style={styles.sideSummary}>
            <View style={styles.smallSummaryCard}>
              <Text style={styles.summaryLabel}>Likes</Text>
              <Text style={styles.summaryValue}>{loading ? "—" : formatNumber(summary.likes)}</Text>
              <Text style={styles.smallHint}>Total likes</Text>
            </View>
            <View style={styles.smallSummaryCard}>
              <Text style={styles.summaryLabel}>Watch time</Text>
              <Text style={[styles.summaryValue, styles.watchSummaryValue]}>{loading ? "—" : formatWatchTime(summary.total_watch_time_seconds)}</Text>
              <Text style={styles.smallHint}>Total watch time</Text>
            </View>
          </View>
        </View>

        {tab !== "Home" && (
          <View style={styles.detailPanel}>
            <Text style={styles.section}>{tab} overview</Text>
            <View style={styles.metricGrid}>
              {METRICS.map(item => (
                <Pressable key={item.key} onPress={() => setMetric(item.key)} style={[styles.metricCard, metric === item.key && styles.activeMetric]}>
                  <Ionicons name={item.icon} size={20} color={metric === item.key ? "#d946ef" : COLORS.muted} />
                  <Text style={styles.metricLabel}>{item.label}</Text>
                  <Text style={styles.metricValue}>{loading ? "—" : formatNumber(summary[item.key])}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.chartCard}>
              <View style={styles.chartHeading}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.chartTitle}>{metricLabel}</Text>
                  <Text style={styles.hint}>{periodLabel}</Text>
                </View>
                <Text style={styles.chartTotal}>{formatNumber(summary[metric])}</Text>
              </View>
              {loading ? <View style={[styles.stateBox, { minHeight: chartHeight }]}><ActivityIndicator color="#d946ef" /></View> :
                error ? <View style={styles.stateBox}><Text style={styles.stateText}>{error}</Text><Pressable onPress={loadAnalytics} style={styles.retry}><Text style={styles.retryText}>Try Again</Text></Pressable></View> :
                hasData ? <LineChart key={`detail-${period}-${metric}`} values={graph.values} labels={graph.labels} period={period} height={chartHeight} /> :
                <View style={[styles.stateBox, { minHeight: chartHeight }]}><Ionicons name="analytics-outline" size={32} color={COLORS.muted} /><Text style={styles.stateText}>No data for this period</Text></View>}
            </View>
          </View>
        )}

        {tab === "Home" || tab === "Audience" ? <LocationStats /> : null}

        <View style={styles.toolsSection}>
          <Pressable onPress={() => showToolInfo("Tools")} style={styles.toolsHeading}>
            <Text style={styles.section}>Tools</Text>
            <Ionicons name="chevron-forward" size={25} color={COLORS.white} />
          </Pressable>
          <View style={styles.toolsGrid}>
            {TOOL_ITEMS.map(item => (
              <Pressable key={item.title} onPress={() => showToolInfo(item.title)} style={styles.toolCard}>
                <Text style={styles.toolTitle}>{item.title}</Text>
                <Ionicons name={item.icon} size={25} color={item.color} />
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
