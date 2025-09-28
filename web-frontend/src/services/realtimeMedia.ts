import { MediaItem } from "../types/media";

export interface MediaUpdateEvent {
  type:
    | "MEDIA_ADDED"
    | "MEDIA_DELETED"
    | "MEDIA_UPDATED"
    | "MEDIA_LIST_REFRESHED";
  item?: MediaItem;
  timestamp: number;
  deviceId?: string;
  deviceType?: string;
}

export type MediaEventCallback = (event: MediaUpdateEvent) => void;

class RealtimeMediaService {
  private eventSource: EventSource | null = null;
  private callbacks: Set<MediaEventCallback> = new Set();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private reconnectDelay = 2000;
  private isConnected = false;
  private deviceId: string | null = null;
  private deviceType: string | null = null;
  private connectionAttemptCount = 0;

  constructor() {
    this.deviceId = localStorage.getItem("deviceId");
    this.deviceType = localStorage.getItem("selectedDeviceType") || "android";
    console.log("🔧 RealtimeMediaService constructor:", {
      deviceId: this.deviceId,
      deviceType: this.deviceType,
    });
  }

  /**
   * Connect to the real-time media updates stream
   */
  connect(): void {
    if (this.eventSource?.readyState === EventSource.OPEN) {
      console.log("✅ Already connected to real-time updates");
      return;
    }

    this.disconnect();
    this.connectionAttemptCount++;

    try {
      const API_BASE_URL =
        (import.meta as any).env?.VITE_API_URL ||
        "https://b7d241eb1980.ngrok-free.app";

      // Simplified connection - no device filtering for better compatibility
      const url = `${API_BASE_URL}/api/media/events`;

      console.log(
        "🔗 Connecting to SSE (attempt #" + this.connectionAttemptCount + "):",
        url
      );

      this.eventSource = new EventSource(url);

      // Connection opened
      this.eventSource.onopen = (event) => {
        console.log("✅ SSE Connection OPENED:", event);
        this.isConnected = true;
        this.reconnectAttempts = 0;
        console.log("✅ Real-time updates are now active!");
      };

      // Message received
      this.eventSource.onmessage = (event) => {
        try {
          console.log("📨 SSE Raw message received:", event);
          console.log("📨 Message data:", event.data);
          console.log("📨 Message type:", event.type);

          const data = JSON.parse(event.data) as MediaUpdateEvent;
          console.log("📨 Parsed event:", data);

          this.notifyCallbacks(data);
        } catch (error) {
          console.error("❌ Error parsing SSE message:", error);
          console.error("❌ Raw event data:", event.data);
        }
      };

      // Connection error
      this.eventSource.onerror = (event) => {
        console.error("❌ SSE Connection ERROR:", event);
        console.error(
          "❌ EventSource readyState:",
          this.eventSource?.readyState
        );
        console.error("❌ EventSource url:", this.eventSource?.url);

        this.isConnected = false;

        // Don't reconnect immediately if we're in connecting state
        if (this.eventSource?.readyState === EventSource.CONNECTING) {
          console.log("⏳ Still connecting, waiting...");
          return;
        }

        this.handleConnectionError();
      };

      // Listen for specific event types (backup method)
      this.eventSource.addEventListener("media_added", (event) => {
        console.log("📨 Specific event: media_added", event);
        this.handleSpecificMediaEvent("MEDIA_ADDED", event);
      });

      this.eventSource.addEventListener("media_deleted", (event) => {
        console.log("📨 Specific event: media_deleted", event);
        this.handleSpecificMediaEvent("MEDIA_DELETED", event);
      });
    } catch (error) {
      console.error("❌ Error creating EventSource:", error);
      this.handleConnectionError();
    }
  }

  /**
   * Disconnect from the real-time updates stream
   */
  disconnect(): void {
    if (this.eventSource) {
      console.log("🔌 Disconnecting from SSE...");
      this.eventSource.close();
      this.eventSource = null;
      this.isConnected = false;
    }
  }

