import { describe, expect, it } from "vitest";
import { classifyChannel } from "./channel";

describe("classifyChannel", () => {
  it("trusts the platform header from the mobile apps", () => {
    expect(classifyChannel("Mozilla/5.0 (Linux; Android 14)", "android-app")).toBe("ANDROID_APP");
    expect(classifyChannel(null, "ios-app")).toBe("IOS_APP");
  });

  it("recognises native app networking for builds without the header", () => {
    expect(classifyChannel("okhttp/4.12.0", null)).toBe("ANDROID_APP");
    expect(classifyChannel("Dalvik/2.1.0 (Linux; U; Android 14)", null)).toBe("ANDROID_APP");
    expect(classifyChannel("CFNetwork/1494.0.7 Darwin/23.4.0", null)).toBe("IOS_APP");
  });

  it("classifies browsers by device", () => {
    expect(classifyChannel("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit Version/17.0 Mobile/15E148 Safari/604.1", null)).toBe("IPHONE_WEB");
    expect(classifyChannel("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36", null)).toBe("ANDROID_WEB");
    expect(classifyChannel("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120", null)).toBe("DESKTOP_WEB");
    expect(classifyChannel("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Version/17.0 Safari/605.1.15", null)).toBe("DESKTOP_WEB");
  });

  it("falls back to OTHER for unknown or missing user agents", () => {
    expect(classifyChannel(null, null)).toBe("OTHER");
    expect(classifyChannel("curl/8.0", null)).toBe("OTHER");
  });
});
