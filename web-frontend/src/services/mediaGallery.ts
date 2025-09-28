/**
 * Media Gallery Service for saving images and videos to device gallery
 * Supports multiple approaches for different platforms and browsers
 */

export interface SaveToGalleryOptions {
  filename?: string;
  showInstructions?: boolean;
}

export interface DeviceInfo {
  isMobile: boolean;
  isAndroid: boolean;
  isIOS: boolean;
  isInApp: boolean; // PWA or in-app browser
  supportsWebShare: boolean;
  supportsDownload: boolean;
}

class MediaGalleryService {
  /**
   * Detect device and browser capabilities
   */
  getDeviceInfo(): DeviceInfo {
    const userAgent = navigator.userAgent.toLowerCase();
    const isMobile =
      /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(
        userAgent
      );
    const isAndroid = /android/i.test(userAgent);
    const isIOS = /iphone|ipad|ipod/i.test(userAgent);
    const isInApp =
      /wv|webview/i.test(userAgent) ||
      window.matchMedia("(display-mode: standalone)").matches;
    const supportsWebShare = "share" in navigator;
    const supportsDownload = "download" in document.createElement("a");

    return {
      isMobile,
      isAndroid,
      isIOS,
      isInApp,
      supportsWebShare,
      supportsDownload,
    };
  }

  /**
   * Save media to gallery using the most appropriate method
   */
  async saveToGallery(
    mediaUrl: string,
    mimeType: string,
    options: SaveToGalleryOptions = {}
  ): Promise<void> {
    const deviceInfo = this.getDeviceInfo();
    const { filename = `media_${Date.now()}`, showInstructions = true } =
      options;

    try {
      // First, fetch the media file
      const response = await fetch(mediaUrl, {
        headers: {
          "ngrok-skip-browser-warning": "true",
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch media: ${response.statusText}`);
      }

      const blob = await response.blob();
      const file = new File([blob], filename, { type: mimeType });

      // Try different methods in order of preference
      if (await this.tryWebShare(file, deviceInfo)) {
        return; // Success with Web Share API
      }

      if (await this.tryDownload(blob, filename, deviceInfo)) {
        if (showInstructions && deviceInfo.isMobile) {
          this.showMobileSaveInstructions(deviceInfo);
        }
        return; // Success with download
      }

      // Fallback: manual save instructions
      this.showManualSaveInstructions(mediaUrl, deviceInfo);
    } catch (error) {
      console.error("Save to gallery failed:", error);
      throw new Error("Failed to save media to gallery");
    }
  }

  /**
   * Try to use Web Share API (best for mobile)
   */
  private async tryWebShare(
    file: File,
    deviceInfo: DeviceInfo
  ): Promise<boolean> {
    if (!deviceInfo.supportsWebShare) {
      return false;
    }

    try {
      // Check if we can share files
      if (navigator.canShare && !navigator.canShare({ files: [file] })) {
        return false;
      }

      await navigator.share({
        files: [file],
        title: "Save to Gallery",
        text: "Save this media to your device gallery",
      });

      return true;
    } catch (error) {
      console.log("Web Share API failed:", error);
      return false;
    }
  }

  /**
   * Try to download the file
   */
  private async tryDownload(
    blob: Blob,
    filename: string,
    deviceInfo: DeviceInfo
  ): Promise<boolean> {
    if (!deviceInfo.supportsDownload) {
      return false;
    }

    try {
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.style.display = "none";

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Clean up the object URL after a delay
      setTimeout(() => window.URL.revokeObjectURL(url), 1000);

      return true;
    } catch (error) {
      console.error("Download failed:", error);
      return false;
    }
  }

  /**
   * Show instructions for mobile devices after download
   */
  private showMobileSaveInstructions(deviceInfo: DeviceInfo): void {
    let instructions = "";

    if (deviceInfo.isIOS) {
      instructions = `
📱 iOS Instructions:
1. The file has been downloaded to your device
2. Open the Files app
3. Go to Downloads folder
4. Tap and hold the media file
5. Select "Save to Photos" to add to gallery
      `;
    } else if (deviceInfo.isAndroid) {
      instructions = `
🤖 Android Instructions:
1. The file has been downloaded to your device
2. Open your Downloads folder or File Manager
3. Find the downloaded media file
4. Tap to open it
5. Use "Add to Gallery" or "Save" option
      `;
    }

    if (instructions) {
      this.showNotification("Save to Gallery", instructions);
    }
  }

  /**
   * Show manual save instructions as fallback
   */
  private showManualSaveInstructions(
    _mediaUrl: string,
    deviceInfo: DeviceInfo
  ): void {
    let instructions = "";

    if (deviceInfo.isMobile) {
      instructions = `
📱 Manual Save Instructions:
1. Tap and hold on the media image/video
2. Select "Save to Photos" or "Download Image/Video"
3. The media will be saved to your gallery

Alternative:
1. Tap the download button
2. Follow the instructions to save from Downloads folder
      `;
    } else {
      instructions = `
💻 Desktop Instructions:
1. Right-click on the media
2. Select "Save image as..." or "Save video as..."
3. Choose your desired location
4. Click Save
      `;
    }

    this.showNotification("Manual Save Required", instructions);
  }

  /**
   * Show notification to user
   */
  private showNotification(title: string, message: string): void {
    // Try to use browser notifications first
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification(title, {
        body: message.replace(/\n/g, " ").substring(0, 200),
        icon: "/favicon.ico",
      });
    } else {
      // Fallback to alert
      alert(`${title}\n\n${message}`);
    }
  }

  /**
   * Request notification permission
   */
  async requestNotificationPermission(): Promise<boolean> {
    if ("Notification" in window) {
      const permission = await Notification.requestPermission();
      return permission === "granted";
    }
    return false;
  }

  /**
   * Copy media URL to clipboard
   */
  async copyToClipboard(mediaUrl: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(mediaUrl);
      return true;
    } catch (error) {
      console.error("Copy to clipboard failed:", error);
      return false;
    }
  }

  /**
   * Open media in new tab for manual saving
   */
  openInNewTab(mediaUrl: string): void {
    const newWindow = window.open(mediaUrl, "_blank");
    if (!newWindow) {
      // Popup blocked, show instructions
      this.showNotification(
        "Popup Blocked",
        "Please allow popups and try again, or right-click the media to save manually."
      );
    }
  }
}

// Export singleton instance
export const mediaGalleryService = new MediaGalleryService();
export default mediaGalleryService;
