import React, { useEffect, useRef } from "react";
import { View, Animated, ScrollView, useWindowDimensions } from "react-native";

// Ek placeholder block
const Bone = ({ className = "", style }) => (
    <View className={`bg-[#202632] ${className}`} style={style} />
);

function SkeletonCard() {
    const { width: screen } = useWindowDimensions();
    // PostMedia jaisa hi size, taaki load hone par layout jump na ho
    const width = screen - 24;
    const height = Math.min(screen * 1.02, 480);

    return (
        <View className="mb-7">
            {/* Avatar + naam */}
            <View className="flex-row items-center px-4 mb-3">
                <Bone className="w-10 h-10 rounded-full" />
                <View className="flex-1 ml-3">
                    <Bone className="w-32 h-3 rounded-full" />
                    <Bone className="w-20 h-2.5 rounded-full mt-2" />
                </View>
                <Bone className="w-6 h-2 rounded-full" />
            </View>

            {/* Poster */}
            <View
                className="mx-3 rounded-[22px] overflow-hidden bg-[#111827] justify-end p-5"
                style={{ width, height }}
            >
                <Bone className="absolute top-3 right-3 w-11 h-6 rounded-full" />
                <Bone className="w-3/5 h-5 rounded-full" />
                <Bone className="w-2/5 h-3 rounded-full mt-3" />
                <View className="flex-row self-center gap-1.5 mt-5">
                    <Bone className="w-4 h-1.5 rounded-full" />
                    <Bone className="w-1.5 h-1.5 rounded-full" />
                    <Bone className="w-1.5 h-1.5 rounded-full" />
                </View>
            </View>

            {/* Like, comment, share */}
            <View className="flex-row items-center px-4 mt-3">
                <Bone className="w-12 h-6 rounded-full mr-4" />
                <Bone className="w-12 h-6 rounded-full mr-4" />
                <Bone className="w-6 h-6 rounded-full" />
                <View className="flex-1" />
                <Bone className="w-5 h-5 rounded-full" />
            </View>

            {/* Caption */}
            <View className="px-4 mt-3">
                <Bone className="w-11/12 h-3 rounded-full" />
                <Bone className="w-2/3 h-3 rounded-full mt-2" />
            </View>
        </View>
    );
}

export default function PostSkeleton({ count = 2 }) {
    const opacity = useRef(new Animated.Value(0.5)).current;

    useEffect(() => {
        const pulse = Animated.loop(
            Animated.sequence([
                Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
                Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true }),
            ])
        );
        pulse.start();
        return () => pulse.stop();
    }, [opacity]);

    return (
        <ScrollView
            scrollEnabled={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingTop: 16 }}
            accessibilityLabel="Loading posts"
        >
            <Animated.View style={{ opacity }}>
                {Array.from({ length: count }, (_, i) => (
                    <SkeletonCard key={i} />
                ))}
            </Animated.View>
        </ScrollView>
    );
}