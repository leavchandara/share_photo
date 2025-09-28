import { useState, useEffect } from "react";
import {
  hybridMediaService,
  MediaProtocol,
} from "../services/hybridMediaService";

interface ProtocolSwitcherProps {
  className?: string;
}

export const ProtocolSwitcher: React.FC<ProtocolSwitcherProps> = ({
  className = "",
}) => {
  const [currentProtocol, setCurrentProtocol] = useState<MediaProtocol>("http");
  const [protocolInfo, setProtocolInfo] = useState<{
    protocol: MediaProtocol;
    features: string[];
  }>({
    protocol: "http",
    features: [],
  });

  useEffect(() => {
    const info = hybridMediaService.getProtocolInfo();
    setProtocolInfo(info);
    setCurrentProtocol(info.protocol);
  }, []);

  const handleProtocolChange = (protocol: MediaProtocol) => {
    hybridMediaService.setProtocol(protocol);
    if (protocol === "grpc") {
      hybridMediaService.enableStreaming(true);
    }

    const info = hybridMediaService.getProtocolInfo();
    setProtocolInfo(info);
    setCurrentProtocol(protocol);
  };

  return (
    <div className={`bg-white rounded-lg shadow p-4 ${className}`}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900">
          Communication Protocol
        </h3>
        <div className="flex space-x-2">
          <button
            onClick={() => handleProtocolChange("http")}
            className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
              currentProtocol === "http"
                ? "bg-blue-100 text-blue-800 border-2 border-blue-300"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            📤 HTTP
          </button>
          <button
            onClick={() => handleProtocolChange("grpc")}
            className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
              currentProtocol === "grpc"
                ? "bg-green-100 text-green-800 border-2 border-green-300"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            🚀 gRPC-Web
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center">
          <span className="text-sm font-medium text-gray-600 min-w-[80px]">
            Active:
          </span>
          <span
            className={`text-sm font-semibold ${
              currentProtocol === "grpc" ? "text-green-600" : "text-blue-600"
            }`}
          >
            {currentProtocol === "grpc" ? "🚀 gRPC-Web" : "📤 HTTP REST"}
          </span>
        </div>

        <div className="mt-3">
          <span className="text-sm font-medium text-gray-600 block mb-1">
            Features:
          </span>
          <ul className="text-xs text-gray-500 space-y-1">
            {protocolInfo.features.map((feature, index) => (
              <li key={index} className="flex items-center">
                <span className="w-1 h-1 bg-gray-400 rounded-full mr-2"></span>
                {feature}
              </li>
            ))}
          </ul>
        </div>

        {currentProtocol === "grpc" && (
          <div className="mt-2 p-2 bg-amber-50 border border-amber-200 rounded-md">
            <p className="text-xs text-amber-700">
              <strong>Note:</strong> gRPC-Web requires a proxy server (like
              Envoy) to bridge HTTP/2 gRPC to browser-compatible HTTP/1.1.
              Currently falling back to HTTP endpoints with gRPC-style
              interfaces.
            </p>
          </div>
        )}

        {currentProtocol === "http" && (
          <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded-md">
            <p className="text-xs text-blue-700">
              <strong>HTTP REST:</strong> Standard browser-compatible API with
              immediate UI updates and SSE real-time synchronization.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
