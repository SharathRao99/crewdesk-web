import { vi } from "vitest";

vi.stubEnv("API_URL", "http://api.test");
vi.stubEnv("API_SERVICE_KEY", "test-service-key-0123456789abcdef");
vi.stubEnv("SESSION_SECRET", "test-session-secret-0123456789abcdef-xyz");
