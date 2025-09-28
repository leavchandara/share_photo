import { create } from "zustand";
import { MediaItem, MediaFilters, PaginationParams } from "../types/media";
import { MediaService } from "../services/api";
import {
  hybridMediaService,
  MediaProtocol,
} from "../services/hybridMediaService";
import {
  realtimeMediaService,
  MediaEventCallback,
  type MediaUpdateEvent,
} from "../services/realtimeMedia";

interface MediaStore {
  // State
  mediaItems: MediaItem[];
  selectedItems: Set<string>;
  isLoading: boolean;
  error: string | null;
  hasMore: boolean;
  total: number;
  filters: MediaFilters;

  // Upload state
  uploadProgress: Record<string, number>;
  uploadingFiles: Set<string>;

  // Real-time state
  isRealtimeConnected: boolean;
  realtimeUnsubscribe: (() => void) | null;
  statusInterval: NodeJS.Timeout | null;

  // Protocol state
  protocol: MediaProtocol;

  // Actions
  loadMedia: (params?: PaginationParams) => Promise<void>;
  fetchMedia: (params?: PaginationParams) => Promise<void>; // Added alias for consistency
  loadMoreMedia: () => Promise<void>;
  uploadMedia: (
    file: File,
    options?: { deviceId?: string; deviceType?: "android" | "ios" }
  ) => Promise<void>;
  deleteMedia: (id: string) => Promise<void>;
  toggleSelectItem: (id: string) => void;
  selectAllItems: () => void;
  clearSelection: () => void;
  setFilters: (filters: Partial<MediaFilters>) => void;
  clearError: () => void;

  // Protocol actions
  setProtocol: (protocol: MediaProtocol) => void;

  // Real-time actions
  connectRealtime: (deviceId?: string, deviceType?: "android" | "ios") => void;
  disconnectRealtime: () => void;
  forceRefresh: () => Promise<void>;
}

