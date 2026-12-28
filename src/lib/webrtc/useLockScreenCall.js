import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, BackHandler } from "react-native";
import IncomingCall from "../../../modules/incoming-call";

// How long to wait for the answered call to reach JS (cold start + socket).
const WAIT_FOR_CALL_MS = 20000;

/** True while the app is showing over the lock screen for an answered call. */
export function useLockScreenCall(callState) {
  const [locked, setLocked] = useState(() => IncomingCall.isLockScreenCall());
  const sawCall = useRef(false);

  useEffect(() => {
    const check = () => {
      if (IncomingCall.isLockScreenCall()) setLocked(true);
    };
    check();
    const action = IncomingCall.addActionListener(check);
    const appState = AppState.addEventListener("change", check);
    return () => {
      action.remove();
      appState.remove();
    };
  }, []);

  const finish = useCallback(() => {
    sawCall.current = false;
    IncomingCall.endLockScreenCall();
    // Keep the app hidden until the lock screen is back on top.
    setTimeout(() => setLocked(IncomingCall.isLockScreenCall()), 500);
  }, []);

  useEffect(() => {
    if (!locked) return;

    if (callState !== "idle") {
      sawCall.current = true;
      return;
    }

    if (sawCall.current) {
      finish();
      return;
    }

    const timer = setTimeout(finish, WAIT_FOR_CALL_MS);
    return () => clearTimeout(timer);
  }, [locked, callState, finish]);

  useEffect(() => {
    if (!locked) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => true);
    return () => back.remove();
  }, [locked]);

  return locked;
}
