import { useCallback, useEffect, useRef, useState } from "react";
import { Modal, View, Text, Pressable, ScrollView, DeviceEventEmitter, PermissionsAndroid, Platform, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { RTCPeerConnection, RTCSessionDescription, RTCIceCandidate, RTCView, mediaDevices } from "react-native-webrtc";
import InCallManager from "react-native-incall-manager";
import { useSelector } from "react-redux";
import { selectAllConnections } from "../../store/selectors";
import { ICE_SERVERS } from "../../lib/webrtc/webrtcConfig";

const OPEN = "group:open";
// peerId is set when a 1:1 call is being turned into a group call.
export const addPeople = (type, peerId) => DeviceEventEmitter.emit(OPEN, { type, peerId });
const Btn = ({ icon, onPress, color = "#ffffff1f", size = 42 }) => (
  <Pressable onPress={onPress} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} className="items-center justify-center active:opacity-70">
    <Ionicons name={icon} size={size * 0.45} color="#fff" />
  </Pressable>
);

export const GroupButtons = () => (
  <View className="absolute bottom-6 right-5 flex-row gap-3">
    <Btn icon="call" color="#16a34a" onPress={() => addPeople("audio")} />
    <Btn icon="videocam" color="#2563eb" onPress={() => addPeople("video")} />
  </View>
);

