import React, { useState } from "react";
import { MediaItem as MediaItemType } from "../types/media";
import { useMediaStore } from "../store/mediaStore";
import SaveToGalleryButton from "./SaveToGalleryButton";
import ConfirmDialog from "./ConfirmDialog";

interface MediaItemProps {
  media: MediaItemType;
  onDelete: () => void;
}

const MediaItem: React.FC<MediaItemProps> = ({ media, onDelete }) => {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const { selectedItems, toggleSelectItem } = useMediaStore();
  const isSelected = selectedItems.has(media.id);
  const isImage = media.mimetype?.startsWith("image/");

  // Create proper media URL using the API base URL
  const getMediaUrl = (mediaUrl: string) => {
    const API_BASE_URL =
      (import.meta as any).env?.VITE_API_URL ||
      "https://b7d241eb1980.ngrok-free.app";
    if (mediaUrl.startsWith("/api/")) {
      return API_BASE_URL + mediaUrl;
    }
    return mediaUrl;
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const mediaUrl = getMediaUrl(media.url);

  return (
    <>
      <div
        className={`bg-white rounded-lg shadow-md overflow-hidden border transition-all ${
          isSelected
            ? "border-primary-500 ring-2 ring-primary-200"
            : "border-gray-200 hover:shadow-lg"
        }`}
      >
        {/* Media preview */}
        <div className="relative aspect-square bg-gray-100">
          {isImage ? (
            <img
              src={mediaUrl}
              alt={media.originalFilename || media.filename}
              className="w-full h-full object-cover"
              loading="lazy"
              crossOrigin="anonymous"
              onError={(e) => {
                e.currentTarget.src =
                  "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHJlY3Qgd2lkdGg9IjI0IiBoZWlnaHQ9IjI0IiBmaWxsPSIjRjNGNEY2Ii8+CjxwYXRoIGQ9Ik0xMiAxNkM5Ljc5IDMuMDQgNiAxIDMuMDQgMyAzIDUuNzkgMyA4IDUuNzkgMTIgOCAxMkM1IDEyIDMgMTQuMjEgMyAxN0MxNyAxNyAxNSAxNyAxMiAxNloiIGZpbGw9IiM5Q0E0QUYiLz4KPC9zdmc+";
              }}
            />
          ) : (
            <div className="flex items-center justify-center h-full text-gray-400">
              <div className="text-center">
                <div className="text-4xl mb-2">📄</div>
                <div className="text-sm">
                  {media.mimetype?.split("/")[1]?.toUpperCase() || "FILE"}
                </div>
              </div>
            </div>
          )}

          {/* Selection checkbox */}
          <div className="absolute top-2 left-2">
            <label className="flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => toggleSelectItem(media.id)}
                className="sr-only"
              />
              <div
                className={`w-6 h-6 rounded border-2 flex items-center justify-center transition-colors ${
                  isSelected
                    ? "bg-primary-600 border-primary-600"
                    : "bg-white bg-opacity-80 border-gray-300 hover:bg-opacity-100"
                }`}
              >
                {isSelected && (
                  <svg
                    className="w-4 h-4 text-white"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                )}
              </div>
            </label>
          </div>

          {/* Device type indicator */}
          {media.deviceType && (
            <div className="absolute top-2 left-10">
              <div className="w-6 h-6 bg-white bg-opacity-80 rounded-full flex items-center justify-center text-xs">
                {media.deviceType === "android" ? "🤖" : "🍎"}
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="absolute top-2 right-2 flex gap-1">
            {/* Save to Gallery Button */}
            <SaveToGalleryButton
              mediaUrl={mediaUrl}
              filename={media.originalFilename || media.filename}
              mimeType={media.mimetype}
              className="w-8 h-8 bg-white bg-opacity-80 hover:bg-opacity-100 rounded-full flex items-center justify-center text-gray-600 hover:text-green-600 transition-colors"
            />

            {/* Download Button */}
            <button
              onClick={() => {
                // Download functionality using fetch to handle ngrok headers
                fetch(mediaUrl, {
                  headers: {
                    "ngrok-skip-browser-warning": "true",
                  },
                })
                  .then((response) => response.blob())
                  .then((blob) => {
                    const url = window.URL.createObjectURL(blob);
                    const link = document.createElement("a");
                    link.href = url;
                    link.download = media.originalFilename || media.filename;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    window.URL.revokeObjectURL(url);
                  })
                  .catch((err) => console.error("Download failed:", err));
              }}
              className="w-8 h-8 bg-white bg-opacity-80 hover:bg-opacity-100 rounded-full flex items-center justify-center text-gray-600 hover:text-blue-600 transition-colors"
              title="Download to device"
            >
              ⬇️
            </button>

            {/* Delete Button */}
            <button
              onClick={() => setShowDeleteConfirm(true)}
              className="w-8 h-8 bg-white bg-opacity-80 hover:bg-opacity-100 rounded-full flex items-center justify-center text-gray-600 hover:text-red-600 transition-colors"
              title="Delete"
            >
              🗑️
            </button>
          </div>
        </div>

        {/* Item info */}
        <div className="p-3">
          <h3
            className="font-medium text-sm text-gray-900 truncate"
            title={media.originalFilename || media.filename}
          >
            {media.originalFilename || media.filename}
          </h3>
          <div className="text-xs text-gray-500 mt-1 space-y-1">
            <div>Size: {formatFileSize(media.size || 0)}</div>
            <div>
              {new Date(media.createdAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </div>
            {media.deviceId && (
              <div className="truncate" title={media.deviceId}>
                Device: {media.deviceId.substring(0, 8)}...
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        title="Delete Media"
        message={`Are you sure you want to delete "${
          media.originalFilename || media.filename
        }"? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        type="danger"
        onConfirm={() => {
          setShowDeleteConfirm(false);
          onDelete();
        }}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </>
  );
};

export default MediaItem;
