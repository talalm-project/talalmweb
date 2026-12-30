import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { relative, sep } from "node:path";
import { parseArgs } from "node:util";
import esbuild from "esbuild";
import { sassPlugin } from "esbuild-sass-plugin";
import postcss from "postcss";
import autoprefixer from "autoprefixer";
import "dotenv/config";

const { values: { dev, watch } } = parseArgs({
  options: {
    dev: { type: "boolean" },
    watch: { type: "boolean" }
  }
});
const development = Boolean(dev || watch);
const output = development ? "build/dev" : "build/production";
const script = "src/index.js";
const styles = "src/styles/index.scss";

const required = ["API_BASE_URL", "TOKEN_BEARER", "CURRENT_USER", "API_VERSION"];
const missing = required.filter(key => !process.env[key]?.trim());
if (missing.length) {
  console.error(`Missing build variables: ${missing.join(", ")}. Check .env or .env.dist.`);
  process.exit(1);
}

async function writeIndex(metafile) {
  function assetUrl(entry) {
    const file = Object.keys(metafile.outputs).find(path =>
      metafile.outputs[path].entryPoint === entry
    );
    if (!file) throw new Error(`No bundle generated for ${entry}`);
    return "/" + relative(output, file).split(sep).join("/");
  }

  const template = await readFile("public/index.template.html", "utf8");
  const html = template
    .replace("<!-- CSS_PLACEHOLDER -->", `<link rel="stylesheet" href="${assetUrl(styles)}">`)
    .replace("<!-- JS_PLACEHOLDER -->", `<script src="${assetUrl(script)}" defer></script>`);
  await writeFile(`${output}/index.html`, html);
}

const options = {
  entryPoints: [styles, script],
  outdir: `${output}/assets`,
  entryNames: development ? "[dir]/[name]" : "[name].[hash]",
  assetNames: "[name].[hash]",
  bundle: true,
  metafile: true,
  minify: !development,
  sourcemap: development && "linked",
  logLevel: "info",
  define: {
    ...Object.fromEntries(required.map(key => [key, JSON.stringify(process.env[key])])),
    "process.env.NODE_ENV": JSON.stringify(development ? "development" : "production")
  },
  loader: {
    ".js": "jsx",
    ".png": "dataurl",
    ".woff": "file",
    ".woff2": "file",
    ".eot": "file",
    ".ttf": "file",
    ".svg": "dataurl"
  },
  plugins: [
    sassPlugin({
      async transform(source) {
        const { css } = await postcss([autoprefixer]).process(source, { from: undefined });
        return css;
      }
    }),
    {
      name: "index-html",
      setup(build) {
        build.onEnd(async result => {
          if (!result.errors.length) await writeIndex(result.metafile);
        });
      }
    }
  ]
};

async function run() {
  const port = Number(process.env.PORT ?? 8000);
  if (dev && (!Number.isInteger(port) || port < 1 || port > 65535)) {
    throw new Error("PORT must be an integer from 1 to 65535");
  }

  await mkdir(output, { recursive: true });
  if (!development) {
    await rm(`${output}/assets`, { recursive: true, force: true });
    await esbuild.build(options);
    return;
  }

  if (dev) {
    options.banner = {
      js: 'new EventSource("/esbuild").addEventListener("change", () => location.reload());'
    };
  }
  const context = await esbuild.context(options);
  try {
    await context.watch();
    if (dev) {
      await context.serve({
        host: process.env.HOST || "0.0.0.0",
        port,
        servedir: output
      });
    }
  } catch (error) {
    await context.dispose();
    throw error;
  }
}

run().catch(error => {
  if (!error.errors) console.error(error.message);
  process.exitCode = 1;
});
