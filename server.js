import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

await loadEnvFile();

const port = Number(process.env.PORT || 3000);
const imageApiBaseUrl = process.env.IMAGE_API_BASE_URL || "http://38.76.182.62:3000/v1";
const defaultImageModel = process.env.IMAGE_MODEL || "image2.0";
const imageApiKey = process.env.IMAGE_API_KEY || process.env.OPENAI_API_KEY;

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};

const sizeByRatio = {
  "1:1": "1024x1024",
  "16:9": "1536x1024",
  "9:16": "1024x1536",
  "4:3": "1536x1024",
};

async function loadEnvFile() {
  try {
    const envText = await readFile(path.join(__dirname, ".env"), "utf8");
    for (const line of envText.split(/\r?\n/)) {
      const trimmedLine = line.trim();
      if (!trimmedLine || trimmedLine.startsWith("#")) continue;

      const equalsIndex = trimmedLine.indexOf("=");
      if (equalsIndex === -1) continue;

      const key = trimmedLine.slice(0, equalsIndex).trim();
      const value = trimmedLine.slice(equalsIndex + 1).trim().replace(/^["']|["']$/g, "");
      if (key && process.env[key] === undefined) process.env[key] = value;
    }
  } catch {
    // .env is optional. Environment variables still work without it.
  }
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1024 * 1024) reject(new Error("Request body is too large"));
    });
    request.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    request.on("error", reject);
  });
}

function sendJson(response, statusCode, data) {
  response.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(data));
}

async function generateImage(request, response) {
  if (!imageApiKey) {
    sendJson(response, 500, {
      error: "Missing IMAGE_API_KEY. Please set your image API key before starting the server.",
    });
    return;
  }

  const body = await readJson(request);
  const prompt = String(body.prompt || "").trim();
  if (!prompt) {
    sendJson(response, 400, { error: "Prompt is required." });
    return;
  }

  const count = Math.max(1, Math.min(Number(body.count || 1), 4));
  const ratio = String(body.ratio || "1:1");
  const style = String(body.style || "").trim();
  const negativePrompt = String(body.negativePrompt || "").trim();
  const requestedModel = String(body.model || defaultImageModel).trim() || defaultImageModel;
  const finalPrompt = [
    prompt,
    style ? `Style: ${style}.` : "",
    negativePrompt ? `Avoid: ${negativePrompt}.` : "",
  ].filter(Boolean).join("\n");

  const images = [];
  for (let index = 0; index < count; index += 1) {
    const imageResponse = await fetch(`${imageApiBaseUrl}/images/generations`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${imageApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: requestedModel,
        prompt: finalPrompt,
        size: sizeByRatio[ratio] || "1024x1024",
        quality: "medium",
        output_format: "png",
      }),
    });

    const result = await imageResponse.json();
    if (!imageResponse.ok) {
      const upstreamMessage = result.error?.message || result.error || "Image generation failed.";
      const modelAccessDenied = imageResponse.status === 403 && /no access to model/i.test(upstreamMessage);
      sendJson(response, imageResponse.status, {
        error: modelAccessDenied
          ? `The configured API key has no access to model "${requestedModel}". Change IMAGE_MODEL or use a key with permission for this model.`
          : upstreamMessage,
      });
      return;
    }

    const imageData = result.data?.[0];
    if (imageData?.b64_json) {
      images.push(`data:image/png;base64,${imageData.b64_json}`);
    } else if (imageData?.url) {
      images.push(imageData.url);
    } else {
      sendJson(response, 502, { error: "Image API did not return an image." });
      return;
    }
  }

  sendJson(response, 200, { images });
}

async function serveStatic(request, response) {
  const url = new URL(request.url, `http://${request.headers.host}`);
  const requestedPath = url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname);
  const filePath = path.normalize(path.join(__dirname, requestedPath));

  if (!filePath.startsWith(__dirname)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  try {
    const content = await readFile(filePath);
    response.writeHead(200, {
      "Content-Type": mimeTypes[path.extname(filePath)] || "application/octet-stream",
    });
    response.end(content);
  } catch {
    response.writeHead(404);
    response.end("Not found");
  }
}

const server = http.createServer(async (request, response) => {
  try {
    if (request.method === "POST" && request.url === "/api/generate-image") {
      await generateImage(request, response);
      return;
    }
    await serveStatic(request, response);
  } catch (error) {
    sendJson(response, 500, { error: error.message || "Server error." });
  }
});

server.listen(port, () => {
  console.log(`Chongsheng AI Image Studio running at http://localhost:${port}`);
  console.log(`Image API base URL: ${imageApiBaseUrl}`);
  console.log(`Default image model: ${defaultImageModel}`);
});
