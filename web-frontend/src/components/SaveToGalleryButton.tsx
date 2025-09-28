import React, { useState } from "react";
import { mediaGalleryService, DeviceInfo } from "../services/mediaGallery";

interface SaveToGalleryButtonProps {
  mediaUrl: string;
  filename: string;
  mimeType: string;
  className?: string;
  showText?: boolean;
}

const SaveToGalleryButton: React.FC<SaveToGalleryButtonProps> = ({
  mediaUrl,
  filename,
  mimeType,
  className = "",
  showText = false,
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [deviceInfo, setDeviceInfo] = useState<DeviceInfo | null>(null);

  React.useEffect(() => {
    setDeviceInfo(mediaGalleryService.getDeviceInfo());
  }, []);

  const handleSaveToGallery = async () => {
    if (isLoading) return;

    setIsLoading(true);

    try {
      await mediaGalleryService.saveToGallery(mediaUrl, mimeType, {
        filename,
        showInstructions: true,
      });

      // Show success message
      if (deviceInfo?.isMobile) {
        alert(
          "📱 Media saved! Check your gallery or follow the instructions shown."
        );
      } else {
        alert("💾 Media saved to your downloads folder!");
      }
    } catch (error) {
      console.error("Save to gallery failed:", error);

      // Fallback: open in new tab
      try {
        mediaGalleryService.openInNewTab(mediaUrl);
        alert(
          "📂 Media opened in new tab. Right-click to save to your device."
        );
      } catch (fallbackError) {
        alert(
          "❌ Save failed. Please try right-clicking the media to save manually."
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  const getButtonContent = () => {
    if (isLoading) {
      return (
        <>
          <div className="animate-spin w-4 h-4 border-2 border-current border-t-transparent rounded-full"></div>
          {showText && <span className="ml-2">Saving...</span>}
        </>
      );
    }

    const emoji = deviceInfo?.isMobile ? "📱" : "💾";
    return (
      <>
        <span>{emoji}</span>
        {showText && <span className="ml-2">Save to Gallery</span>}
      </>
    );
  };

  const getTitle = () => {
    if (deviceInfo?.isMobile) {
      if (deviceInfo.supportsWebShare) {
        return "Save to gallery using share menu";
      }
      return "Download and save to gallery";
    }
    return "Download to computer";
  };

  return (
    <button
      onClick={handleSaveToGallery}
      disabled={isLoading}
      className={`
        flex items-center justify-center
        transition-colors duration-200
        disabled:opacity-50 disabled:cursor-not-allowed
        ${className}
      `}
      title={getTitle()}
      aria-label="Save to gallery"
    >
      {getButtonContent()}
    </button>
  );
};

export default SaveToGalleryButton;
