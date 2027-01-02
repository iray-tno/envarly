import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, isAbsolute, relative, resolve } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const dist = fileURLToPath(new URL("../lp/dist/", import.meta.url));
const locales = ["", "ja/", "zh-cn/", "ru/", "ko/", "vi/", "zh-tw/", "es/", "pt-br/", "hi/"];
const mime = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".png": "image/png",
  ".webm": "video/webm",
};
let browser;
let server;
let origin;

async function checkFaq(page, width) {
  const faq = page.locator("#faq");
  assert.equal(await faq.locator("h2").count(), 1);
  assert.equal(await faq.locator("details").count(), 7);
  assert.equal(await faq.locator("summary").count(), 7);
  assert.equal(await faq.locator("h3").count(), 7);
  const items = await faq.locator("details").evaluateAll((elements) =>
    elements.map((element) => ({
      id: element.id,
      open: element.open,
      cursor: getComputedStyle(element.querySelector("summary")).cursor,
      question: element.querySelector("h3").textContent,
      answer: element.querySelector("p").textContent,
    })),
  );
  assert.deepEqual(
    items.map((item) => item.id),
    ["windows-editor", "path", "preview", "snapshots", "admin", "terminal", "cli"].map(
      (id) => `faq-${id}`,
    ),
  );
  assert.deepEqual(
    items.map((item) => item.open),
    [true, false, false, false, false, false, false],
  );
  for (const item of items) {
    assert.equal(item.cursor, "pointer", `${item.id} summary should use the pointer cursor`);
    assert.ok(item.question.trim().length);
    assert.ok(item.answer.trim().length);
  }
  const schema = await page
    .locator('script[type="application/ld+json"]')
    .evaluateAll((scripts) => scripts.map((script) => JSON.parse(script.textContent)));
  assert.equal(schema.filter((entry) => entry["@type"] === "SoftwareApplication").length, 1);
  const faqs = schema.filter((entry) => entry["@type"] === "FAQPage");
  assert.equal(faqs.length, 1);
  assert.equal(faqs[0]["@context"], "https://schema.org");
  assert.equal(faqs[0].inLanguage, await page.locator("html").getAttribute("lang"));
  assert.equal(
    faqs[0]["@id"],
    `${await page.locator('link[rel="canonical"]').getAttribute("href")}#faq`,
  );
  assert.deepEqual(
    faqs[0].mainEntity,
    items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  );
  // Open the CLI FAQ item natively via <summary> (works even with JS disabled)
  const cliFaq = faq.locator("#faq-cli");
  await cliFaq.locator("summary").click();
  assert.equal(await cliFaq.evaluate((element) => element.open), true);
  assert.equal(
    await cliFaq.locator("pre code").innerText(),
    "envarly --help\nenvarly list --scope user",
  );
  assert.equal(
    await cliFaq.locator("a").getAttribute("href"),
    "https://github.com/iray-tno/envarly/blob/main/README.md#cli",
  );
  const bounds = await faq.locator("h2,h3,p,pre,a").evaluateAll((elements) =>
    elements.map((element) => ({
      left: element.getBoundingClientRect().left,
      right: element.getBoundingClientRect().right,
    })),
  );
  for (const bound of bounds) {
    assert.ok(bound.left >= 0 && bound.right <= width, `${width}px: FAQ outside viewport`);
  }
  await cliFaq.locator("summary").click();
  assert.equal(await cliFaq.evaluate((element) => element.open), false);
}

