# Share Photo - gRPC Web Client Implementation

## 🚀 Overview

This web frontend now supports **dual-protocol architecture**:

- **HTTP REST API** - Standard browser-compatible requests
- **gRPC-Web** - High-performance Protocol Buffer communication

## 📡 Protocol Architecture

### Server Side (NestJS)

- **HTTP Server** (port 3000): REST API endpoints
- **gRPC Server** (port 50051): Native gRPC with streaming
- **Hybrid Controller**: Supports both protocols simultaneously

### Client Side (React + TypeScript)

- **HTTP Service**: `MediaService` (existing REST API client)
- **gRPC Service**: `MediaGrpcClient` (new gRPC-Web client)
- **Hybrid Service**: `HybridMediaService` (protocol switcher)

## 🔧 Implementation Details

### Files Structure

```
src/
├── proto/
│   ├── media_service.proto      # Protocol Buffer schema (copied from server)
│   └── mediaService.ts          # TypeScript interfaces (manually generated)
├── services/
│   ├── api.ts                   # HTTP REST client (existing)
│   ├── grpcMediaService.ts      # gRPC-Web client (new)
│   └── hybridMediaService.ts    # Protocol switcher (new)
├── components/
│   └── ProtocolSwitcher.tsx     # UI to switch protocols (new)
└── store/
    └── mediaStore.ts            # Enhanced with protocol support (modified)
```

### Key Technologies

- **gRPC-Web**: Browser-compatible gRPC implementation
- **Protocol Buffers**: Efficient binary serialization
- **TypeScript**: Type-safe gRPC interfaces
- **Streaming**: Bidirectional data transfer (server-side ready)

## 🎯 Protocol Features

### HTTP REST

- ✅ **Browser Native**: No additional setup required
- ✅ **Human Readable**: JSON payloads, easy debugging
- ✅ **Immediate UI Updates**: Instant feedback after operations
- ✅ **Server-Sent Events**: Real-time synchronization

### gRPC-Web

- ✅ **High Performance**: Binary Protocol Buffers
- ✅ **Type Safety**: Generated TypeScript interfaces
- ✅ **Streaming Ready**: Prepared for bidirectional streams
- ⚠️ **Proxy Required**: Needs gRPC-Web proxy (Envoy) for full functionality

## 🔄 Current Implementation Status

### ✅ Completed

- TypeScript interfaces from Protocol Buffers
- gRPC-Web client service
- Hybrid service with protocol switching
- UI component for protocol selection
- Integration with existing media store
- Fallback HTTP implementation for gRPC methods

### 🚧 Limitations

- **No Real Streaming**: Browsers don't support native gRPC
- **HTTP Fallback**: gRPC methods currently use HTTP endpoints
- **Proxy Requirement**: Full gRPC-Web needs Envoy or similar proxy

### 🎯 Future Enhancements

- Set up gRPC-Web proxy server (Envoy)
- Implement true streaming uploads/downloads
- Add client-side chunk management
- Performance comparison dashboard

## 🚀 Usage Examples

### Switch Protocols in UI

```tsx
import { ProtocolSwitcher } from "./components/ProtocolSwitcher";

// Add to settings panel
<ProtocolSwitcher />;
```

### Use Specific Protocol in Code

```typescript
import {
  MediaServiceHTTP,
  MediaServiceGRPC,
} from "./services/hybridMediaService";

// Force HTTP
const result = await MediaServiceHTTP.uploadMedia(file);

// Force gRPC-Web
const result = await MediaServiceGRPC.uploadMedia(file);
```

### Protocol-Aware Store

```typescript
import { useMediaStore } from "./store/mediaStore";

const store = useMediaStore();
store.setProtocol("grpc"); // Switch to gRPC
store.setProtocol("http"); // Switch to HTTP
```

## 🔍 Testing

### Build Test

```bash
npm run build
```

### Protocol Info

```bash
npm run grpc:info
```

### Browser Console

```javascript
// Check current protocol in DevTools
console.log(window.__MEDIA_PROTOCOL_INFO__);
```

## 🛠️ gRPC-Web Proxy Setup (Future)

For full gRPC-Web functionality, set up Envoy proxy:

```yaml
# envoy.yaml
static_resources:
  listeners:
    - name: listener_0
      address:
        socket_address: { address: 0.0.0.0, port_value: 8080 }
      filter_chains:
        - filters:
            - name: envoy.filters.network.http_connection_manager
              config:
                codec_type: auto
                stat_prefix: ingress_http
                route_config:
                  name: local_route
                  virtual_hosts:
                    - name: local_service
                      domains: ["*"]
                      routes:
                        - match: { prefix: "/" }
                          route: { cluster: grpc-backend }
                      cors:
                        allow_origin_string_match:
                          - prefix: "*"
                        allow_methods: GET, PUT, DELETE, POST, OPTIONS
                        allow_headers: keep-alive,user-agent,cache-control,content-type,content-transfer-encoding,custom-header-1,x-accept-content-transfer-encoding,x-accept-response-streaming,x-user-agent,x-grpc-web,grpc-timeout
                        max_age: "1728000"
                        expose_headers: custom-header-1,grpc-status,grpc-message
                http_filters:
                  - name: envoy.filters.http.grpc_web
                  - name: envoy.filters.http.cors
                  - name: envoy.filters.http.router
  clusters:
    - name: grpc-backend
      connect_timeout: 0.25s
      type: logical_dns
      lb_policy: round_robin
      http2_protocol_options: {}
      load_assignment:
        cluster_name: grpc-backend
        endpoints:
          - lb_endpoints:
              - endpoint:
                  address:
                    socket_address:
                      address: localhost
                      port_value: 50051
```

## 📊 Performance Comparison

| Feature                | HTTP REST          | gRPC-Web                |
| ---------------------- | ------------------ | ----------------------- |
| Payload Size           | JSON (larger)      | Protobuf (smaller)      |
| Type Safety            | Runtime validation | Compile-time types      |
| Streaming              | Server-Sent Events | Bidirectional streams\* |
| Browser Support        | ✅ Native          | ⚠️ Requires proxy       |
| Development Speed      | ✅ Fast            | ⚠️ Setup required       |
| Production Performance | ✅ Good            | ✅ Excellent\*          |

\*With proper gRPC-Web proxy setup

## 🎉 Benefits Achieved

1. **Dual-Protocol Support**: Choose the best protocol for each use case
2. **Type Safety**: Generated TypeScript interfaces from Protocol Buffers
3. **Future-Proof**: Ready for streaming when proxy is set up
4. **Backward Compatible**: HTTP REST still works perfectly
5. **Developer Experience**: Easy protocol switching with UI component

The implementation provides a solid foundation for high-performance media sharing with protocol flexibility! 🚀