export default function GroupCall({ socket, busy, rtc }) {
  const contacts = useSelector(selectAllConnections);
  const { width } = useWindowDimensions();
  const [pick, setPick] = useState(null);
  const [ids, setIds] = useState([]);
  const [invite, setInvite] = useState(null);
  const [call, setCall] = useState(null);
  const [peers, setPeers] = useState({});
  const [talking, setTalking] = useState({});
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  const [speaker, setSpeaker] = useState(false);
  const [error, setError] = useState("");
  const [front, setFront] = useState(true);
  const [upgrade, setUpgrade] = useState(null);
  const rtcRef = useRef(rtc);
  rtcRef.current = rtc;
  const pcs = useRef(new Map());
  const local = useRef(null);
  const room = useRef(null);
  const pending = useRef({});

  const patch = (id, data) => setPeers((p) => ({ ...p, [id]: { ...p[id], ...data } }));
  const signal = (to, data) => socket.emit("group:signal", { roomId: room.current, to, data });
  const drop = (id) => {
    pcs.current.get(id)?.close();
    pcs.current.delete(id);
    delete pending.current[id];
    setPeers(({ [id]: _, ...rest }) => rest);
  };

  const leave = useCallback(() => {
    if (!room.current) return;
    socket.emit("group:leave", { roomId: room.current });
    room.current = null;
    pcs.current.forEach((pc) => pc.close());
    pcs.current.clear();
    pending.current = {};
    local.current?.getTracks().forEach((t) => t.stop());
    local.current = null;
    InCallManager.stop();
    setCall(null); setPeers({}); setTalking({}); setPick(null); setIds([]);
  }, [socket]);

  const connection = (id, name) => {
    if (pcs.current.has(id)) return pcs.current.get(id);
    const pc = new RTCPeerConnection(ICE_SERVERS);
    pcs.current.set(id, pc);
    patch(id, { name });
    local.current.getTracks().forEach((t) => {
      const sender = pc.addTrack(t, local.current);
      if (t.kind !== "video") return;
      try {
        const params = sender.getParameters();
        params.encodings.forEach((e) => (e.maxBitrate = 150000));
        sender.setParameters(params).catch(() => {});
      } catch {}
    });
    pc.onicecandidate = (e) => e.candidate && signal(id, { candidate: e.candidate });
    pc.ontrack = (e) => patch(id, { stream: e.streams[0] });
    return pc;
  };

  const join = async (roomId, type) => {
    if (busy || room.current) return;
    room.current = roomId;
    setInvite(null);
    try {
      const video = type === "video";
      if (Platform.OS === "android") {
        const P = PermissionsAndroid.PERMISSIONS;
        const need = [P.RECORD_AUDIO, ...(video ? [P.CAMERA] : [])];
        const result = await PermissionsAndroid.requestMultiple([...need, ...(Platform.Version >= 31 ? [P.BLUETOOTH_CONNECT] : [])]);
        if (need.some((n) => result[n] !== "granted")) throw new Error("Permission denied");
      }
      const stream = await mediaDevices.getUserMedia({
        audio: true,
        video: video ? { facingMode: "user", width: 320, height: 240, frameRate: 15 } : false,
      });
      if (room.current !== roomId) return stream.getTracks().forEach((t) => t.stop());
      local.current = stream;
      InCallManager.start({ media: video ? "video" : "audio" });
      setMic(true); setCam(true); setFront(true); setSpeaker(video); setCall({ type });
      socket.emit("group:join", { roomId }, async (res) => {
        if (res.error) { setError(res.error); return leave(); }
        for (const peer of res.peers) {
          const pc = connection(peer.id, peer.name);
          const offer = await pc.createOffer({});
          await pc.setLocalDescription(offer);
          signal(peer.id, { sdp: offer });
        }
      });
    } catch (e) {
      setError(e.message);
      leave();
    }
  };

  const closePicker = () => { setPick(null); setIds([]); setError(""); };

  const start = () => {
    if (!ids.length) return;
    // Already in a group call: invite into the same room.
    if (call) {
      socket.emit("group:invite", { roomId: room.current, ids }, (res) => {
        if (res.error) setError(res.error);
        else closePicker();
      });
      return;
    }
    const { type, peerId } = pick;
    socket.emit("group:create", { ids: peerId ? [peerId, ...ids] : ids, type, upgradeFrom: peerId }, (res) => {
      if (res.error) return setError(res.error);
      closePicker();
      if (!peerId) return join(res.roomId, type);
      // An older server cannot move the other person over, so keep the 1:1 call.
      if (!res.upgrade) return setError("Update the call server to add people");
      setUpgrade({ roomId: res.roomId, type });
      rtcRef.current.endCall();
    });
  };

  // Join only after the 1:1 call has released the mic and camera.
  useEffect(() => {
    if (busy || !upgrade) return;
    setUpgrade(null);
    join(upgrade.roomId, upgrade.type);
  }, [busy, upgrade]);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(OPEN, (request) => { setError(""); setIds([]); setPick(request); });
    return () => sub.remove();
  }, []);

  // The 1:1 call ended while its picker was open.
  useEffect(() => { if (!busy && pick?.peerId) closePicker(); }, [busy]);

  useEffect(() => { if (busy) { leave(); setInvite(null); } }, [busy, leave]);

  useEffect(() => {
    if (!socket) return;
    const onInvite = (p) => {
      if (room.current) return;
      const current = rtcRef.current;
      // Move over automatically only if we are on a call with the person who sent it.
      if (p.upgrade && current.callState === "connected" && Number(current.peer?.id) === Number(p.fromId)) {
        setUpgrade(p);
        current.endCall(false);
      } else if (!busy) setInvite(p);
    };
    const onLeft = ({ id }) => drop(id);
    const onSignal = async ({ from, name, data }) => {
      if (!local.current) return;
      try {
        const pc = connection(from, name);
        const queue = (pending.current[from] ||= []);
        if (data.candidate) {
          if (pc.remoteDescription) await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
          else queue.push(data.candidate);
          return;
        }
        const expected = data.sdp.type === "offer" ? "stable" : "have-local-offer";
        if (pc.answering || pc.signalingState !== expected) return;
        pc.answering = true;
        await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
        for (const c of queue.splice(0)) await pc.addIceCandidate(new RTCIceCandidate(c));
        if (data.sdp.type === "offer") {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          signal(from, { sdp: answer });
        }
      } catch (e) { console.warn("[group]", e.message); }
      finally { const pc = pcs.current.get(from); if (pc && !data.candidate) pc.answering = false; }
    };
    socket.on("group:incoming", onInvite);
    socket.on("group:signal", onSignal);
    socket.on("group:peer-left", onLeft);
    socket.on("disconnect", leave);
    return () => {
      socket.off("group:incoming", onInvite);
      socket.off("group:signal", onSignal);
      socket.off("group:peer-left", onLeft);
      socket.off("disconnect", leave);
    };
  }, [socket, busy, leave]);

  // Speaking effect: poll audio levels.
  useEffect(() => {
    if (!call) return;
    const timer = setInterval(async () => {
      const next = {};
      for (const [id, pc] of pcs.current) {
        try {
          (await pc.getStats()).forEach((r) => {
            if (r.kind !== "audio" || !(r.audioLevel > 0.02)) return;
            if (r.type === "inbound-rtp") next[id] = true;
            if (r.type === "media-source") next.me = true;
          });
        } catch {}
      }
      setTalking(next);
    }, 500);
    return () => clearInterval(timer);
  }, [call]);

  const toggle = (kind, on, set) => {
    local.current?.getTracks().filter((t) => t.kind === kind).forEach((t) => (t.enabled = !on));
    set(!on);
  };

  const tile = (width - 16 * 2 - 10) / 2;
  const video = call?.type === "video";
  const picking = !!pick || !call;
  const inCall = [...Object.keys(peers).map(Number), pick?.peerId];
  const limit = 7 - (call ? Object.keys(peers).length : pick?.peerId ? 1 : 0);
  const Tile = (id, name, stream, me) => (
    <View key={id} style={{ width: tile, height: video ? tile * 1.25 : tile, borderWidth: 2, borderColor: talking[id] ? "#22c55e" : "#ffffff1a", elevation: talking[id] ? 10 : 0, shadowColor: "#22c55e", shadowOpacity: talking[id] ? 0.9 : 0, shadowRadius: 12 }} className="rounded-3xl overflow-hidden bg-[#111827] items-center justify-center">
      {video && stream && (!me || cam) ? (
        <RTCView streamURL={stream.toURL()} objectFit="cover" mirror={me && front} style={{ width: "100%", height: "100%" }} />
      ) : (
        <Text className="text-4xl font-bold text-white">{name?.[0]?.toUpperCase()}</Text>
      )}
      <Text numberOfLines={1} className="absolute bottom-2 left-2 rounded-full bg-black/50 px-3 py-1 text-xs text-white">{name}</Text>
    </View>
  );

  return (
    <>
      {invite && (
        <View className="absolute top-14 left-4 right-4 flex-row items-center gap-3 rounded-3xl bg-[#111827] p-4" style={{ zIndex: 9999, elevation: 20 }}>
          <Text className="flex-1 text-white">{invite.fromName} · group {invite.type} call</Text>
          <Btn icon="close" color="#dc2626" onPress={() => setInvite(null)} />
          <Btn icon="call" color="#16a34a" onPress={() => join(invite.roomId, invite.type)} />
        </View>
      )}
      <Modal visible={!!(pick || call || error)} animationType="slide" onRequestClose={() => { if (call && pick) return closePicker(); leave(); closePicker(); }}>
        <View className="flex-1 bg-[#05070b] px-4 pt-12 pb-8">
          <Text className="mb-4 text-center text-lg font-bold text-white">
            {error || (picking ? `Select up to ${limit} (${ids.length})` : `Group call · ${Object.keys(peers).length + 1}/8`)}
          </Text>
          <ScrollView className="flex-1">
            {!picking ? (
              <View className="flex-row flex-wrap" style={{ gap: 10 }}>
                {Tile("me", "You", local.current, true)}
                {Object.entries(peers).map(([id, p]) => Tile(id, p.name, p.stream))}
              </View>
            ) : (
              !error && contacts.filter((c) => !c.status || ["accepted", "connected"].includes(c.status)).filter((c) => !inCall.includes(Number(c.db_id ?? c.id))).map((c) => {
                const id = Number(c.db_id ?? c.id);
                const on = ids.includes(id);
                return (
                  <Pressable key={id} onPress={() => setIds(on ? ids.filter((x) => x !== id) : ids.length < limit ? [...ids, id] : ids)} className={`mb-2 flex-row justify-between rounded-2xl p-4 ${on ? "bg-[#1d4ed8]" : "bg-[#111827]"}`}>
                    <Text className="text-white">{c.name || c.username}</Text>
                    {on && <Ionicons name="checkmark" size={18} color="#fff" />}
                  </Pressable>
                );
              })
            )}
          </ScrollView>
          <View className="flex-row justify-center gap-4 pt-3">
            {!picking ? (
              <>
                <Btn icon={mic ? "mic" : "mic-off"} onPress={() => toggle("audio", mic, setMic)} />
                <Btn icon={speaker ? "volume-high" : "volume-medium"} onPress={() => { InCallManager.setForceSpeakerphoneOn(speaker ? null : true); setSpeaker(!speaker); }} />
                {video && <Btn icon={cam ? "videocam" : "videocam-off"} onPress={() => toggle("video", cam, setCam)} />}
                {video && <Btn icon="camera-reverse" color={front ? "#ffffff1f" : "#2563eb"} onPress={() => { local.current?.getVideoTracks()[0]?._switchCamera(); setFront(!front); }} />}
                <Btn icon="person-add" onPress={() => addPeople(call.type)} />
                <Btn icon="call" color="#dc2626" onPress={leave} />
              </>
            ) : (
              <>
                <Btn icon="close" onPress={closePicker} />
                {!error && <Btn icon="checkmark" color="#16a34a" onPress={start} />}
              </>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}
