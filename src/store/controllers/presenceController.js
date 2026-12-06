// src/store/controllers/presenceController.js
import { getChatSocket } from "../../lib/socket/socketClient";

class PresenceController {
  start() {
    this.timer = setInterval(() => {
      const s = getChatSocket();
      if (s.connected) s.emit("ping");
    }, 25000);
  }
  stop() {
    clearInterval(this.timer);
  }
}
export const presenceController = new PresenceController();