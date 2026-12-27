import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, Image, Pressable, ScrollView, ActivityIndicator, TextInput, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api, getSessionToken } from "../../api/client";

const CPP_API = "https://utanexa-cpp-api-204j.onrender.com";
const METRICS = [
  ["views", "Views", "eye-outline"],
  ["likes", "Like", "heart-outline"],
  ["share", "Share", "paper-plane-outline"],
  ["comments", "Comment", "chatbubble-outline"],
  ["repost", "Repost", "repeat-outline"],
  ["save", "Save", "bookmark-outline"],
];
const RANGES = [["all","Since upload"],["7","7 days"],["30","30 days"],["90","90 days"]];

function BarGraph({ points = [] }) {
  const max = Math.max(1, ...points.map(p => Number(p.value) || 0));
  if (!points.length) return <Text style={styles.muted}>No recorded activity in this period.</Text>;
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chart}>
    {points.map((p, i) => <View key={p.date || i} style={styles.barWrap}>
      <Text style={styles.barValue}>{Number(p.value || 0).toLocaleString("en-IN")}</Text>
      <View style={[styles.bar, { height: Math.max(3, 112 * (Number(p.value || 0) / max)) }]} />
      <Text style={styles.barDate}>{String(p.date || "").slice(5)}</Text>
    </View>)}
  </ScrollView>;
}

