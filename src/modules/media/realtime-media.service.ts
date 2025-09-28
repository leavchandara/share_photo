import { Injectable, Logger } from "@nestjs/common";
import { Subject, Observable } from "rxjs";
import { filter } from "rxjs/operators";

export interface MediaUpdateEvent {
  type:
    | "MEDIA_ADDED"
    | "MEDIA_DELETED"
    | "MEDIA_UPDATED"
    | "MEDIA_LIST_REFRESHED";
  item?: {
    id: string;
    filename: string;
    originalFilename?: string;
    mimetype: string;
    size: number;
    url: string;
    createdAt: string; // Changed to string to match MediaItem interface
    deviceId?: string;
    deviceType?: string;
    checksum?: string;
  };
  timestamp: number;
  deviceId?: string;
  deviceType?: string;
}

export interface MediaSubscription {
  deviceId?: string;
  deviceType?: string;
  subject: Subject<MediaUpdateEvent>;
}

@Injectable()
export class RealtimeMediaService {
  private readonly logger = new Logger(RealtimeMediaService.name);
  private readonly subscriptions = new Map<string, MediaSubscription>();
  private readonly eventSubject = new Subject<MediaUpdateEvent>();

  constructor() {
    this.logger.log("RealtimeMediaService initialized");
  }

  /**
   * Subscribe to media updates for a specific device or all updates
   */
  subscribe(
    deviceId?: string,
    deviceType?: string
  ): Observable<MediaUpdateEvent> {
    const subscriptionId = this.generateSubscriptionId(deviceId, deviceType);
    const subject = new Subject<MediaUpdateEvent>();

    const subscription: MediaSubscription = {
      deviceId,
      deviceType,
      subject,
    };

    this.subscriptions.set(subscriptionId, subscription);

    this.logger.debug(
      `New subscription created: ${subscriptionId} for device: ${deviceId}, type: ${deviceType}`
    );

    // Subscribe to global events and filter based on device criteria
    const eventSubscription = this.eventSubject
      .pipe(
        filter((event) => {
          const shouldReceive = this.shouldReceiveEvent(
            event,
            deviceId,
            deviceType
          );
          this.logger.debug(
            `Event filter result for ${subscriptionId}: ${shouldReceive} (event: ${event.type}, item: ${event.item?.id})`
          );
          return shouldReceive;
        })
      )
      .subscribe((event) => {
        this.logger.debug(
          `Forwarding event to subscription ${subscriptionId}:`,
          event
        );
        subject.next(event);
      });

    // Clean up when subscription ends
    const observable = subject.asObservable();
    const originalSubscribe = observable.subscribe.bind(observable);

    observable.subscribe = (observer: any) => {
      const sub = originalSubscribe(observer);
      const originalUnsubscribe = sub.unsubscribe.bind(sub);

      sub.unsubscribe = () => {
        this.logger.debug(`Subscription ended: ${subscriptionId}`);
        this.subscriptions.delete(subscriptionId);
        eventSubscription.unsubscribe();
        originalUnsubscribe();
      };

      return sub;
    };

    return observable;
  }

  /**
   * Broadcast a media event to all relevant subscribers
   */
  broadcastEvent(event: Omit<MediaUpdateEvent, "timestamp">): void {
    const fullEvent: MediaUpdateEvent = {
      ...event,
      timestamp: Date.now(),
    };

    this.logger.log(
      `🔊 Broadcasting event: ${fullEvent.type} for item: ${fullEvent.item?.id} to ${this.subscriptions.size} subscribers`
    );

    // Debug: Log all active subscriptions
    this.logger.debug("Active subscriptions:", this.getSubscriptionsInfo());

    this.eventSubject.next(fullEvent);

    this.logger.log(
      `✅ Event broadcast completed. Event sent to eventSubject.`
    );
  }

  /**
   * Broadcast media added event
   */
  broadcastMediaAdded(item: MediaUpdateEvent["item"]): void {
    this.broadcastEvent({
      type: "MEDIA_ADDED",
      item,
      deviceId: item?.deviceId,
      deviceType: item?.deviceType,
    });
  }

  /**
   * Broadcast media deleted event
   */
  broadcastMediaDeleted(item: MediaUpdateEvent["item"]): void {
    this.broadcastEvent({
      type: "MEDIA_DELETED",
      item,
      deviceId: item?.deviceId,
      deviceType: item?.deviceType,
    });
  }

  /**
   * Broadcast media updated event
   */
  broadcastMediaUpdated(item: MediaUpdateEvent["item"]): void {
    this.broadcastEvent({
      type: "MEDIA_UPDATED",
      item,
      deviceId: item?.deviceId,
      deviceType: item?.deviceType,
    });
  }

  /**
   * Broadcast list refresh event (when bulk operations occur)
   */
  broadcastListRefresh(deviceId?: string, deviceType?: string): void {
    this.broadcastEvent({
      type: "MEDIA_LIST_REFRESHED",
      deviceId,
      deviceType,
    });
  }

  /**
   * Get active subscription count
   */
  getSubscriptionCount(): number {
    return this.subscriptions.size;
  }

  /**
   * Get active subscriptions info
   */
  getSubscriptionsInfo(): Array<{
    id: string;
    deviceId?: string;
    deviceType?: string;
  }> {
    return Array.from(this.subscriptions.entries()).map(([id, sub]) => ({
      id,
      deviceId: sub.deviceId,
      deviceType: sub.deviceType,
    }));
  }

  private generateSubscriptionId(
    deviceId?: string,
    deviceType?: string
  ): string {
    return `sub_${Date.now()}_${Math.random().toString(36).substr(2, 9)}_${deviceId || "any"}_${deviceType || "any"}`;
  }

  private shouldReceiveEvent(
    event: MediaUpdateEvent,
    subscriberDeviceId?: string,
    subscriberDeviceType?: string
  ): boolean {
    // For cross-device synchronization, send all media events to all devices
    // This ensures that uploads/deletes from one device appear on all other devices

    this.logger.debug(
      `Filtering event ${event.type} from device ${event.deviceId}/${event.deviceType} for subscriber ${subscriberDeviceId}/${subscriberDeviceType}`
    );

    // Always send media events to all subscribers for cross-device sync
    if (
      [
        "MEDIA_ADDED",
        "MEDIA_DELETED",
        "MEDIA_UPDATED",
        "MEDIA_LIST_REFRESHED",
      ].includes(event.type)
    ) {
      this.logger.debug(
        `Sending ${event.type} event to all devices for cross-device sync`
      );
      return true;
    }

    // For other event types, use the original filtering logic
    // If subscriber didn't specify device filters, receive all events
    if (!subscriberDeviceId && !subscriberDeviceType) {
      return true;
    }

    // If event doesn't have device info, send to all subscribers
    if (!event.deviceId && !event.deviceType) {
      return true;
    }

    // Check device ID match
    if (
      subscriberDeviceId &&
      event.deviceId &&
      subscriberDeviceId !== event.deviceId
    ) {
      return false;
    }

    // Check device type match
    if (
      subscriberDeviceType &&
      event.deviceType &&
      subscriberDeviceType !== event.deviceType
    ) {
      return false;
    }

    return true;
  }
}
