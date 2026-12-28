import {
  View,
  Text,
  Image,
  Pressable,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { Video, ResizeMode } from "expo-av";
import { Ionicons } from "@expo/vector-icons";
import { ACTIONS, RANGES } from "./helpers";
import { BarGraph } from "./BarGraph";
import { styles } from "./styles";

export function renderPostCard({
  videoUri,
  setShowVideo,
  setVideoPlaying,
  imageUri,
  caption,
  post,
  openViewsGraph,
  totalViews,
  setShowComments,
  setMetric,
  metric,
  showComments,
  countFor,
  commentsLoading,
  comments,
  performanceRef,
  setRange,
  range,
  loading,
  error,
  analytics,
  audienceAnalytics,
  audienceLoading,
  isOwner,
}) {
  return (
    <View style={styles.postCard}>
      <View style={styles.reelSummaryRow}>
        <View style={styles.reelMediaColumn}>
          {videoUri ? (
            <Pressable
              style={styles.videoPreviewFrame}
              onPress={() => {
                setShowVideo(true);
                setVideoPlaying(true);
              }}
            >
              <Video
                source={{ uri: videoUri }}
                style={StyleSheet.absoluteFillObject}
                resizeMode={ResizeMode.COVER}
                useNativeControls={false}
                shouldPlay={false}
                isLooping={false}
              />
              <View style={styles.previewPlay}>
                <Ionicons name="play" size={30} color="#111" />
              </View>
            </Pressable>
          ) : imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.photo} resizeMode="cover" />
          ) : (
            <View style={[styles.photo, styles.noPhoto]}>
              <Ionicons name="videocam-outline" size={30} color="#777" />
            </View>
          )}
        </View>
        <View style={styles.reelMetaColumn}>
          <View style={styles.metaBlock}>
            <Text style={styles.metaLabel}>CAPTION</Text>
            <Text style={styles.caption}>{caption}</Text>
          </View>
          <View style={styles.metaDivider} />
          <View style={styles.metaBlock}>
            <Text style={styles.metaLabel}>UPLOADED</Text>
            <Text style={styles.metaValue}>
              {post.created_at
                ? new Date(post.created_at).toLocaleString("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })
                : "Date unavailable"}
            </Text>
          </View>
          <View style={styles.metaDivider} />
          <View style={styles.metaBlock}>
            <Text style={styles.metaLabel}>VIEWS</Text>
            <Pressable
              onPress={openViewsGraph}
              accessibilityRole="button"
              accessibilityLabel={`Show views graph, ${totalViews} views`}
              hitSlop={10}
            >
              <Text style={styles.metaViews}>{totalViews}</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <View style={styles.separator} />
      <View style={styles.actionsRow}>
        {ACTIONS.map(([key, label, icon]) => (
          <Pressable
            key={key}
            style={styles.action}
            onPress={() => {
              if (key === "comments") {
                setShowComments(true);
                return;
              }
              setShowComments(false);
              setMetric(key);
            }}
          >
            <View style={styles.actionTop}>
              <Ionicons
                name={icon}
                size={17}
                color={metric === key && !showComments ? "#c77dff" : "#bfc2c8"}
              />
              <Text style={styles.actionCount}>{countFor(key)}</Text>
            </View>
            <Text
              style={[
                styles.actionLabel,
                metric === key && !showComments && styles.actionLabelActive,
              ]}
              numberOfLines={1}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.separator} />

      {isOwner ? (
        <View style={styles.audienceSection}>
          <View style={styles.audienceHeading}>
            <View>
              <Text style={styles.sectionTitle}>Audience & Growth</Text>
              <Text style={styles.audienceSubTitle}>Results from this Reel</Text>
            </View>
            {audienceLoading ? <ActivityIndicator color="#c77dff" size="small" /> : null}
          </View>

          <View style={styles.audienceGrid}>
            {[
              ["Followers Gained", audienceAnalytics?.summary?.followers_gained ?? 0, "person-add-outline"],
              ["Connections Made", audienceAnalytics?.summary?.connections_made ?? 0, "people-outline"],
              ["Profile Visits", audienceAnalytics?.summary?.profile_visits ?? 0, "person-circle-outline"],
            ].map(([label, value, icon]) => (
              <View key={label} style={styles.audienceMetric}>
                <Ionicons name={icon} size={17} color="#c77dff" />
                <Text style={styles.audienceMetricValue}>
                  {Number(value || 0).toLocaleString("en-IN")}
                </Text>
                <Text style={styles.audienceMetricLabel}>{label}</Text>
              </View>
            ))}
          </View>

          <View style={styles.locationHeading}>
            <Ionicons name="location-outline" size={17} color="#c77dff" />
            <Text style={styles.locationTitle}>Viewer Location</Text>
          </View>
          {audienceAnalytics?.viewer_locations?.length ? (
            audienceAnalytics.viewer_locations.map((place, index) => (
              <View key={`${place.district}-${place.state}-${index}`} style={styles.locationRow}>
                <View style={styles.locationTextWrap}>
                  <Text style={styles.locationName}>
                    {place.district || "District unavailable"}
                  </Text>
                  <Text style={styles.locationMeta}>
                    {[place.state, place.country].filter(Boolean).join(", ")}
                  </Text>
                </View>
                <Text style={styles.locationCount}>
                  {Number(place.viewers || 0).toLocaleString("en-IN")}
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.audienceEmpty}>
              {audienceLoading ? "Loading viewer locations…" : "Viewer location data will appear as people watch this Reel."}
            </Text>
          )}
          <Text style={styles.audienceNote}>
            Location is based on viewers’ saved profile details. Followers and connections are counted after a viewer has watched this Reel.
          </Text>
        </View>
      ) : null}

      <View style={styles.separator} />

      {showComments ? (
        <View style={styles.performance}>
          <Text style={styles.sectionTitle}>Comments</Text>
          {commentsLoading ? (
            <ActivityIndicator color="#c77dff" style={{ margin: 22 }} />
          ) : comments.length ? (
            comments.map((comment, index) => (
              <View key={comment.id || index} style={styles.comment}>
                <Text style={styles.commentUser}>
                  {comment.username || comment.name || comment.user_id || "User"}
                </Text>
                <Text style={styles.commentText}>{comment.content || comment.text || ""}</Text>
                <Text style={styles.commentDate}>
                  {comment.created_at ? new Date(comment.created_at).toLocaleString("en-IN") : ""}
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.empty}>No comments yet.</Text>
          )}
        </View>
      ) : (
        <View ref={performanceRef} collapsable={false} style={styles.performance}>
          <View style={styles.performanceHeading}>
            <Text style={styles.sectionTitle}>
              Reel Performance &{" "}
              {metric === "views" ? "Views" : ACTIONS.find((a) => a[0] === metric)?.[1] || "Views"}
            </Text>
            <Pressable
              onPress={openViewsGraph}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Show views graph, ${totalViews} views`}
            >
              <Text style={styles.viewsTotal}>{`Views: ${totalViews}`}</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rangeRow}>
            {RANGES.map(([key, label]) => (
              <Pressable
                key={key}
                onPress={() => setRange(key)}
                style={[styles.rangeChip, range === key && styles.rangeSelected]}
              >
                <Text style={[styles.rangeText, range === key && styles.rangeTextSelected]}>
                  {label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          {loading ? (
            <ActivityIndicator color="#c77dff" style={{ margin: 28 }} />
          ) : error ? (
            <Text style={styles.error}>{error}</Text>
          ) : (
            <BarGraph points={analytics?.graph?.points || []} />
          )}
          <Text style={styles.note}>
            Showing activity recorded in the database since it was tracked. No historical data is
            generated.
          </Text>
        </View>
      )}
    </View>
  );
}
