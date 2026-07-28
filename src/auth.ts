import { existsSync, readFileSync } from "fs";
import { homedir } from "os";
import { resolve } from "path";

interface AuthJson {
  apiKey?: string;
  commandcode?: string | { type?: string; access?: string; sessionToken?: string };
  sessionToken?: string;
}

/**
 * Resolve the Command Code API key from:
 * 1. COMMANDCODE_API_KEY environment variable
 * 2. ~/.commandcode/auth.json (apiKey field)
 * 3. ~/.pi/agent/auth.json (apiKey field)
 */
export function resolveApiKey(): string {
  // 1. Environment variable
  const envKey = process.env.COMMANDCODE_API_KEY;
  if (envKey && envKey.trim().length > 0) {
    return envKey.trim();
  }

  // 2. ~/.commandcode/auth.json
  const cmdAuthPath = resolve(homedir(), ".commandcode", "auth.json");
  const keyFromCmd = readAuthFile(cmdAuthPath);
  if (keyFromCmd) return keyFromCmd;

  // 3. ~/.pi/agent/auth.json
  const piAuthPath = resolve(homedir(), ".pi", "agent", "auth.json");
  const keyFromPi = readAuthFile(piAuthPath);
  if (keyFromPi) return keyFromPi;

  throw new Error(
    "No Command Code API key found.\n" +
      "Set the COMMANDCODE_API_KEY environment variable, or run `cmd login` first."
  );
}

function readAuthFile(filePath: string): string | null {
  try {
    if (!existsSync(filePath)) return null;
    const raw = readFileSync(filePath, "utf-8");
    const auth: AuthJson = JSON.parse(raw);

    if (auth.apiKey) return auth.apiKey;
    if (typeof auth.commandcode === "string") return auth.commandcode;
    if (auth.commandcode && typeof auth.commandcode === "object" && "access" in auth.commandcode) {
      return auth.commandcode.access as string;
    }

    return null;
  } catch {
    return null;
  }
}