before(async () => {
  await readFile(resolve(dist, "index.html"));
  server = createServer(async (request, response) => {
    try {
      const path = new URL(request.url, "http://localhost").pathname;
      if (!path.startsWith("/envarly/")) {
        response.writeHead(404).end();
        return;
      }
      const file = resolve(
        dist,
        path.slice("/envarly/".length),
        path.endsWith("/") ? "index.html" : "",
      );
      const localPath = relative(dist, file);
      if (localPath.startsWith("..") || isAbsolute(localPath)) {
        response.writeHead(404).end();
        return;
      }
      const data = await readFile(file);
      response.setHeader("Content-Type", mime[extname(file)] ?? "application/octet-stream");
      response.end(data);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((done, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", done);
  });
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  if (server?.listening) await new Promise((done) => server.close(done));
});

test("LP Open Graph image", async () => {
  const page = await browser.newPage();
  try {
    const response = await page.goto(`${origin}/envarly/og-image.png`);
    assert.equal(response.status(), 200);
    assert.equal(response.headers()["content-type"], "image/png");
    const size = await page.locator("img").evaluate(async (image) => {
      await image.decode();
      return { width: image.naturalWidth, height: image.naturalHeight };
    });
    assert.deepEqual(size, { width: 1200, height: 630 });
  } finally {
    await page.close();
  }
});

for (const [index, locale] of locales.entries()) {
  test(`LP navigation: ${locale || "en"}`, async () => {
    const page = await browser.newPage();
    try {
      await page.route(/googletagmanager|clarity\.ms/, (route) => route.abort());
      await page.addInitScript(() => {
        window.__trackedEvents = [];
        window.gtag = (...args) => window.__trackedEvents.push(args);
      });
      const scripts = [];
      page.on("request", (request) => {
        if (request.url().startsWith(origin) && request.resourceType() === "script")
          scripts.push(request.url());
      });
      const path = `/envarly/${locale}`;
      for (const width of [320, 375, 768, 1024, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`${origin}${path}`);
        const content = await page.locator("#features").evaluate((section) => {
          const grids = [...section.children].filter(
            (element) => getComputedStyle(element).display === "grid",
          );
          const workflow = document.getElementById("workflow");
          const compare = document.getElementById("compare");
          const compareScroll = document.getElementById("compare-scroll");
          const cli = document.getElementById("cli");
          const audience = document.getElementById("audience");
          const cta = document.getElementById("cta");
          const stack = document.getElementById("stack");
          return {
            tag: section.tagName,
            headings: section.querySelectorAll("h3").length,
            icons: section.querySelectorAll("svg").length,
            cards: grids.map((grid) => grid.children.length),
            columns: grids.map(
              (grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length,
            ),
            workflowSteps: workflow.querySelectorAll("h3").length,
            workflowIcons: workflow.querySelectorAll("svg").length,
            compareRows: compare.querySelectorAll("tbody tr").length,
            compareHeaders: compare.querySelectorAll("thead th").length,
            compareScrollBox: {
              left: compareScroll.getBoundingClientRect().left,
              right: compareScroll.getBoundingClientRect().right,
            },
            cliTabs: cli.querySelectorAll("button").length,
            cliPanels: cli.querySelectorAll(".cli-panel").length,
            cliDocsHref: cli.querySelector("#cli-docs-link")?.getAttribute("href"),
            audienceTag: audience.tagName,
            audienceHeadings: audience.querySelectorAll("h2").length,
            audienceParagraphs: audience.querySelectorAll("p").length,
            ctaTag: cta.tagName,
            stackTag: stack.tagName,
            // Each technology is a chip: a link to its site, or plain text.
            stackItems: stack.querySelectorAll("a, span").length,
            hozoLink: stack.querySelector('a[href="https://iray-tno.github.io/hozo/"]')?.textContent,
            bounds: [workflow, section, cli, audience, cta, stack].flatMap((element) =>
              [...element.querySelectorAll("h2,h3,p,span,a")].map((node) => ({
                text: node.textContent.trim(),
                left: node.getBoundingClientRect().left,
                right: node.getBoundingClientRect().right,
              })),
            ),
          };
        });
        assert.equal(content.tag, "SECTION");
        assert.equal(content.headings, 14);
        assert.equal(content.icons, 14);
        assert.deepEqual(content.cards, [4, 10]);
        assert.deepEqual(content.columns, [
          width >= 1024 ? 4 : width >= 640 ? 2 : 1,
          width >= 640 ? 2 : 1,
        ]);
        assert.equal(content.workflowSteps, 3);
        assert.equal(content.workflowIcons, 3);
        assert.equal(content.compareHeaders, 3);
        assert.equal(content.compareRows, 7);
        assert.ok(
          content.compareScrollBox.left >= 0 && content.compareScrollBox.right <= width,
          `${width}px: comparison scroll container outside viewport`,
        );
        assert.equal(content.cliTabs, 4);
        assert.equal(content.cliPanels, 4);
        assert.equal(
          content.cliDocsHref,
          "https://github.com/iray-tno/envarly/blob/main/README.md#cli",
        );
        assert.equal(content.audienceTag, "SECTION");
        assert.equal(content.audienceHeadings, 1);
        assert.equal(content.audienceParagraphs, 2);
        assert.equal(content.ctaTag, "SECTION");
        assert.equal(content.stackTag, "SECTION");
        assert.equal(content.stackItems, 6);
        assert.equal(content.hozoLink, "Hozo");
        await checkFaq(page, width);
        for (const bound of content.bounds) {
          assert.ok(bound.text.length, "Localized section text must not be empty");
          assert.ok(
            bound.left >= 0 && bound.right <= width,
            `${width}px: section text outside viewport: ${JSON.stringify(bound)}`,
          );
        }
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          true,
        );
        assert.equal(await page.locator("astro-island").count(), 0);
        assert.equal(await page.locator("#lang-select").inputValue(), path);
        assert.equal(await page.locator("#lang-select option").count(), locales.length);
        assert.equal(await page.getByRole("combobox", { name: "Language" }).count(), 1);
        const controlCursors = await page.locator("button, select").evaluateAll((controls) =>
          controls.map((control) => ({
            id: control.id,
            cursor: getComputedStyle(control).cursor,
          })),
        );
        assert.deepEqual(
          controlCursors.map((control) => control.id),
          [
            "lang-select",
            "winget-copy",
            "carousel-prev",
            "carousel-next",
            "dot-0",
            "dot-1",
            "dot-2",
            "cli-tab-0",
            "cli-tab-1",
            "cli-tab-2",
            "cli-tab-3",
            "bottom-winget-copy",
          ],
        );
        for (const control of controlCursors) {
          assert.equal(control.cursor, "pointer", `${control.id} should use the pointer cursor`);
        }
        assert.equal(await page.locator("h1").count(), 1);
        const headline = await page.locator("h1").innerText();
        assert.ok(headline.trim().length > 0, "Hero H1 must not be empty");
        assert.equal(await page.locator("#hero-trust svg").count(), 4);
        assert.ok((await page.locator("#carousel-caption").innerText()).trim().length > 0);
        const heroType = await page
          .locator("main > section p")
          .first()
          .evaluate((element) => {
            const style = getComputedStyle(element);
            return {
              fontSize: Number.parseFloat(style.fontSize),
              lineHeight: Number.parseFloat(style.lineHeight),
            };
          });
        assert.equal(heroType.fontSize, width >= 640 ? 20 : 18);
        assert.equal(heroType.lineHeight / heroType.fontSize, 1.625);
        assert.equal(
          await page.locator("#hero-download").getAttribute("href"),
          "https://github.com/iray-tno/envarly/releases/latest",
        );
        assert.equal(
          await page.locator("#hero-github").getAttribute("href"),
          "https://github.com/iray-tno/envarly",
        );
        assert.equal(
          await page.locator("#bottom-download").getAttribute("href"),
          "https://github.com/iray-tno/envarly/releases/latest",
        );
        assert.equal(
          await page.locator("#bottom-github").getAttribute("href"),
          "https://github.com/iray-tno/envarly",
        );
        assert.equal(await page.locator("header a").first().getAttribute("href"), path);
        assert.equal(await page.locator("header nav").count(), 1);
        assert.equal(await page.locator('header nav a[href="#features"]').isVisible(), width >= 1024);
        assert.equal(await page.locator('header nav a[href="#cli"]').isVisible(), width >= 1024);
        assert.equal(await page.locator('header nav a[href="#faq"]').isVisible(), width >= 1024);
        assert.equal(await page.locator('header nav a[href="/envarly/storybook/"]').count(), 0);
        assert.equal(await page.locator('header nav a[href="/envarly/reports/"]').count(), 0);
        assert.equal(await page.locator('footer a[href="/envarly/storybook/"]').count(), 1);
        assert.equal(await page.locator('footer a[href="/envarly/reports/"]').count(), 1);
        assert.equal(await page.locator("#nav-github").isVisible(), width >= 1024);
        const layout = await page.locator("header").evaluate((header) => ({
          position: getComputedStyle(header).position,
          height: header.getBoundingClientRect().height,
          background: getComputedStyle(header).backgroundColor,
          bounds: [...header.querySelectorAll("a, select")]
            .filter((element) => element.getBoundingClientRect().width)
            .map((element) => ({
              name: element.id || element.textContent.trim(),
              left: element.getBoundingClientRect().left,
              right: element.getBoundingClientRect().right,
            })),
        }));
        assert.equal(layout.position, "sticky");
        assert.equal(layout.height, 57);
        assert.notEqual(layout.background, "rgba(0, 0, 0, 0)");
        for (const bound of layout.bounds) {
          assert.ok(
            bound.left >= 0 && bound.right <= width,
            `${width}px: header control outside viewport: ${JSON.stringify(bound)}`,
          );
        }
        for (let i = 1; i < layout.bounds.length; i++) {
          assert.ok(
            layout.bounds[i - 1].right <= layout.bounds[i].left + 0.5,
            `${width}px: header controls overlap`,
          );
        }
        await page.locator("#lang-select").focus();
        await page.keyboard.press("Tab");
        assert.equal(await page.evaluate(() => document.activeElement.id), "nav-download");
        await page.evaluate(() => scrollTo(0, 500));
        assert.equal(
          await page.locator("header").evaluate((header) => header.getBoundingClientRect().top),
          0,
        );
      }
      await page.evaluate(() => {
        for (const id of [
          "nav-github",
          "nav-download",
          "hero-github",
          "hero-download",
          "bottom-github",
          "bottom-download",
        ]) {
          document.getElementById(id).addEventListener("click", (event) => event.preventDefault());
        }
      });
      await page.locator("#nav-github").click();
      await page.locator("#nav-download").click();
      await page.locator("#hero-github").click();
      await page.locator("#hero-download").click();
      await page.locator("#bottom-github").click();
      await page.locator("#bottom-download").click();
      await page.evaluate(() => {
        Object.defineProperty(navigator, "clipboard", {
          configurable: true,
          value: {
            writeText: async (value) => {
              window.__copiedText = value;
            },
          },
        });
      });
      await page.clock.install();
      for (const [copyId, labelId] of [
        ["#winget-copy", "#winget-copy-label"],
        ["#bottom-winget-copy", "#bottom-winget-copy-label"],
      ]) {
        const copy = page.locator(copyId);
        const label = page.locator(labelId);
        const originalLabel = await label.innerText();
        const originalWidth = await copy.evaluate((element) => element.getBoundingClientRect().width);
        await copy.click();
        assert.equal(
          await page.evaluate(() => window.__copiedText),
          "winget install Envarly.Envarly",
        );
        assert.equal(await label.innerText(), await copy.getAttribute("data-copied-label"));
        assert.equal(
          await copy.evaluate((element) => element.getBoundingClientRect().width),
          originalWidth,
        );
        await page.clock.fastForward(1600);
        assert.equal(await label.innerText(), originalLabel);
      }
      const disabledCursors = await page.locator("button, select").evaluateAll((controls) =>
        controls.flatMap((control) => {
          const results = [];
          for (const attribute of ["disabled", "aria-disabled", "data-hozo-disabled"]) {
            control.setAttribute(attribute, attribute === "aria-disabled" ? "true" : "");
            results.push({ id: control.id, attribute, cursor: getComputedStyle(control).cursor });
            control.removeAttribute(attribute);
          }
          return results;
        }),
      );
      for (const control of disabledCursors) {
        assert.notEqual(
          control.cursor,
          "pointer",
          `${control.id} should not use pointer with ${control.attribute}`,
        );
      }
      assert.deepEqual(await page.evaluate(() => window.__trackedEvents), [
        ["event", "github_link_click"],
        ["event", "download_click"],
        ["event", "github_link_click"],
        ["event", "download_click"],
        ["event", "github_link_click"],
        ["event", "download_click"],
        ["event", "winget_copy_click"],
        ["event", "winget_copy_click"],
      ]);
      const nextPath = `/envarly/${locales[(index + 1) % locales.length]}`;
      await Promise.all([
        page.waitForURL(`${origin}${nextPath}`),
        page.locator("#lang-select").selectOption(nextPath),
      ]);
      assert.equal(await page.locator("#lang-select").inputValue(), nextPath);
      assert.deepEqual(scripts, [], "Static navigation must not load local scripts");
    } finally {
      await page.close();
    }
  });
}

test("LP carousel advances when the walkthrough ends", async () => {
  const page = await browser.newPage();
  try {
    await page.route(/googletagmanager|clarity\.ms|walkthrough\.mp4/, (route) => route.abort());
    await page.goto(`${origin}/envarly/`);
    const track = page.locator("#carousel-track");
    const caption = page.locator("#carousel-caption");
    const transform = () => track.evaluate((element) => element.style.transform);
    const caption0 = await page.locator("#dot-0").getAttribute("data-caption");
    const caption1 = await page.locator("#dot-1").getAttribute("data-caption");
    const caption2 = await page.locator("#dot-2").getAttribute("data-caption");
    assert.equal(await caption.innerText(), caption0);
    assert.equal(await page.locator("#dot-0").getAttribute("data-active"), "true");
    assert.equal(await page.locator("#dot-0").getAttribute("aria-pressed"), "true");
    await page.locator("#carousel-video").dispatchEvent("ended");
    assert.equal(await transform(), "translateX(-100%)");
    assert.equal(await page.locator("#dot-1").getAttribute("data-active"), "true");
    assert.equal(await page.locator("#dot-1").getAttribute("aria-pressed"), "true");
    assert.equal(await page.locator("#dot-0").getAttribute("aria-pressed"), "false");
    assert.equal(await caption.innerText(), caption1);
    await page.locator("#carousel-next").click();
    assert.equal(await transform(), "translateX(-200%)");
    assert.equal(await page.locator("#dot-2").getAttribute("data-active"), "true");
    assert.equal(await caption.innerText(), caption2);
    await page.locator("#dot-0").click();
    assert.equal(await transform(), "translateX(0%)");
    assert.equal(await page.locator("#dot-0").getAttribute("data-active"), "true");
    assert.equal(await caption.innerText(), caption0);
  } finally {
    await page.close();
  }
});

test("LP CLI tabs switch panels", async () => {
  const page = await browser.newPage();
  try {
    await page.route(/googletagmanager|clarity\.ms|walkthrough\.mp4/, (route) => route.abort());
    await page.goto(`${origin}/envarly/`);
    assert.equal(await page.locator("#cli-panel-0").isVisible(), true);
    assert.equal(await page.locator("#cli-panel-1").isVisible(), false);
    assert.equal(await page.locator("#cli-tab-0").getAttribute("aria-pressed"), "true");
    for (const [index, expectedCommand] of [
      [1, "envarly shell-sync"],
      [2, "envarly profile use"],
      [3, "envarly doctor"],
      [0, "envarly path clean"],
    ]) {
      await page.locator(`#cli-tab-${index}`).click();
      assert.equal(await page.locator(`#cli-tab-${index}`).getAttribute("data-active"), "true");
      assert.equal(await page.locator(`#cli-tab-${index}`).getAttribute("aria-pressed"), "true");
      assert.equal(await page.locator(`#cli-panel-${index}`).isVisible(), true);
      assert.ok((await page.locator(`#cli-panel-${index} pre code`).innerText()).includes(expectedCommand));
    }
  } finally {
    await page.close();
  }
});

for (const locale of locales) {
  test(`LP static HTML without JavaScript: ${locale || "en"}`, async () => {
    const page = await browser.newPage({ javaScriptEnabled: false });
    try {
      const path = `/envarly/${locale}`;
      await page.goto(`${origin}${path}`);
      assert.equal(await page.locator("#lang-select").inputValue(), path);
      assert.equal(await page.getByRole("combobox", { name: "Language" }).count(), 1);
      assert.equal(await page.locator("#lang-select option").count(), locales.length);
      assert.equal(await page.getByRole("heading", { level: 1 }).count(), 1);
      assert.ok((await page.getByRole("heading", { level: 1 }).innerText()).trim().length > 0);
      assert.equal(await page.locator("#dot-0").getAttribute("data-active"), "true");
      assert.equal(await page.locator("#dot-0").getAttribute("aria-pressed"), "true");
      assert.ok((await page.locator("#carousel-caption").innerText()).trim().length > 0);
      assert.ok((await page.locator("main > section p").first().innerText()).length);
      assert.ok((await page.locator("#hero-download").innerText()).length);
      assert.ok((await page.locator("#bottom-download").innerText()).length);
      assert.equal(await page.locator("#cli-tab-0").getAttribute("data-active"), "true");
      assert.equal(await page.locator("#cli-panel-0").isVisible(), true);
      assert.equal(await page.locator("#cli-panel-1").isVisible(), false);
      assert.ok((await page.locator("#features h3").first().innerText()).length);
      await checkFaq(page, 1280);
      const media = await page.locator("#carousel-track").evaluate((track) => {
        const video = track.querySelector("#carousel-video");
        return {
          slides: [...track.children].map((slide) => slide.getBoundingClientRect().width),
          width: track.getBoundingClientRect().width,
          video: {
            src: video.getAttribute("src"),
            poster: video.getAttribute("poster"),
            size: [video.width, video.height],
            autoplay: video.autoplay,
            muted: video.defaultMuted,
            playsInline: video.playsInline,
            preload: video.preload,
            controls: video.controls,
            labeled: Boolean(video.getAttribute("aria-label")),
          },
          images: [...track.querySelectorAll("img")].map((image) => ({
            size: [image.getAttribute("width"), image.getAttribute("height")],
            loading: image.loading,
            labeled: Boolean(image.alt),
          })),
        };
      });
      assert.deepEqual(media.slides, Array(3).fill(media.width));
      assert.deepEqual(media.video, {
        src: "/envarly/walkthrough.mp4",
        poster: "/envarly/screenshot-path-editor.png",
        size: [1200, 800],
        autoplay: true,
        muted: true,
        playsInline: true,
        preload: "auto",
        controls: false,
        labeled: true,
      });
      assert.deepEqual(media.images, [
        { size: ["1200", "800"], loading: "eager", labeled: true },
        { size: ["1200", "800"], loading: "lazy", labeled: true },
      ]);
      assert.equal(await page.locator("astro-island").count(), 0);
    } finally {
      await page.close();
    }
  });
}
