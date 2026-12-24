#!/usr/bin/env node
// Uso: node grabar-video.mjs deck.html salida.mp4 [--fps 30] [--size 1920x1080]
// Requiere ffmpeg y playwright o playwright-core, instalado en el directorio
// actual o en el que indique PLAYWRIGHT_DIR.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

function fail(message) {
  console.error(message);
  process.exit(1);
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    fps: { type: "string", default: "30" },
    size: { type: "string", default: "1920x1080" },
  },
});
const [input, output] = positionals;
const fps = Number(values.fps);
const [width, height] = values.size.split("x").map(Number);
if (!input || !output) fail("Uso: grabar-video.mjs deck.html salida.mp4 [--fps 30] [--size 1920x1080]");
if (!existsSync(input)) fail(`No existe el deck: ${input}`);
if (!Number.isInteger(fps) || fps < 1) fail("--fps debe ser un entero positivo");
// yuv420p solo admite dimensiones pares.
if (![width, height].every((n) => Number.isInteger(n) && n > 0 && n % 2 === 0)) fail("--size debe ser ANCHOxALTO con numeros pares");

const require = createRequire(resolve(process.env.PLAYWRIGHT_DIR ?? process.cwd(), "noop.js"));
let chromium;
for (const name of ["playwright", "playwright-core"]) {
  try {
    ({ chromium } = require(name));
    break;
  } catch (error) {
    if (error.code !== "MODULE_NOT_FOUND") throw error;
  }
}
if (!chromium) fail("Falta playwright: instalalo o apunta PLAYWRIGHT_DIR a un proyecto que lo tenga");

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width, height } });
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.goto(`${pathToFileURL(resolve(input))}?video`);
  await page.evaluate(() => document.fonts.ready);
  const steps = await page.evaluate(() => window.deck?.pasos);
  if (!steps?.length || steps.some((step) => !(step.ms > 0))) {
    throw new Error("El deck no expone window.deck.pasos con { slide, paso, ms }");
  }

  const ffmpeg = spawn(
    "ffmpeg",
    ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(fps), "-i", "-",
      "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", output],
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  const closed = new Promise((done, reject) => {
    ffmpeg.on("error", reject);
    ffmpeg.on("close", (code) => (code === 0 ? done() : reject(new Error(`ffmpeg termino con codigo ${code}`))));
  });
  closed.catch(() => {});
  ffmpeg.stdin.on("error", () => {});

  let frame = 0;
  let elapsed = 0;
  for (const { slide, paso, ms } of steps) {
    elapsed += ms;
    const end = Math.round((elapsed * fps) / 1000);
    await page.evaluate(([s, p]) => window.deck.irA(s, p), [slide, paso]);
    for (; frame < end; frame++) {
      // Se fija el reloj de cada animacion para que el video no dependa de la
      // velocidad de captura. Los cambios de estilo recien se ven al repintar.
      await page.evaluate((now) => {
        const births = (window.__births ??= new WeakMap());
        for (const animation of document.getAnimations()) {
          if (!births.has(animation)) births.set(animation, now);
          animation.pause();
          animation.currentTime = now - births.get(animation);
        }
      }, (frame * 1000) / fps);
      const image = await page.screenshot({ type: "jpeg", quality: 95 });
      if (!ffmpeg.stdin.write(image)) await Promise.race([once(ffmpeg.stdin, "drain"), closed]);
    }
  }
  ffmpeg.stdin.end();
  await closed;
  if (pageErrors.length) throw new Error(`Errores en el deck: ${pageErrors.join("; ")}`);
  console.log(`${output}: ${frame} cuadros, ${(frame / fps).toFixed(1)} s`);
} finally {
  await browser.close();
}