  /**
   * Subscribe to real-time media updates
   */
  subscribe(callback: MediaEventCallback): () => void {
    console.log("🔌 Adding SSE subscription callback");
    this.callbacks.add(callback);

    // Auto-connect when first callback is added
    if (this.callbacks.size === 1) {
      console.log("🚀 Starting SSE connection (first subscriber)");
      this.connect();
    } else {
      console.log(`📊 Total SSE subscribers: ${this.callbacks.size}`);
    }

    // Return unsubscribe function
    return () => {
      console.log("🔌 Removing SSE subscription callback");
      this.callbacks.delete(callback);

      // Auto-disconnect when no more callbacks
      if (this.callbacks.size === 0) {
        console.log("🛑 Disconnecting SSE (no more subscribers)");
        this.disconnect();
      }
    };
  }

  /**
   * Check if currently connected
   */
  isConnectedToUpdates(): boolean {
    const connected =
      this.isConnected && this.eventSource?.readyState === EventSource.OPEN;
    console.log("🔍 Connection check:", {
      isConnected: this.isConnected,
      readyState: this.eventSource?.readyState,
      finalResult: connected,
    });
    return connected;
  }

  /**
   * Manually trigger a reconnection
   */
  reconnect(): void {
    console.log("🔄 Manual reconnection requested");
    this.disconnect();
    setTimeout(() => {
      this.connect();
    }, 1000);
  }

  /**
   * Update device information for filtering
   */
  updateDeviceInfo(deviceId: string, deviceType: "android" | "ios"): void {
    console.log("🔧 Updating device info:", { deviceId, deviceType });

    const needsReconnect =
      this.deviceId !== deviceId || this.deviceType !== deviceType;

    this.deviceId = deviceId;
    this.deviceType = deviceType;

    localStorage.setItem("deviceId", deviceId);
    localStorage.setItem("selectedDeviceType", deviceType);

    if (needsReconnect && this.isConnected) {
      console.log("🔄 Reconnecting due to device info change");
      this.reconnect();
    }
  }

  private handleSpecificMediaEvent(
    type: MediaUpdateEvent["type"],
    event: MessageEvent
  ): void {
    try {
      console.log(`🎯 Handling specific ${type} event:`, event.data);
      const eventData = JSON.parse(event.data);
      const mediaEvent: MediaUpdateEvent = {
        type,
        item: eventData.item,
        timestamp: eventData.timestamp || Date.now(),
        deviceId: eventData.deviceId,
        deviceType: eventData.deviceType,
      };

      console.log(`🎯 Parsed ${type} event:`, mediaEvent);
      this.notifyCallbacks(mediaEvent);
    } catch (error) {
      console.error(`❌ Error parsing ${type} event:`, error);
    }
  }

  private notifyCallbacks(event: MediaUpdateEvent): void {
    console.log(`🔔 Broadcasting event to ${this.callbacks.size} callbacks:`, {
      type: event.type,
      itemId: event.item?.id,
      fromDevice: event.deviceId,
      toClient: this.deviceId,
      timestamp: event.timestamp,
    });

    let callbackIndex = 0;
    this.callbacks.forEach((callback) => {
      try {
        callbackIndex++;
        console.log(`🔔 Calling callback #${callbackIndex}`);
        callback(event);
        console.log(`✅ Callback #${callbackIndex} completed`);
      } catch (error) {
        console.error(`❌ Error in callback #${callbackIndex}:`, error);
      }
    });
  }

  private handleConnectionError(): void {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = Math.min(
        this.reconnectDelay * this.reconnectAttempts,
        30000
      );

      console.log(
        `🔄 Scheduling reconnection attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts} in ${delay}ms`
      );

      setTimeout(() => {
        if (this.callbacks.size > 0) {
          console.log("🔄 Attempting reconnection...");
          this.connect();
        } else {
          console.log("🔄 No subscribers, skipping reconnection");
        }
      }, delay);
    } else {
      console.error(
        "❌ Max reconnection attempts reached. Connection failed permanently."
      );
    }
  }

  // Debug method
  getStatus() {
    return {
      isConnected: this.isConnected,
      readyState: this.eventSource?.readyState,
      url: this.eventSource?.url,
      callbackCount: this.callbacks.size,
      reconnectAttempts: this.reconnectAttempts,
      connectionAttempts: this.connectionAttemptCount,
      deviceId: this.deviceId,
      deviceType: this.deviceType,
    };
  }
}

// Export singleton instance
export const realtimeMediaService = new RealtimeMediaService();
export default realtimeMediaService;
