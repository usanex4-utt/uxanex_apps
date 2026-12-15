
import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import HeartFusionController from '../../features/two-hearts-one-love/HeartFusionController';

export default function HeartFusionScreen({ navigation, route }) {
  const { user } = useAuth();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#05070b" }} edges={["top", "bottom"]}>
      <HeartFusionController
        partner={route.params?.partner}
        currentUserId={user?.id}
        onClose={() => navigation.goBack()}
      />
    </SafeAreaView>
  );
}
