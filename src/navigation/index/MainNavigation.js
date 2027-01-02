import CameraScreen from "../../screens/main/CameraScreen";
import CreateCameraScreen from "../../screens/main/CreateCameraScreen";
import CameraSettingsScreen from "../../screens/main/CameraSettingsScreen";
import NotificationsScreen from "../../screens/main/NotificationsScreen";
import ProfileScreen from "../../screens/main/ProfileScreen";
import SavedScreen from "../../screens/main/SavedScreen";
import LikedScreen from "../../screens/main/LikedScreen";
import SettingsScreen from "../../screens/main/SettingsScreen";
import AccountInformationScreen from "../../screens/main/AccountInformationScreen";
import AccountSettingsScreen from "../../screens/main/AccountSettingsScreen";
import TwoFactorSettingsScreen from "../../screens/main/TwoFactorSettingsScreen";
import ChatSettingsScreen from "../../screens/main/ChatSettingsScreen";
import FollowersScreen from "../../screens/main/FollowersScreen";
import DiscoverPeopleScreen from "../../screens/main/DiscoverPeopleScreen";
import ProfileReelsViewerScreen from "../../screens/main/ProfileReelsViewerScreen";
import MyReelEditorScreen from "../../screens/main/MyReelEditorScreen";
import ReelAnalysisScreen from "../../screens/main/ReelAnalysisScreen";
import PostDetailsScreen from "../../screens/main/PostDetailsScreen";
import PostCommentsScreen from "../../screens/main/PostCommentsScreen";
import ReelDetailsScreen from "../../screens/main/ReelDetailsScreen";
import CreatorComingSoonScreen from "../../screens/main/CreatorComingSoonScreen";
import ChatScreen from "../../screens/detail/ChatScreen";
import CallHistoryScreen from "../../screens/detail/CallHistoryScreen";
import CoupleChatScreen from "../../screens/detail/CoupleChatScreen";
import ReelUploadScreen from "../../screens/detail/ReelUploadScreen";
import PostCreateScreen from "../../screens/detail/PostCreateScreen";
import NexaScreen from "../../screens/detail/NexaScreen";
import AiSpiritScreen from "../../screens/detail/AiSpiritScreen";
import MomentEditorScreen from "../../components/moments/MomentEditorScreen";
import MomentArchiveScreen from "../../components/moments/MomentArchiveScreen";
import MomentSettingsScreen from "../../components/moments/MomentSettingsScreen";
import { MainStack } from "./helpers";
import { Tabs } from "./Tabs";

// =====================================================
// MAIN NAVIGATION
// =====================================================
export function MainNavigation() {
  return (
    <MainStack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: "#05070b" },
        animation: "slide_from_right",
      }}
    >
      <MainStack.Screen name="Tabs" component={Tabs} />
      <MainStack.Screen name="Notifications" component={NotificationsScreen} />
      <MainStack.Screen name="UserProfile" component={ProfileScreen} />
      <MainStack.Screen name="Saved" component={SavedScreen} />
      <MainStack.Screen name="Liked" component={LikedScreen} />
      <MainStack.Screen name="ProfileReelsViewer" component={ProfileReelsViewerScreen} />
      <MainStack.Screen name="MyReelEditor" component={MyReelEditorScreen} />
      <MainStack.Screen name="ReelAnalysis" component={ReelAnalysisScreen} />
      <MainStack.Screen name="PostDetails" component={PostDetailsScreen} />
      <MainStack.Screen
        name="PostComments"
        component={PostCommentsScreen}
        options={{
          presentation: "transparentModal",
          animation: "slide_from_bottom",
          contentStyle: { backgroundColor: "transparent" },
        }}
      />
      <MainStack.Screen name="ReelDetails" component={ReelDetailsScreen} />
      <MainStack.Screen name="Settings" component={SettingsScreen} />
      <MainStack.Screen name="AccountInformation" component={AccountInformationScreen} />
      <MainStack.Screen name="AccountSettings" component={AccountSettingsScreen} />
      <MainStack.Screen name="TwoFactorSettings" component={TwoFactorSettingsScreen} />
      <MainStack.Screen
        name="Camera"
        component={CameraScreen}
        options={{ animation: "slide_from_left", gestureEnabled: false }}
      />
      <MainStack.Screen
        name="CameraSettings"
        component={CameraSettingsScreen}
        options={{ animation: "slide_from_right" }}
      />
      <MainStack.Screen name="ChatSettings" component={ChatSettingsScreen} />
      <MainStack.Screen name="Followers" component={FollowersScreen} />
      <MainStack.Screen name="DiscoverPeople" component={DiscoverPeopleScreen} />

      <MainStack.Screen
        name="CreateCamera"
        component={CreateCameraScreen}
        options={{ animation: "slide_from_left" }}
      />

      <MainStack.Screen
        name="ReelUpload"
        component={ReelUploadScreen}
        options={{
          animation: "slide_from_bottom",
          presentation: "modal",
        }}
      />

      <MainStack.Screen
        name="PostCreate"
        component={PostCreateScreen}
        options={{ animation: "slide_from_bottom", presentation: "modal" }}
      />
      <MainStack.Screen name="Chat" component={ChatScreen} />
      <MainStack.Screen name="CallHistory" component={CallHistoryScreen} />
      <MainStack.Screen name="CoupleChat" component={CoupleChatScreen} />
      <MainStack.Screen name="Nexa" component={NexaScreen} options={{ title: "AI Spirit" }} />

      <MainStack.Screen
        name="AiSpirit"
        component={AiSpiritScreen}
        options={{ animation: "slide_from_right" }}
      />
      <MainStack.Screen
        name="MomentCreate"
        component={MomentEditorScreen}
        options={{
          animation: "slide_from_bottom",
          presentation: "modal",
        }}
      />

      <MainStack.Screen name="MomentArchive" component={MomentArchiveScreen} />
      <MainStack.Screen name="MomentSettings" component={MomentSettingsScreen} />

      <MainStack.Screen
        name="BadgesComingSoon"
        component={CreatorComingSoonScreen}
        initialParams={{ title: "Badges" }}
      />
      <MainStack.Screen
        name="MonetizationComingSoon"
        component={CreatorComingSoonScreen}
        initialParams={{ title: "Monetization" }}
      />
    </MainStack.Navigator>
  );
}
