import { describe, it, expect } from "vitest";
import { skyKindFromWmo } from "../open-meteo";

describe("skyKindFromWmo", () => {
  it("maps WMO codes to sky categories", () => {
    expect(skyKindFromWmo(0)).toBe("SUN"); // clear
    expect(skyKindFromWmo(1)).toBe("PARTLY"); // mainly clear
    expect(skyKindFromWmo(2)).toBe("PARTLY"); // partly cloudy
    expect(skyKindFromWmo(3)).toBe("CLOUD"); // overcast
    expect(skyKindFromWmo(45)).toBe("CLOUD"); // fog
    expect(skyKindFromWmo(51)).toBe("RAIN"); // drizzle
    expect(skyKindFromWmo(65)).toBe("RAIN"); // heavy rain
    expect(skyKindFromWmo(80)).toBe("RAIN"); // rain showers
    expect(skyKindFromWmo(71)).toBe("SNOW"); // snow
    expect(skyKindFromWmo(86)).toBe("SNOW"); // snow showers
    expect(skyKindFromWmo(95)).toBe("STORM"); // thunderstorm
    expect(skyKindFromWmo(99)).toBe("STORM"); // thunderstorm w/ hail
  });

  it("defaults to SUN for unknown or missing codes", () => {
    expect(skyKindFromWmo(undefined)).toBe("SUN");
    expect(skyKindFromWmo(null)).toBe("SUN");
  });
});
