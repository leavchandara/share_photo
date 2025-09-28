import React, { useState, useEffect } from "react";
import {
  Settings,
  Download,
  Trash2,
  RefreshCw,
  Save,
  CheckSquare,
  Square,
} from "lucide-react";
import MediaUploader from "./components/MediaUploader";
import MediaGrid from "./components/MediaGrid";
import ConfirmDialog from "./components/ConfirmDialog";
import { ProtocolSwitcher } from "./components/ProtocolSwitcher";
import { useMediaStore } from "./store/mediaStore";
import { mediaGalleryService } from "./services/mediaGallery";
import "./App.css";

const App: React.FC = () => {
  const [deviceId] = useState(
    () =>
      localStorage.getItem("deviceId") ||
      `web-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  );

  const [showSettings, setShowSettings] = useState(false);
  const [selectedDeviceType, setSelectedDeviceType] = useState<
    "android" | "ios"
  >("android");
  const [isSavingAll, setIsSavingAll] = useState(false);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);

  const {
    total,
    selectedItems,
    mediaItems,
    clearSelection,
    deleteMedia,
    clearError,
    loadMedia,
    isLoading,
    error,
    selectAllItems,
    connectRealtime,
    disconnectRealtime,
    isRealtimeConnected,
    forceRefresh,
  } = useMediaStore();

  // Save device ID to localStorage
  useEffect(() => {
    localStorage.setItem("deviceId", deviceId);
  }, [deviceId]);

  // Initialize real-time connection
  useEffect(() => {
    connectRealtime(deviceId, selectedDeviceType);

    // Cleanup on unmount
    return () => {
      disconnectRealtime();
    };
  }, [deviceId, selectedDeviceType, connectRealtime, disconnectRealtime]);

  const handleBulkDownload = async () => {
    // Implementation for bulk download
    const selectedIds = Array.from(selectedItems);
    for (const id of selectedIds) {
      try {
        const response = await fetch(`/api/media/${id}`);
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `media-${id}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      } catch (error) {
        console.error("Download failed:", error);
      }
    }
    clearSelection();
  };

  const handleBulkSaveToGallery = async () => {
    setIsSavingAll(true);
    const selectedIds = Array.from(selectedItems);
    let successCount = 0;
    let errorCount = 0;

    for (const id of selectedIds) {
      try {
        const mediaItem = mediaItems.find((item) => item.id === id);
        if (mediaItem) {
          await mediaGalleryService.saveToGallery(
            mediaItem.url,
            mediaItem.mimetype,
            { filename: mediaItem.filename, showInstructions: false }
          );
          successCount++;
        }
      } catch (error) {
        console.error(`Save to gallery failed for ${id}:`, error);
        errorCount++;
      }
    }

    setIsSavingAll(false);

    if (successCount > 0) {
      // Show success notification
      if ("Notification" in window && Notification.permission === "granted") {
        try {
          new Notification(`Saved ${successCount} media items to gallery!`, {
            icon: "/favicon.ico",
          });
        } catch (e) {
          alert(`Saved ${successCount} media items to gallery!`);
        }
      } else {
        alert(`Saved ${successCount} media items to gallery!`);
      }
    }

    if (errorCount > 0) {
      alert(
        `Failed to save ${errorCount} media items. Please try saving them individually.`
      );
    }

    clearSelection();
  };

  const handleBulkDelete = async () => {
    setShowBulkDeleteConfirm(true);
  };

  const confirmBulkDelete = async () => {
    const selectedIds = Array.from(selectedItems);
    for (const id of selectedIds) {
      await deleteMedia(id);
    }
    setShowBulkDeleteConfirm(false);
    clearSelection();
  };

  const handleRefresh = () => {
    loadMedia({ offset: 0, limit: 20 });
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Share Photo</h1>
              <p className="text-sm text-gray-500">
                Cross-platform media sharing
              </p>
            </div>

            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <div
                  className={`w-2 h-2 rounded-full ${
                    isRealtimeConnected ? "bg-green-500" : "bg-red-500"
                  }`}
                />
                <span className="text-xs text-gray-500">
                  {isRealtimeConnected ? "Live" : "Offline"}
                </span>
                {!isRealtimeConnected && (
                  <button
                    onClick={() => {
                      console.log("Manual reconnection requested");
                      disconnectRealtime();
                      setTimeout(
                        () => connectRealtime(deviceId, selectedDeviceType),
                        100
                      );
                    }}
                    className="text-xs text-blue-600 hover:text-blue-800 underline"
                  >
                    Reconnect
                  </button>
                )}
              </div>

              <span className="text-sm text-gray-500">{total} items total</span>

              <button
                onClick={handleRefresh}
                disabled={isLoading}
                className="inline-flex items-center px-3 py-2 text-sm font-medium rounded-md text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-4 w-4 mr-1 ${isLoading ? "animate-spin" : ""}`}
                />
                Refresh
              </button>

              <button
                onClick={() => setShowSettings(!showSettings)}
                className="inline-flex items-center px-3 py-2 text-sm font-medium rounded-md text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors"
              >
                <Settings className="h-4 w-4 mr-1" />
                Settings
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Settings Panel */}
        {showSettings && (
          <div className="bg-white rounded-lg shadow-sm border p-6 mb-8">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Settings</h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Device Type
                </label>
                <select
                  value={selectedDeviceType}
                  onChange={(e) =>
                    setSelectedDeviceType(e.target.value as "android" | "ios")
                  }
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                >
                  <option value="android">Android</option>
                  <option value="ios">iOS</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Device ID
                </label>
                <input
                  type="text"
                  value={deviceId}
                  readOnly
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm bg-gray-50 text-gray-500 sm:text-sm"
                />
              </div>

              <div>
                <ProtocolSwitcher />
              </div>
            </div>

            <div className="mt-6 p-4 bg-gray-50 rounded-lg">
              <h3 className="text-sm font-medium text-gray-900 mb-3">
                Real-Time Status
              </h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-700">
                    Connection Status:
                  </span>
                  <div className="flex items-center space-x-2">
                    <div
                      className={`w-2 h-2 rounded-full ${isRealtimeConnected ? "bg-green-500" : "bg-red-500"}`}
                    />
                    <span className="text-sm text-gray-600">
                      {isRealtimeConnected ? "Connected" : "Disconnected"}
                    </span>
                  </div>
                </div>

                <div className="flex space-x-2">
                  <button
                    onClick={() => {
                      console.log("🔄 Manual reconnection requested");
                      disconnectRealtime();
                      setTimeout(
                        () => connectRealtime(deviceId, selectedDeviceType),
                        500
                      );
                    }}
                    className="px-3 py-1 text-xs bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition-colors"
                  >
                    Reconnect
                  </button>

                  <button
                    onClick={() => {
                      console.log("📊 Current state:", {
                        connected: isRealtimeConnected,
                        totalItems: total,
                        selectedItems: selectedItems.size,
                      });
                    }}
                    className="px-3 py-1 text-xs bg-gray-100 text-gray-700 rounded hover:bg-gray-200 transition-colors"
                  >
                    Debug Info
                  </button>

                  <button
                    onClick={async () => {
                      try {
                        console.log("🧪 Sending test broadcast...");
                        const response = await fetch(
                          "https://b7d241eb1980.ngrok-free.app/api/media/test-broadcast",
                          {
                            method: "POST",
                            headers: {
                              "Content-Type": "application/json",
                              "ngrok-skip-browser-warning": "true",
                            },
                            body: JSON.stringify({ message: "test" }),
                          }
                        );
                        const result = await response.json();
                        console.log("🧪 Test broadcast result:", result);
                      } catch (error) {
                        console.error("❌ Test broadcast failed:", error);
                      }
                    }}
                    className="px-3 py-1 text-xs bg-green-100 text-green-700 rounded hover:bg-green-200 transition-colors"
                  >
                    Test SSE
                  </button>

                  <button
                    onClick={async () => {
                      console.log("🔄 Force refreshing media list...");
                      await forceRefresh();
                      console.log("✅ Force refresh completed");
                    }}
                    className="px-3 py-1 text-xs bg-purple-100 text-purple-700 rounded hover:bg-purple-200 transition-colors"
                  >
                    Force Refresh
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Error Display */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <div className="flex items-start">
              <div className="flex-1">
                <h3 className="text-red-800 font-medium">Error</h3>
                <p className="text-red-600 text-sm mt-1">{error}</p>
              </div>
              <button
                onClick={clearError}
                className="text-red-500 hover:text-red-700"
              >
                ×
              </button>
            </div>
          </div>
        )}

        {/* Media Uploader */}
        <div className="mb-8">
          <MediaUploader deviceId={deviceId} deviceType={selectedDeviceType} />
        </div>

        {/* Selection Controls */}
        {mediaItems.length > 0 && (
          <div className="bg-white rounded-lg shadow-sm border p-4 mb-6">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-700">
                Selection Controls
              </span>

              <div className="flex space-x-2">
                <button
                  onClick={selectAllItems}
                  className="inline-flex items-center px-3 py-1.5 text-sm font-medium rounded-md text-blue-600 bg-blue-50 hover:bg-blue-100 transition-colors"
                >
                  <CheckSquare className="h-4 w-4 mr-1" />
                  Select All ({mediaItems.length})
                </button>

                <button
                  onClick={clearSelection}
                  disabled={selectedItems.size === 0}
                  className="inline-flex items-center px-3 py-1.5 text-sm font-medium rounded-md text-gray-600 bg-gray-50 hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Square className="h-4 w-4 mr-1" />
                  Select None
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Bulk Actions */}
        {selectedItems.size > 0 && (
          <div className="bg-white rounded-lg shadow-sm border p-4 mb-6">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-700">
                {selectedItems.size} items selected
              </span>

              <div className="flex space-x-2">
                <button
                  onClick={handleBulkSaveToGallery}
                  disabled={isSavingAll}
                  className="inline-flex items-center px-3 py-1.5 text-sm font-medium rounded-md text-green-600 bg-green-50 hover:bg-green-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Save className="h-4 w-4 mr-1" />
                  {isSavingAll ? "Saving..." : "Save All to Gallery"}
                </button>

                <button
                  onClick={handleBulkDownload}
                  className="inline-flex items-center px-3 py-1.5 text-sm font-medium rounded-md text-primary-600 bg-primary-50 hover:bg-primary-100 transition-colors"
                >
                  <Download className="h-4 w-4 mr-1" />
                  Download All
                </button>

                <button
                  onClick={handleBulkDelete}
                  className="inline-flex items-center px-3 py-1.5 text-sm font-medium rounded-md text-red-600 bg-red-50 hover:bg-red-100 transition-colors"
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  Delete All
                </button>

                <button
                  onClick={clearSelection}
                  className="inline-flex items-center px-3 py-1.5 text-sm font-medium rounded-md text-gray-600 bg-gray-50 hover:bg-gray-100 transition-colors"
                >
                  Clear Selection
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Media Grid */}
        <div
          className="bg-white rounded-lg shadow-sm border"
          style={{ minHeight: "400px" }}
        >
          <div className="p-6">
            <MediaGrid />
          </div>
        </div>
      </div>

      {/* Bulk Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showBulkDeleteConfirm}
        title="Delete Selected Media"
        message={`Are you sure you want to delete ${selectedItems.size} selected items? This action cannot be undone.`}
        confirmText="Delete All"
        cancelText="Cancel"
        type="danger"
        onConfirm={confirmBulkDelete}
        onCancel={() => setShowBulkDeleteConfirm(false)}
      />
    </div>
  );
};

export default App;
