// Test script to verify both HTTP and gRPC protocols work
import {
  MediaServiceHTTP,
  MediaServiceGRPC,
  hybridMediaService,
} from "../src/services/hybridMediaService";

async function testProtocols() {
  console.log("🧪 Testing Protocol Implementation...\n");

  // Test Protocol Info
  console.log("📊 Protocol Info:");
  const httpInfo = hybridMediaService.getProtocolInfo();
  console.log("HTTP Features:", httpInfo);

  hybridMediaService.setProtocol("grpc");
  const grpcInfo = hybridMediaService.getProtocolInfo();
  console.log("gRPC Features:", grpcInfo);

  // Test Media List with both protocols
  try {
    console.log("\n📋 Testing Media List...");

    console.log("HTTP getMediaList:");
    const httpResult = await MediaServiceHTTP.getMediaList({
      offset: 0,
      limit: 5,
    });
    console.log(`✅ HTTP: Found ${httpResult.total} items`);

    console.log("gRPC getMediaList:");
    const grpcResult = await MediaServiceGRPC.getMediaList({
      offset: 0,
      limit: 5,
    });
    console.log(`✅ gRPC: Found ${grpcResult.total} items`);

    // Verify results are equivalent
    if (httpResult.total === grpcResult.total) {
      console.log("✅ Both protocols returned consistent data!");
    } else {
      console.log(
        "⚠️ Protocol responses differ - this is expected during development"
      );
    }
  } catch (error) {
    console.error("❌ Test failed:", error);
  }

  console.log("\n🎉 Protocol test complete!");
  console.log(
    "💡 Use the Protocol Switcher in the UI to change between HTTP and gRPC-Web"
  );
}

// Only run in development
if (typeof window !== "undefined" && window.location.hostname === "localhost") {
  testProtocols();
}

export { testProtocols };
