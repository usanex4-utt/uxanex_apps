import { useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Image,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "../../context/AuthContext";
import { Brand, Field, Banner, PrimaryButton } from "../../components/ui";

import Logo from "../../../assets/logo.jpeg";

export default function LoginScreen({ navigation }) {
  const { signIn, completeTwoFactorLogin } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [challengeToken, setChallengeToken] = useState("");
  const [twoFactorCode, setTwoFactorCode] = useState("");

  // =====================================================
  // LOGIN SUBMIT
  // =====================================================

  const submit = async () => {
    if (!identifier.trim() || !password) {
      setMsg("Enter username/mobile and password.");
      return;
    }

    if (!remember) {
      setMsg("Please tick the Remember me checkbox before logging in.");
      return;
    }

    setLoading(true);
    setMsg("");

    try {
      const result = await signIn(identifier.trim(), password, remember);
      if (result?.requires_2fa) {
        setChallengeToken(result.challenge_token);
        setMsg("Two-step verification is enabled. Enter your authenticator code or backup code.");
      }
    } catch (e) {
      setMsg(e?.message || "Login failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const verifyTwoFactor = async () => {
    if (!challengeToken || !twoFactorCode.trim()) {
      setMsg("Enter your authenticator or backup code.");
      return;
    }
    setLoading(true);
    setMsg("");
    try {
      await completeTwoFactorLogin(challengeToken, twoFactorCode.trim());
    } catch (error) {
      setMsg(error?.message || "Verification failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // =====================================================
  // UI
  // =====================================================

  return (
    <SafeAreaView className="flex-1 bg-black">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerClassName="flex-grow justify-center p-4"
          keyboardShouldPersistTaps="handled"
        >
          <View className="px-6 pt-9 pb-7">
            {/* LOGO */}

            <View className="items-center mb-7">
              {/* ✅ FIX: resizeMode ab prop mein, style se hata diya */}
              <Image source={Logo} resizeMode="contain" style={{ width: 55, height: 55 }} />
            </View>

            {/* BRAND */}

            <View className="mb-9">
              <Brand size={35} />
            </View>

            {/* TITLE */}

            <View className="mb-7 items-center">
              <Text className="text-white text-[28px] font-bold tracking-tight">
                <Text className="text-brandLight">Login</Text>
              </Text>

              <Text className="text-[#9ba8c1] text-[13px] leading-6 text-center mt-3 max-w-[300px]">
                Enter your username or mobile number and password to continue.
              </Text>
            </View>

            {/* FORM */}

            <View className="gap-5">
              {/* USERNAME / MOBILE */}

              <Field
                label="Username or Mobile"
                icon="person-outline"
                placeholder="Username or mobile"
                value={identifier}
                onChangeText={setIdentifier}
                autoCapitalize="none"
                autoCorrect={false}
              />

              {/* PASSWORD */}

              <Field
                label="Password"
                icon="lock-closed-outline"
                placeholder="Password"
                secure
                value={password}
                onChangeText={setPassword}
                autoCapitalize="none"
              />

              {/* REMEMBER / FORGOT PASSWORD */}

              <View className="flex-row items-center justify-between">
                <Pressable
                  onPress={() => setRemember(!remember)}
                  className="flex-row items-center gap-2"
                >
                  <View
                    className={`w-[17px] h-[17px] rounded items-center justify-center border ${
                      remember ? "bg-[#4388ff] border-[#4388ff]" : "bg-authSurface border-[#50617e]"
                    }`}
                  >
                    {remember ? <Text className="text-white text-[11px] font-bold">✓</Text> : null}
                  </View>

                  <Text className="text-[#b5c1d8] text-xs">Remember me</Text>
                </Pressable>

                <Pressable onPress={() => navigation.navigate("ForgotPassword")}>
                  <Text className="text-brandLight text-xs font-semibold">Forgot password?</Text>
                </Pressable>
              </View>

              {/* ERROR BANNER */}

              <Banner msg={msg} />

              {/* LOGIN BUTTON */}

              {!challengeToken ? (
                <PrimaryButton title="Login" onPress={submit} loading={loading} />
              ) : (
                <View className="gap-3">
                  <Field
                    label="Authenticator / Backup Code"
                    icon="shield-checkmark-outline"
                    placeholder="6-digit code or backup code"
                    value={twoFactorCode}
                    onChangeText={setTwoFactorCode}
                    autoCapitalize="characters"
                    autoCorrect={false}
                  />
                  <PrimaryButton title="Verify and Login" onPress={verifyTwoFactor} loading={loading} />
                  <Pressable onPress={() => { setChallengeToken(""); setTwoFactorCode(""); setMsg(""); }}>
                    <Text className="text-center text-brandLight text-xs font-semibold">Back to login</Text>
                  </Pressable>
                </View>
              )}
            </View>

            {/* DIVIDER */}

            <View className="flex-row items-center gap-3.5 mt-6 mb-5">
              <View className="flex-1 h-px bg-white/15" />

              <Text className="text-[#71809b] text-[11px]">Or</Text>

              <View className="flex-1 h-px bg-white/15" />
            </View>

            {/* REGISTER */}

            <View className="flex-row justify-center gap-1.5">
              <Text className="text-[#9ba8c1] text-[12.5px]">Don't have an account?</Text>

              <Pressable onPress={() => navigation.navigate("Register")}>
                <Text className="text-brandLight text-[12.5px] font-bold">Create account</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