export const useMediaStore = create<MediaStore>((set, get) => ({
  // Initial state
  mediaItems: [],
  selectedItems: new Set(),
  isLoading: false,
  error: null,
  hasMore: true,
  total: 0,
  filters: {},
  uploadProgress: {},
  uploadingFiles: new Set(),

  // Real-time initial state
  isRealtimeConnected: false,
  realtimeUnsubscribe: null,
  statusInterval: null,

  // Protocol initial state
  protocol: "http" as MediaProtocol,

  // Load media items
  loadMedia: async (params = { offset: 0, limit: 20 }) => {
    const { filters } = get();

    set({ isLoading: true, error: null });

    try {
      const response = await MediaService.getMediaList({
        ...params,
        ...filters,
      });

      set({
        mediaItems:
          params.offset === 0
            ? response.items
            : [...get().mediaItems, ...response.items],
        total: response.total,
        hasMore: response.items.length === params.limit,
        isLoading: false,
      });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : "Failed to load media",
        isLoading: false,
      });
    }
  },

  // Alias for loadMedia for consistency with component usage
  fetchMedia: async (params = { page: 1, limit: 20 }) => {
    // Convert page-based params to offset-based for internal use
    const offsetParams = {
      offset: params.page ? (params.page - 1) * (params.limit || 20) : 0,
      limit: params.limit || 20,
    };
    return get().loadMedia(offsetParams);
  },

  // Load more media items (infinite scroll)
  loadMoreMedia: async () => {
    const { mediaItems, hasMore, isLoading } = get();

    if (!hasMore || isLoading) return;

    await get().loadMedia({
      offset: mediaItems.length,
      limit: 20,
    });
  },

  // Upload media with progress tracking
  uploadMedia: async (file, options = {}) => {
    const fileId = `${Date.now()}-${file.name}`;

    set((state) => ({
      uploadingFiles: new Set([...state.uploadingFiles, fileId]),
      uploadProgress: { ...state.uploadProgress, [fileId]: 0 },
    }));

    try {
      const uploadedMedia = await MediaService.uploadMedia(file, {
        ...options,
        onProgress: (progressEvent: any) => {
          const percentCompleted = Math.round(
            (progressEvent.loaded * 100) / (progressEvent.total || 1)
          );

          set((state) => ({
            uploadProgress: {
              ...state.uploadProgress,
              [fileId]: percentCompleted,
            },
          }));
        },
      });

      console.log(
        "✅ File uploaded successfully:",
        uploadedMedia.id,
        "- Adding to UI immediately for better UX..."
      );

      // IMMEDIATE UI UPDATE: Add the item right away instead of waiting for real-time
      const mediaItem: MediaItem = {
        id: uploadedMedia.id,
        filename: uploadedMedia.filename,
        originalFilename: uploadedMedia.originalFilename || file.name,
        mimetype: file.type || "application/octet-stream",
        size: file.size,
        url: uploadedMedia.url,
        createdAt: new Date().toISOString(),
        deviceId: options.deviceId,
        deviceType: options.deviceType,
        checksum: "",
      };

      set((state) => {
        // Check if item already exists to prevent duplicates
        const itemExists = state.mediaItems.some(
          (item) => item.id === uploadedMedia.id
        );

        if (!itemExists) {
          console.log("📤 Adding uploaded item to UI:", uploadedMedia.id);
          return {
            mediaItems: [mediaItem, ...state.mediaItems],
            total: state.total + 1,
          };
        }
        return state;
      });
    } catch (error) {
      set({
        error:
          error instanceof Error ? error.message : "Failed to upload media",
      });
    } finally {
      set((state) => {
        const newUploadingFiles = new Set(state.uploadingFiles);
        const newUploadProgress = { ...state.uploadProgress };

        newUploadingFiles.delete(fileId);
        delete newUploadProgress[fileId];

        return {
          uploadingFiles: newUploadingFiles,
          uploadProgress: newUploadProgress,
        };
      });
    }
  },

  // Delete media
  deleteMedia: async (id) => {
    try {
      console.log("🗑️ Starting delete for item:", id);
      await MediaService.deleteMedia(id);

      console.log(
        "✅ Delete API call successful for:",
        id,
        "- Removing from UI immediately for better UX..."
      );

      // IMMEDIATE UI UPDATE: Remove the item right away instead of waiting for real-time
      set((state) => {
        const itemExists = state.mediaItems.some((item) => item.id === id);

        if (itemExists) {
          console.log("🗑️ Removing deleted item from UI:", id);
          return {
            mediaItems: state.mediaItems.filter((item) => item.id !== id),
            selectedItems: new Set(
              [...state.selectedItems].filter((itemId) => itemId !== id)
            ),
            total: Math.max(0, state.total - 1),
          };
        }
        return state;
      });
    } catch (error) {
      console.error("❌ Delete API call failed:", error);
      set({
        error:
          error instanceof Error ? error.message : "Failed to delete media",
      });
    }
  }, // Selection management
  toggleSelectItem: (id) => {
    set((state) => {
      const newSelected = new Set(state.selectedItems);

      if (newSelected.has(id)) {
        newSelected.delete(id);
      } else {
        newSelected.add(id);
      }

      return { selectedItems: newSelected };
    });
  },

  selectAllItems: () => {
    set((state) => ({
      selectedItems: new Set(state.mediaItems.map((item) => item.id)),
    }));
  },

  clearSelection: () => {
    set({ selectedItems: new Set() });
  },

  // Filter management
  setFilters: (newFilters) => {
    set((state) => ({
      filters: { ...state.filters, ...newFilters },
    }));

    // Reload media with new filters
    get().loadMedia({ offset: 0, limit: 20 });
  },

  clearError: () => {
    set({ error: null });
  },

  // Real-time connection management
  connectRealtime: (deviceId?: string, deviceType?: "android" | "ios") => {
    const state = get();

    // Disconnect existing connection if any
    if (state.realtimeUnsubscribe) {
      state.realtimeUnsubscribe();
    }

    // Clear existing status interval
    if (state.statusInterval) {
      clearInterval(state.statusInterval);
    }

    // Update device info if provided
    if (deviceId && deviceType) {
      realtimeMediaService.updateDeviceInfo(deviceId, deviceType);
    }

    // Create event handler
    const handleRealtimeEvent: MediaEventCallback = (
      event: MediaUpdateEvent
    ) => {
      console.log("🔴 Real-time event received:", event);
      console.log("🔴 Event details:", {
        type: event.type,
        itemId: event.item?.id,
        timestamp: event.timestamp,
        deviceId: event.deviceId,
        deviceType: event.deviceType,
      });

      const currentState = get();

      switch (event.type) {
        case "MEDIA_ADDED":
          if (event.item) {
            console.log("Adding media item via real-time:", event.item.id);
            set((state) => {
              // Check if item already exists to prevent duplicates
              const itemExists = state.mediaItems.some(
                (item) => item.id === event.item!.id
              );

              if (itemExists) {
                console.log(
                  "Item already exists, skipping duplicate:",
                  event.item!.id
                );
                return state; // No change
              }

              return {
                mediaItems: [event.item!, ...state.mediaItems],
                total: state.total + 1,
              };
            });
          }
          break;

        case "MEDIA_DELETED":
          if (event.item) {
            console.log("Removing media item via real-time:", event.item.id);
            set((state) => {
              const itemExists = state.mediaItems.some(
                (item) => item.id === event.item!.id
              );

              if (!itemExists) {
                console.log("Item not found for deletion:", event.item!.id);
                return state; // No change
              }

              return {
                mediaItems: state.mediaItems.filter(
                  (item) => item.id !== event.item!.id
                ),
                selectedItems: new Set(
                  [...state.selectedItems].filter((id) => id !== event.item!.id)
                ),
                total: Math.max(0, state.total - 1),
              };
            });
          }
          break;

        case "MEDIA_UPDATED":
          if (event.item) {
            set((state) => ({
              mediaItems: state.mediaItems.map((item) =>
                item.id === event.item!.id ? event.item! : item
              ),
            }));
          }
          break;

        case "MEDIA_LIST_REFRESHED":
          // Reload the entire media list
          currentState.loadMedia({ offset: 0, limit: 20 });
          break;
      }
    };

    // Subscribe to real-time updates
    console.log("🔗 Connecting to real-time service...", {
      deviceId,
      deviceType,
    });
    console.log("🔗 Real-time service status:", {
      isConnected: realtimeMediaService.isConnectedToUpdates(),
      status: realtimeMediaService.getStatus(),
    });

    const unsubscribe = realtimeMediaService.subscribe(handleRealtimeEvent);

    // Update connection status periodically
    const statusInterval = setInterval(() => {
      const currentState = get();
      const isConnected = realtimeMediaService.isConnectedToUpdates();
      if (currentState.isRealtimeConnected !== isConnected) {
        console.log("🔄 Real-time connection status changed:", isConnected);
        set({ isRealtimeConnected: isConnected });
      }
    }, 2000);

    // Store interval and subscription
    set({
      realtimeUnsubscribe: unsubscribe,
      isRealtimeConnected: realtimeMediaService.isConnectedToUpdates(),
      statusInterval,
    });
  },

  disconnectRealtime: () => {
    const state = get();

    if (state.realtimeUnsubscribe) {
      console.log("🔌 Disconnecting from real-time service");
      state.realtimeUnsubscribe();
    }

    if (state.statusInterval) {
      clearInterval(state.statusInterval);
    }

    set({
      realtimeUnsubscribe: null,
      isRealtimeConnected: false,
      statusInterval: null,
    });
  },

  // Force refresh - useful for debugging and fallback
  forceRefresh: async () => {
    console.log("🔄 Force refreshing media list...");
    await get().loadMedia({ offset: 0, limit: 20 });
  },

  // Protocol management
  setProtocol: (protocol: MediaProtocol) => {
    hybridMediaService.setProtocol(protocol);
    set({ protocol });
    console.log(`📡 Store protocol switched to: ${protocol.toUpperCase()}`);
  },

  // Test real-time functionality
  testRealtimeConnection: () => {
    const state = get();
    console.log("🧪 Real-time connection test:", {
      isConnected: state.isRealtimeConnected,
      hasUnsubscribe: !!state.realtimeUnsubscribe,
      serviceConnected: realtimeMediaService.isConnectedToUpdates(),
      totalItems: state.total,
      mediaItemsCount: state.mediaItems.length,
      currentProtocol: state.protocol,
    });
    return state.isRealtimeConnected;
  },
}));
