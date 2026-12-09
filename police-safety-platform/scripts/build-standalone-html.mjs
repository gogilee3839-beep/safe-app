import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { rolldown } from "rolldown";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outPath = path.resolve(rootDir, "..", "경찰 안전문화 학습·진단 플랫폼_최신판.html");

function resolveWithExts(basePath) {
  const exts = ["", ".ts", ".tsx", ".json", "/index.ts", "/index.tsx"];
  for (const ext of exts) {
    const candidate = `${basePath}${ext}`;
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

function findLargestCss() {
  const chunksDir = path.join(rootDir, ".next", "static", "chunks");
  if (!fs.existsSync(chunksDir)) {
    throw new Error(".next/static/chunks 디렉터리가 없습니다. 먼저 `npm.cmd run build`를 실행해 CSS를 생성하세요.");
  }
  const files = fs
    .readdirSync(chunksDir)
    .filter((f) => f.endsWith(".css"))
    .map((f) => {
      const full = path.join(chunksDir, f);
      return { full, size: fs.statSync(full).size };
    })
    .sort((a, b) => b.size - a.size);

  if (!files.length) {
    throw new Error(".next/static/chunks에 빌드된 CSS 파일이 없습니다. 먼저 `npm.cmd run build`를 실행하세요.");
  }
  return fs.readFileSync(files[0].full, "utf8");
}

function escapeInline(code, tagName) {
  const re = new RegExp(`</${tagName}`, "gi");
  return code.replace(re, (m) => `<\\/${m.slice(2)}`);
}

async function main() {
  const css = escapeInline(findLargestCss(), "style");
  const entryPath = path.join(rootDir, "src", "standalone", "entry.tsx");
  const nextShimPath = path.join(rootDir, "src", "standalone", "next-shim.tsx");
  const localApiPath = path.join(rootDir, "src", "standalone", "local-api.ts");

  const bundle = await rolldown({
    input: entryPath,
    transform: {
      jsx: { runtime: "automatic" },
      define: {
        "process.env.NODE_ENV": JSON.stringify("production"),
      },
    },
    plugins: [
      {
        name: "standalone-alias",
        resolveId(source) {
          if (source === "next/link" || source === "next/navigation") {
            return nextShimPath;
          }
          if (source === "@/lib/api") {
            return localApiPath;
          }
          if (source.startsWith("@/")) {
            const target = path.join(rootDir, "src", source.slice(2));
            return resolveWithExts(target);
          }
          return null;
        },
      },
      {
        // 이미지(심벌 등)는 파일 하나로 열리도록 data URI로 넣는다. Next.js의 정적 이미지 import와 같은 { src } 모양
        name: "standalone-image-inline",
        load(id) {
          const m = /\.(png|jpe?g|gif|webp|svg)$/i.exec(id);
          if (!m) return null;
          const ext = m[1].toLowerCase();
          const mime = ext === "svg" ? "image/svg+xml" : ext === "jpg" ? "image/jpeg" : `image/${ext}`;
          const src = `data:${mime};base64,${fs.readFileSync(id).toString("base64")}`;
          return `export default { src: ${JSON.stringify(src)} };`;
        },
      },
    ],
  });

  let js = "";
  try {
    const { output } = await bundle.generate({
      format: "iife",
      name: "PoliceSafetyApp",
      minify: true,
      inlineDynamicImports: true,
    });
    const chunk = output.find((o) => o.type === "chunk");
    if (!chunk) throw new Error("생성된 JS 청크가 없습니다.");
    js = escapeInline(chunk.code, "script");
  } finally {
    await bundle.close();
  }

  const html = [
    "<!doctype html>",
    '<html lang="ko">',
    "<head>",
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    "  <title>경찰 안전문화 학습·진단 플랫폼</title>",
    "  <style>",
    css,
    "  </style>",
    "</head>",
    "<body>",
    '  <div id="root"></div>',
    "  <script>",
    js,
    "  </script>",
    "</body>",
    "</html>",
    "",
  ].join("\n");

  fs.writeFileSync(outPath, html, "utf8");

  const cssKb = (Buffer.byteLength(css, "utf8") / 1024).toFixed(1);
  const jsKb = (Buffer.byteLength(js, "utf8") / 1024).toFixed(1);
  const totalKb = (Buffer.byteLength(html, "utf8") / 1024).toFixed(1);
  console.log(`단일 HTML 생성 완료: ${outPath}`);
  console.log(`크기 — CSS: ${cssKb} KB · JS: ${jsKb} KB · 전체: ${totalKb} KB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
