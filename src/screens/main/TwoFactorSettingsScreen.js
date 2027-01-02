import { useCallback, useEffect, useState } from "react";
import { View, Text, Pressable, ScrollView, TextInput, Image, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { api } from "../../api/client";
import { EP } from "../../api/endpoints";

const BG = "#000000";
const CARD = "#1B1B1B";
const MUTED = "#A0A0A0";

function ActionButton({ title, onPress, disabled = false, danger = false }) {
  return (
    <Pressable disabled={disabled} onPress={onPress} className={`min-h-12 rounded-xl items-center justify-center px-4 ${danger ? "bg-[#482222]" : "bg-white"} ${disabled ? "opacity-50" : ""}`}>
      <Text className={`font-bold text-sm ${danger ? "text-[#FFB4B4]" : "text-black"}`}>{title}</Text>
    </Pressable>
  );
}

export default function TwoFactorSettingsScreen({ navigation }) {
  const [status, setStatus] = useState(null);
  const [setup, setSetup] = useState(null);
  const [code, setCode] = useState("");
  const [backupCodes, setBackupCodes] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [testChannel, setTestChannel] = useState("email");
  const [testIdentifier, setTestIdentifier] = useState("");
  const [testOtp, setTestOtp] = useState("");

  const loadStatus = useCallback(async () => {
    try {
      const data = await api(EP.twoFactorStatus);
      setStatus(data);
    } catch (e) {
      setError(e?.message || "Could not load security status.");
    }
  }, []);

  useEffect(() => { loadStatus(); }, [loadStatus]);

  const generateTestOtp = async () => {
    setBusy(true); setError(""); setTestOtp("");
    try {
      const data = await api(EP.twoFactorTestOtp, { method: "POST", body: { channel: testChannel, identifier: testIdentifier.trim() } });
      setTestOtp(data.development_otp || "");
    } catch (e) { setError(e?.message || "Could not generate testing OTP. Check development mode."); }
    finally { setBusy(false); }
  };

  const startSetup = async () => {
    setBusy(true); setError("");
    try {
      const data = await api(EP.twoFactorSetup, { method: "POST" });
      setSetup(data);
      setBackupCodes([]);
      setCode("");
    } catch (e) { setError(e?.message || "Could not start setup."); }
    finally { setBusy(false); }
  };

  const confirmSetup = async () => {
    if (code.trim().length !== 6) { setError("Enter the 6-digit code from your authenticator app."); return; }
    setBusy(true); setError("");
    try {
      const data = await api(EP.twoFactorConfirm, { method: "POST", body: { code: code.trim() } });
      setBackupCodes(data.backup_codes || []);
      setSetup(null); setCode("");
      await loadStatus();
    } catch (e) { setError(e?.message || "Code verification failed."); }
    finally { setBusy(false); }
  };

  const disable = async () => {
    if (code.trim().length !== 6) { setError("Enter your current 6-digit authenticator code."); return; }
    setBusy(true); setError("");
    try {
      await api(EP.twoFactorDisable, { method: "POST", body: { code: code.trim() } });
      setCode(""); setBackupCodes([]); await loadStatus();
      Alert.alert("Two-Step Verification", "Two-step verification has been disabled.");
    } catch (e) { setError(e?.message || "Could not disable verification."); }
    finally { setBusy(false); }
  };

  const regenerate = async () => {
    if (code.trim().length !== 6) { setError("Enter your current 6-digit authenticator code."); return; }
    setBusy(true); setError("");
    try {
      const data = await api(EP.twoFactorBackupCodes, { method: "POST", body: { code: code.trim() } });
      setBackupCodes(data.backup_codes || []); setCode(""); await loadStatus();
    } catch (e) { setError(e?.message || "Could not regenerate backup codes."); }
    finally { setBusy(false); }
  };

  return (
    <SafeAreaView className="flex-1 bg-black" edges={["top"]}>
      <View className="h-16 flex-row items-center px-4 border-b border-white/10">
        <Pressable onPress={() => navigation.goBack()} className="w-10 h-10 items-center justify-center">
          <Ionicons name="arrow-back" size={23} color="#FFFFFF" />
        </Pressable>
        <Text className="ml-3 text-white text-[19px] font-bold">Two-Step Verification</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 42 }} keyboardShouldPersistTaps="handled">
        <View className="rounded-2xl p-4 bg-[#1B1B1B]">
          <View className="flex-row items-center">
            <Ionicons name="shield-checkmark" size={25} color="#FFFFFF" />
            <Text className="text-white font-bold text-base ml-3">Authenticator App</Text>
            <View className="flex-1" />
            <Text className={`text-xs font-bold ${status?.enabled ? "text-[#71D69A]" : "text-[#A0A0A0]"}`}>{status?.enabled ? "ON" : status ? "OFF" : "..."}</Text>
          </View>
          <Text className="text-[#B6B6B6] text-[13px] leading-5 mt-3">
            When enabled, UtaNexa asks for a one-time code after your password or mobile OTP. Use Google Authenticator or Microsoft Authenticator.
          </Text>
          {status?.enabled ? (
            <Text className="text-[#A0A0A0] text-xs mt-3">Backup codes remaining: {status.backup_codes_remaining ?? 0}</Text>
          ) : null}
        </View>

        <View className="rounded-2xl p-4 bg-[#1B1B1B] mt-4">
          <Text className="text-white font-bold text-base">Email / Mobile OTP (Testing)</Text>
          <Text className="text-[#A0A0A0] text-xs leading-5 mt-2">Development testing only. The generated OTP appears here on this same page; no email or SMS is sent.</Text>
          {!status?.development_otp_enabled ? <Text className="text-[#E7B96A] text-xs leading-5 mt-2">Testing is currently disabled. Enable UTANEXA_2FA_DEV_OTP=true in the backend environment to generate test codes.</Text> : null}
          <View className="flex-row mt-3 rounded-xl bg-[#101010] p-1">
            <Pressable onPress={() => { setTestChannel("email"); setTestOtp(""); }} className={`flex-1 py-3 rounded-lg ${testChannel === "email" ? "bg-white" : ""}`}><Text className={`text-center text-sm font-bold ${testChannel === "email" ? "text-black" : "text-[#A0A0A0]"}`}>Email OTP</Text></Pressable>
            <Pressable onPress={() => { setTestChannel("mobile"); setTestOtp(""); }} className={`flex-1 py-3 rounded-lg ${testChannel === "mobile" ? "bg-white" : ""}`}><Text className={`text-center text-sm font-bold ${testChannel === "mobile" ? "text-black" : "text-[#A0A0A0]"}`}>Mobile OTP</Text></Pressable>
          </View>
          <TextInput value={testIdentifier} onChangeText={setTestIdentifier} autoCapitalize="none" keyboardType={testChannel === "email" ? "email-address" : "phone-pad"} placeholder={testChannel === "email" ? "Enter test email address" : "Enter test mobile number"} placeholderTextColor="#777777" className="mt-3 rounded-xl bg-[#101010] text-white px-4 py-3" />
          <View className="mt-3"><ActionButton title={busy ? "Please wait..." : "Generate Testing OTP"} onPress={generateTestOtp} disabled={busy || !testIdentifier.trim() || !status?.development_otp_enabled} /></View>
          {testOtp ? <View className="mt-3 rounded-xl bg-[#101010] p-4"><Text className="text-[#A0A0A0] text-xs">YOUR TEST OTP</Text><Text selectable className="text-white text-3xl font-bold tracking-[8px] mt-2">{testOtp}</Text><Text className="text-[#A0A0A0] text-xs mt-2">Expires in 10 minutes</Text></View> : null}
        </View>

        {setup ? (
          <View className="rounded-2xl p-4 bg-[#1B1B1B] mt-4 items-center">
            <Text className="text-white text-base font-bold">Scan this QR code</Text>
            {setup.qr_code ? <Image source={{ uri: setup.qr_code }} resizeMode="contain" style={{ width: 190, height: 190, marginTop: 15, backgroundColor: "#FFFFFF", borderRadius: 10 }} /> : null}
            <Text className="text-[#A0A0A0] text-xs mt-4 self-start">Or enter this setup key manually:</Text>
            <View className="w-full mt-2 rounded-xl bg-[#101010] p-3">
              <Text selectable className="text-white font-bold text-sm text-center leading-6" style={{ letterSpacing: 1.5, flexWrap: "wrap" }}>{setup.secret}</Text>
              <Pressable onPress={async () => { await Clipboard.setStringAsync(setup.secret || ""); Alert.alert("Setup key copied", "Keep this key private. Anyone with it may be able to generate your authenticator codes."); }} className="self-center mt-3 px-4 py-2 rounded-lg bg-[#292929] flex-row items-center">
                <Ionicons name="copy-outline" size={16} color="#FFFFFF" />
                <Text className="text-white text-xs font-bold ml-2">Copy setup key</Text>
              </Pressable>
            </View>
            <Text className="text-[#E7B96A] text-xs leading-5 mt-3 self-start">Keep this key private. Do not share screenshots of this setup screen.</Text>
            <Text className="text-[#A0A0A0] text-xs mt-4 self-start">Enter the 6-digit code shown in your authenticator app.</Text>
            <TextInput value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} placeholder="000000" placeholderTextColor="#777777" className="w-full mt-2 rounded-xl bg-[#101010] text-white text-center text-xl tracking-[6px] px-4 py-3" />
            <View className="w-full mt-3"><ActionButton title="Confirm and Enable" onPress={confirmSetup} disabled={busy} /></View>
          </View>
        ) : null}

        {!setup && !status?.enabled ? (
          <View className="mt-4"><ActionButton title={busy ? "Please wait..." : "Set Up Authenticator"} onPress={startSetup} disabled={busy} /></View>
        ) : null}

        {status?.enabled && !setup ? (
          <View className="rounded-2xl p-4 bg-[#1B1B1B] mt-4">
            <Text className="text-white font-bold text-sm">Disable two-step verification</Text>
            <Text className="text-[#A0A0A0] text-xs mt-2">Enter a current authenticator code to turn it off.</Text>
            <TextInput value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} placeholder="6-digit authenticator code" placeholderTextColor="#777777" className="mt-3 rounded-xl bg-[#101010] text-white px-4 py-3" />
            <View className="mt-3"><ActionButton title="Disable Verification" onPress={disable} disabled={busy} danger /></View>
            <View className="h-px bg-white/10 my-4" />
            <Text className="text-white font-bold text-sm">Regenerate backup codes</Text>
            <Text className="text-[#A0A0A0] text-xs mt-2">Your previous backup codes will stop working.</Text>
            <View className="mt-3"><ActionButton title="Generate New Backup Codes" onPress={regenerate} disabled={busy} /></View>
          </View>
        ) : null}

        {backupCodes.length > 0 ? (
          <View className="rounded-2xl p-4 bg-[#1B1B1B] mt-4">
            <Text className="text-white font-bold text-base">Save your backup codes</Text>
            <Text className="text-[#B6B6B6] text-xs leading-5 mt-2">Each code can be used once. Store these somewhere private. They will not be shown again after leaving this screen.</Text>
            <View className="flex-row flex-wrap mt-3">
              {backupCodes.map((item) => <View key={item} className="w-1/2 py-2"><Text selectable className="text-white font-mono text-sm">{item}</Text></View>)}
            </View>
          </View>
        ) : null}

        {error ? <Text className="text-[#FF8585] text-sm mt-4">{error}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}
