import React, { useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, X } from "lucide-react";
import { useMediaStore } from "@/store/mediaStore";
import clsx from "clsx";

interface MediaUploaderProps {
  deviceId?: string;
  deviceType?: "android" | "ios";
  className?: string;
}

const MediaUploader: React.FC<MediaUploaderProps> = ({
  deviceId,
  deviceType,
  className,
}) => {
  const { uploadMedia, uploadProgress, uploadingFiles, error } =
    useMediaStore();

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      acceptedFiles.forEach((file) => {
        uploadMedia(file, { deviceId, deviceType });
      });
    },
    [uploadMedia, deviceId, deviceType]
  );

  const { getRootProps, getInputProps, isDragActive, isDragReject } =
    useDropzone({
      onDrop,
      accept: {
        "image/*": [".jpeg", ".jpg", ".png", ".heic"],
        "video/*": [".mp4", ".mov"],
      },
      maxSize: 100 * 1024 * 1024, // 100MB
      multiple: true,
    });

  return (
    <div className={clsx("space-y-4", className)}>
      {/* Upload Area */}
      <div
        {...getRootProps()}
        className={clsx(
          "border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors",
          "hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary-500",
          {
            "border-primary-500 bg-primary-50": isDragActive && !isDragReject,
            "border-red-500 bg-red-50": isDragReject,
            "border-gray-300": !isDragActive && !isDragReject,
          }
        )}
      >
        <input {...getInputProps()} />

        <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />

        <div>
          {isDragActive ? (
            isDragReject ? (
              <p className="text-red-600">
                Some files are not supported. Only images and videos are
                allowed.
              </p>
            ) : (
              <p className="text-primary-600 font-medium">
                Drop your files here...
              </p>
            )
          ) : (
            <div className="space-y-2">
              <p className="text-lg font-medium text-gray-700">
                Drop files here, or click to select
              </p>
              <p className="text-sm text-gray-500">
                Supports JPEG, PNG, HEIC images and MP4, MOV videos (up to
                100MB)
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Upload Progress */}
      {uploadingFiles.size > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-medium text-gray-700">
              Uploading {uploadingFiles.size} file
              {uploadingFiles.size !== 1 ? "s" : ""}...
            </h3>
            <span className="text-sm text-gray-500">
              {
                Array.from(uploadingFiles).filter(
                  (fileId) => (uploadProgress[fileId] || 0) === 100
                ).length
              }{" "}
              / {uploadingFiles.size} completed
            </span>
          </div>

          {Array.from(uploadingFiles).map((fileId) => {
            const progress = uploadProgress[fileId] || 0;
            const fileName = fileId.includes("-")
              ? fileId.split("-").slice(1).join("-")
              : fileId;

            return (
              <div key={fileId} className="bg-white rounded-lg border p-3">
                <div className="flex items-center justify-between mb-2">
                  <span
                    className="text-sm font-medium text-gray-700 truncate max-w-xs"
                    title={fileName}
                  >
                    {fileName}
                  </span>
                  <div className="flex items-center space-x-2">
                    <span className="text-sm text-gray-500">{progress}%</span>
                    {progress === 100 && (
                      <span className="text-green-600 text-sm">✓</span>
                    )}
                  </div>
                </div>

                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all duration-300 ${
                      progress === 100 ? "bg-green-500" : "bg-primary-500"
                    }`}
                    style={{
                      width: `${progress}%`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start">
          <X className="h-5 w-5 text-red-500 mt-0.5 mr-3" />
          <div>
            <p className="text-red-800 font-medium">Upload Error</p>
            <p className="text-red-600 text-sm mt-1">{error}</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default MediaUploader;
