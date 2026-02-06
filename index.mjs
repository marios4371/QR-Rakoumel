import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function isBinaryExt(ext) {
  return [".png", ".jpg", ".jpeg", ".svg", ".ico"].includes(ext);
}

export const handler = async (event) => {
  // Για HTTP API default route, αυτό θα είναι π.χ. "/" ή "/style.css" ή "/logo.png"
  let reqPath = event?.rawPath || event?.path || "/";

  // Αν έχεις stage στο URL (π.χ. /default/...), κόψ' το. (Δεν θα υπάρχει αν χρησιμοποιήσεις $default stage)
  const stage = event?.requestContext?.stage;
  if (stage && stage !== "$default") {
    const sp = `/${stage}`;
    if (reqPath === sp) reqPath = "/";
    else if (reqPath.startsWith(sp + "/")) reqPath = reqPath.slice(sp.length);
  }

  // "/" -> template.html (γιατί έτσι το έχεις ονομάσει)
  if (reqPath === "/") reqPath = "/template.html";

  // basic hardening
  if (reqPath.includes("..")) return { statusCode: 400, body: "Bad Request" };

  const filePath = path.join(__dirname, reqPath);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME[ext] || "application/octet-stream";

  try {
    const data = await readFile(filePath);

    if (isBinaryExt(ext)) {
      return {
        statusCode: 200,
        headers: { "content-type": contentType },
        body: data.toString("base64"),
        isBase64Encoded: true,
      };
    }

    return {
      statusCode: 200,
      headers: { "content-type": contentType },
      body: data.toString("utf-8"),
    };
  } catch {
    return { statusCode: 404, body: "Not Found" };
  }
};