export default function PostDetailsScreen({ route, navigation }) {
  const post = route.params?.post || {};
  const postId = post.id;
  const [metric, setMetric] = useState("views");
  const [range, setRange] = useState("all");
  const [analytics, setAnalytics] = useState(null);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [error, setError] = useState("");
  const [showComments, setShowComments] = useState(false);

  const loadAnalytics = useCallback(async () => {
    if (!postId) return;
    setLoading(true); setError("");
    try {
      const token = await getSessionToken();
      const qs = new URLSearchParams({ metric, range });
      const response = await fetch(`${CPP_API}/api/posts/${encodeURIComponent(postId)}/analytics?${qs}`, {
        headers: { Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Analytics could not be loaded");
      setAnalytics(data);
    } catch (e) { setError(e.message || "Analytics unavailable"); setAnalytics(null); }
    finally { setLoading(false); }
  }, [postId, metric, range]);

  const loadComments = useCallback(async () => {
    if (!postId) return;
    setCommentsLoading(true);
    try {
      const data = await api(`/api/posts/${postId}/comments`);
      setComments(Array.isArray(data.comments) ? data.comments : Array.isArray(data) ? data : []);
    } catch (e) { setError(e.message || "Comments could not be loaded"); }
    finally { setCommentsLoading(false); }
  }, [postId]);

  useEffect(() => {
    (async () => {
      try {
        const token = await getSessionToken();
        await fetch(CPP_API + "/api/posts/" + encodeURIComponent(postId) + "/view", {
          method: "POST",
          headers: { Accept: "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }
        });
      } catch (_) { /* View tracking must not block the details page. */ }
    })();
  }, [postId]);
  useEffect(() => { loadAnalytics(); }, [loadAnalytics]);
  useEffect(() => { if (showComments) loadComments(); }, [showComments, loadComments]);

  const imageUri = post.media_url || post.media?.[0]?.url || post.image_url;
  const title = post.title || post.caption || post.content || "Post";
  const selected = METRICS.find(m => m[0] === metric);
  const summary = analytics?.summary || {};
  const countFor = key => Number(summary[key] ?? post[`${key}_count`] ?? (key === "likes" ? post.like_count : key === "comments" ? post.comment_count : 0) ?? 0).toLocaleString("en-IN");

  return <SafeAreaView style={styles.safe} edges={["top","left","right"]}>
    <View style={styles.header}>
      <Pressable onPress={() => navigation.goBack()} hitSlop={10}><Ionicons name="arrow-back" size={24} color="#fff"/></Pressable>
      <Text style={styles.headerTitle}>Post Details</Text>
      <Pressable onPress={() => navigation.goBack()} hitSlop={10}><Ionicons name="ellipsis-vertical" size={22} color="#fff"/></Pressable>
    </View>
    <ScrollView contentContainerStyle={styles.content}>
      {imageUri ? <Image source={{uri:imageUri}} style={styles.photo} resizeMode="cover"/> : null}
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.muted}>Uploaded {post.created_at ? new Date(post.created_at).toLocaleString("en-IN") : "date unavailable"}</Text>
      <View style={styles.metricGrid}>
        {METRICS.map(([key,label,icon]) => <Pressable key={key} onPress={() => { if (key === "comments") { setShowComments(v=>!v); return; } setShowComments(false); setMetric(key); }} style={[styles.metric, metric===key && key!=="comments" && styles.metricActive, key==="comments" && showComments && styles.metricActive]}>
          <Ionicons name={icon} size={20} color="#fff"/>
          <Text style={styles.metricLabel}>{label}</Text>
          <Text style={styles.metricCount}>{countFor(key)}</Text>
        </Pressable>)}
      </View>
      {showComments ? <View style={styles.panel}>
        <Text style={styles.section}>Comments</Text>
        {commentsLoading ? <ActivityIndicator color="#fff"/> : comments.length ? comments.map((c,i)=><View key={c.id || i} style={styles.comment}>
          <Text style={styles.commentUser}>{c.username || c.name || c.user_id || "User"}</Text>
          <Text style={styles.commentText}>{c.content || c.text || ""}</Text>
          <Text style={styles.muted}>{c.created_at ? new Date(c.created_at).toLocaleString("en-IN") : ""}</Text>
        </View>) : <Text style={styles.muted}>No comments yet.</Text>}
      </View> : <View style={styles.panel}>
        <Text style={styles.section}>{selected?.[1] || "Views"} graph</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rangeRow}>
          {RANGES.map(([key,label])=><Pressable key={key} onPress={()=>setRange(key)} style={[styles.rangeChip,range===key && styles.rangeSelected]}><Text style={styles.rangeText}>{label}</Text></Pressable>)}
        </ScrollView>
        {loading ? <ActivityIndicator color="#fff" style={{margin:24}}/> : error ? <Text style={styles.error}>{error}</Text> : <BarGraph points={analytics?.graph?.points || []}/>}
        <Text style={styles.muted}>Only activity recorded in UtaNexa's database is shown. Older view history is not reconstructed.</Text>
      </View>}
    </ScrollView>
  </SafeAreaView>;
}

const styles=StyleSheet.create({
 safe:{flex:1,backgroundColor:"#05070b"},header:{height:54,paddingHorizontal:16,flexDirection:"row",alignItems:"center",justifyContent:"space-between"},headerTitle:{color:"#fff",fontSize:17,fontWeight:"700"},content:{padding:14,paddingBottom:40},photo:{width:"100%",aspectRatio:1,borderRadius:14,backgroundColor:"#151515"},title:{color:"#fff",fontSize:17,fontWeight:"700",marginTop:14},muted:{color:"#8c96a5",fontSize:12,marginTop:5,lineHeight:18},metricGrid:{flexDirection:"row",flexWrap:"wrap",marginTop:18,marginHorizontal:-4},metric:{width:"31.8%",margin:"0.75%",paddingVertical:13,alignItems:"center",backgroundColor:"#141922",borderRadius:12,borderWidth:1,borderColor:"#222b38"},metricActive:{borderColor:"#fff",backgroundColor:"#202936"},metricLabel:{color:"#d8dee8",fontSize:12,marginTop:5},metricCount:{color:"#fff",fontSize:14,fontWeight:"700",marginTop:3},panel:{marginTop:18,padding:15,borderRadius:14,backgroundColor:"#111720",borderWidth:1,borderColor:"#222b38"},section:{color:"#fff",fontSize:16,fontWeight:"700",marginBottom:12},rangeRow:{flexGrow:0,marginBottom:15},rangeChip:{paddingHorizontal:12,paddingVertical:8,borderRadius:18,backgroundColor:"#252d39",marginRight:8},rangeSelected:{backgroundColor:"#43536a"},rangeText:{color:"#fff",fontSize:12},chart:{alignItems:"flex-end",minHeight:160,paddingTop:10,paddingBottom:4},barWrap:{width:48,alignItems:"center",justifyContent:"flex-end",height:155,marginRight:8},bar:{width:22,backgroundColor:"#72a7ff",borderRadius:5,marginTop:5},barValue:{color:"#dbe7fa",fontSize:10},barDate:{color:"#8c96a5",fontSize:10,marginTop:6},error:{color:"#ff8585",fontSize:13},comment:{paddingVertical:10,borderBottomWidth:1,borderBottomColor:"#26303d"},commentUser:{color:"#fff",fontWeight:"700",fontSize:13},commentText:{color:"#e5e7eb",fontSize:13,marginTop:4}
});
