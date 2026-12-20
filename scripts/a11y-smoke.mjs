#!/usr/bin/env node

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "playwright";
import {
  fail,
  readManifestEntries,
  repoRoot,
  siteDir,
  startServer,
  waitForRunning,
} from "./showcase-harness.mjs";

const reportPath = process.env.MO_CREATIVE_ARTIFACTS_DIR
  ? join(resolve(process.env.MO_CREATIVE_ARTIFACTS_DIR), "a11y-smoke.json")
  : join(repoRoot, "artifacts", "a11y-smoke.json");

function writeReport(report) {
  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
}

async function inspectStructure(page) {
  return page.evaluate(() => {
    const text = element => element?.textContent?.replace(/\s+/g, " ").trim() ?? "";
    const describedBy = element => {
      const ids = (element?.getAttribute("aria-describedby") ?? "")
        .split(/\s+/)
        .filter(Boolean);
      return ids.map(id => text(document.getElementById(id))).filter(Boolean).join(" ");
    };
    const canvas = document.querySelector("#game");
    const video = document.querySelector("#video-source");
    const canvasName =
      canvas?.getAttribute("aria-label")?.trim() ||
      text(document.getElementById(canvas?.getAttribute("aria-labelledby") ?? "")) ||
      "";
    const controlName = element =>
      element.getAttribute("aria-label")?.trim() ||
      text(document.getElementById(element.getAttribute("aria-labelledby") ?? "")) ||
      text(element.closest("label")) ||
      "";
    const focusableSelector =
      'a[href], button, input, select, textarea, canvas[tabindex], [tabindex]:not([tabindex="-1"])';
    const focusables = [...document.querySelectorAll(focusableSelector)]
      .filter(element => {
        const style = getComputedStyle(element);
        return (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          !element.closest("[hidden]") &&
          element.getAttribute("aria-hidden") !== "true" &&
          !element.hasAttribute("disabled")
        );
      })
      .map(element => ({
        tag: element.tagName.toLowerCase(),
        id: element.id,
        className: element.className,
        name:
          element.getAttribute("aria-label")?.trim() ||
          text(document.getElementById(element.getAttribute("aria-labelledby") ?? "")) ||
          text(element).slice(0, 120),
        tabIndex: element.tabIndex,
      }));
    const buttons = [...document.querySelectorAll("button")].map(button => ({
      id: button.id,
      text: text(button),
      ariaLabel: button.getAttribute("aria-label") ?? "",
      labelledBy: button.getAttribute("aria-labelledby") ?? "",
      disabled: button.disabled,
      tabIndex: button.tabIndex,
    }));
    const controls = [
      ...document.querySelectorAll("input, select, textarea"),
    ].map(element => ({
      id: element.id,
      tag: element.tagName.toLowerCase(),
      type: element.type ?? "",
      name: controlName(element),
      disabled: element.disabled,
      tabIndex: element.tabIndex,
      hidden: element.hidden,
    }));
    const isVisible = element => {
      if (!element || element.closest(".sr-only")) {
        return false;
      }
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return (
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        Number.parseFloat(style.opacity) > 0 &&
        rect.width > 0 &&
        rect.height > 0
      );
    };
    const measureChrome = element => {
      if (!element) {
        return null;
      }
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return {
        visible: isVisible(element),
        display: style.display,
        visibility: style.visibility,
        width: Math.round(rect.width * 10) / 10,
        height: Math.round(rect.height * 10) / 10,
        fontSize: Number.parseFloat(style.fontSize),
        lineHeight: Number.parseFloat(style.lineHeight),
        scrollWidth: element.scrollWidth,
        clientWidth: element.clientWidth,
        text: text(element),
      };
    };
    const readableSelectors = [
      ".control",
      ".control > span:first-child",
      ".status-line",
      ".export-status",
      ".host-label",
      ".host-label span",
      ".text-hint",
      ".demo-button",
      ".button",
      ".motion-toggle",
      "#game-hint",
      "#sketch-hint",
      ".hint",
      "select",
      "input",
      "textarea",
      ".attribution",
      ".page-footer",
    ];
    const labelFonts = [];
    for (const selector of readableSelectors) {
      for (const element of document.querySelectorAll(selector)) {
        if (!isVisible(element)) {
          continue;
        }
        labelFonts.push(Number.parseFloat(getComputedStyle(element).fontSize));
      }
    }
    const chrome = {
      viewportWidth: innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      header: measureChrome(document.querySelector(".page-header")),
      brand: measureChrome(document.querySelector(".entry-brand")),
      mark: measureChrome(document.querySelector(".entry-mark")),
      brandStrong: measureChrome(
        document.querySelector(".entry-brand-copy strong"),
      ),
      brandSmall: measureChrome(
        document.querySelector(".entry-brand-copy small"),
      ),
      title: measureChrome(document.querySelector("h1")),
      footer: measureChrome(document.querySelector(".page-footer")),
      stage: measureChrome(document.querySelector(".stage")),
      minLabelFont: labelFonts.length ? Math.min(...labelFonts) : null,
      undersizedLabels: labelFonts.filter(fontSize => !(fontSize >= 12)),
    };
    return {
      lang: document.documentElement.lang,
      landmarks: {
        header: document.querySelectorAll("header").length,
        main: document.querySelectorAll("main").length,
        footer: document.querySelectorAll("footer").length,
      },
      h1: [...document.querySelectorAll("h1")].map(text),
      chrome,
      analysisStatus: text(document.querySelector("#analysis-status")),
      skipLink: text(document.querySelector(".skip-link")),
      canvas: canvas
        ? {
            role: canvas.getAttribute("role"),
            label: canvasName,
            description: describedBy(canvas),
            tabIndex: canvas.tabIndex,
            ariaKeyshortcuts: canvas.getAttribute("aria-keyshortcuts") ?? "",
          }
        : null,
      buttons,
      controls,
      video: video
        ? {
            readyState: video.readyState,
            muted: video.muted,
            playsInline: video.playsInline,
            loop: video.loop,
            paused: video.paused,
            currentTime: video.currentTime,
            duration: video.duration,
            videoWidth: video.videoWidth,
            videoHeight: video.videoHeight,
            ariaHidden: video.getAttribute("aria-hidden"),
            tabIndex: video.tabIndex,
            error: video.error
              ? { code: video.error.code, message: video.error.message ?? "" }
              : null,
          }
        : null,
      focusables,
      positiveTabIndex: focusables.filter(item => item.tabIndex > 0),
      loadingVisible: (() => {
        const loading = document.querySelector("#loading");
        if (!loading) {
          return false;
        }
        const style = getComputedStyle(loading);
        return style.display !== "none" && style.visibility !== "hidden";
      })(),
    };
  });
}

async function inspectKeyboardFocus(page, expectedFocusables) {
  const order = [];
  for (let index = 0; index < expectedFocusables.length; index += 1) {
    await page.keyboard.press("Tab");
    order.push(
      await page.evaluate(() => {
        const element = document.activeElement;
        const style = getComputedStyle(element);
        return {
          id: element?.id ?? "",
          tag: element?.tagName.toLowerCase() ?? "",
          className: String(element?.className ?? ""),
          focusVisible: element?.matches(":focus-visible") ?? false,
          outlineWidth: Number.parseFloat(style.outlineWidth) || 0,
          outlineStyle: style.outlineStyle,
          boxShadow: style.boxShadow,
        };
      }),
    );
  }
  return { skip: order[0], second: order[1], order };
}

async function inspectSkipLink(page) {
  const link = await page.evaluate(() => {
    const anchor = document.querySelector(".skip-link");
    const href = anchor?.getAttribute("href") ?? "";
    const id = href.startsWith("#") ? href.slice(1) : "";
    const target = id ? document.getElementById(id) : null;
    return {
      text: anchor?.textContent?.replace(/\s+/g, " ").trim() ?? "",
      href,
      targetId: target?.id ?? "",
      targetTabIndex: target?.tabIndex ?? null,
    };
  });
  if (!link.targetId) {
    return { ...link, activeId: "", hash: "" };
  }
  await page.evaluate(() => {
    if (location.hash) {
      history.replaceState(null, "", location.pathname + location.search);
    }
  });
  await page.locator(".skip-link").focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(100);
  const activated = await page.evaluate(() => ({
    activeId: document.activeElement?.id ?? "",
    hash: location.hash,
  }));
  return { ...link, ...activated };
}

function structureFailures(entry, structure, focus, skipLink) {
  const failures = [];
  if (!structure.lang) {
    failures.push("html lang is missing");
  }
  if (
    structure.landmarks.header < 1 ||
    structure.landmarks.main !== 1 ||
    structure.landmarks.footer < 1
  ) {
    failures.push(
      `expected header/main/footer landmarks, got ${JSON.stringify(structure.landmarks)}`,
    );
  }
  if (structure.h1.length !== 1 || !structure.h1[0]) {
    failures.push(`expected exactly one non-empty h1, got ${JSON.stringify(structure.h1)}`);
  }
  const chrome = structure.chrome;
  if (chrome.scrollWidth > chrome.viewportWidth + 1) {
    failures.push(
      `entry page has horizontal overflow at 1280x720: ${chrome.scrollWidth} > ${chrome.viewportWidth}`,
    );
  }
  if (!chrome.header?.visible || chrome.header.height < 36) {
    failures.push(
      `visible page header must be at least 36px high: ${JSON.stringify(chrome.header)}`,
    );
  }
  if (
    !chrome.brand?.visible ||
    !chrome.mark?.visible ||
    chrome.mark.width < 24 ||
    chrome.mark.height < 24
  ) {
    failures.push(
      `visible entry brand and favicon mark are required: ${JSON.stringify({ brand: chrome.brand, mark: chrome.mark })}`,
    );
  }
  if (
    chrome.brandStrong?.text !== "Mo Creative" ||
    chrome.brandStrong.fontSize < 13
  ) {
    failures.push(
      `visible brand label must read "Mo Creative" at 13px or larger: ${JSON.stringify(chrome.brandStrong)}`,
    );
  }
  const categoryLabel = entry.category === "games" ? "可玩示例" : "创意示例";
  if (
    chrome.brandSmall?.text !== categoryLabel ||
    chrome.brandSmall.fontSize < 12
  ) {
    failures.push(
      `visible brand category label must read "${categoryLabel}" at 12px or larger: ${JSON.stringify(chrome.brandSmall)}`,
    );
  }
  if (
    !chrome.title?.visible ||
    chrome.title.fontSize < 16 ||
    !Number.isFinite(chrome.title.lineHeight) ||
    chrome.title.lineHeight / chrome.title.fontSize < 1.1 ||
    chrome.title.scrollWidth > chrome.title.clientWidth + 1
  ) {
    failures.push(
      `visible h1 title must stay unclipped at 16px or larger: ${JSON.stringify(chrome.title)}`,
    );
  }
  if (
    !chrome.footer?.visible ||
    chrome.footer.height <= 0 ||
    chrome.footer.fontSize < 12
  ) {
    failures.push(
      `visible page footer must be present at 12px or larger: ${JSON.stringify(chrome.footer)}`,
    );
  } else if (
    !chrome.footer.text.includes("Mo Creative showcase") ||
    !chrome.footer.text.includes(entry.title)
  ) {
    failures.push(
      `visible page footer must name the entry: ${JSON.stringify(chrome.footer.text)}`,
    );
  }
  if (
    chrome.header?.visible &&
    chrome.stage?.visible &&
    Math.abs(chrome.stage.width - chrome.header.width) > 1
  ) {
    failures.push(
      `header and stage widths must align: header=${chrome.header.width}, stage=${chrome.stage.width}`,
    );
  }
  if (
    chrome.footer?.visible &&
    chrome.header?.visible &&
    Math.abs(chrome.footer.width - chrome.header.width) > 1
  ) {
    failures.push(
      `footer and header widths must align: footer=${chrome.footer.width}, header=${chrome.header.width}`,
    );
  }
  if (
    chrome.minLabelFont === null ||
    chrome.minLabelFont < 12 ||
    chrome.undersizedLabels.length > 0
  ) {
    failures.push(
      `visible labels and controls must use at least 12px text: ${JSON.stringify({ minLabelFont: chrome.minLabelFont, undersizedLabels: chrome.undersizedLabels })}`,
    );
  }
  if (!skipLink.text || !skipLink.targetId) {
    failures.push("skip link has no readable text");
  } else if (skipLink.targetTabIndex !== -1) {
    failures.push(
      `skip link target #${skipLink.targetId} must have tabindex=-1, got ${skipLink.targetTabIndex}`,
    );
  } else if (
    skipLink.activeId !== skipLink.targetId ||
    skipLink.hash !== `#${skipLink.targetId}`
  ) {
    failures.push(
      `skip link did not move focus to #${skipLink.targetId}: ${JSON.stringify(skipLink)}`,
    );
  }
  if (!structure.canvas) {
    failures.push("#game canvas is missing");
  } else {
    if (structure.canvas.role !== "img") {
      failures.push(`canvas role is ${structure.canvas.role ?? "missing"}, expected img`);
    }
    if (!structure.canvas.label) {
      failures.push("canvas accessible name is missing");
    }
    if (!structure.canvas.description) {
      failures.push("canvas accessible description is missing");
    }
    if (!structure.canvas.ariaKeyshortcuts) {
      failures.push("canvas keyboard shortcut metadata is missing");
    }
    if (structure.canvas.tabIndex < 0) {
      failures.push("canvas is not reachable by keyboard");
    }
  }
  for (const button of structure.buttons) {
    if (!button.text && !button.ariaLabel && !button.labelledBy) {
      failures.push(`button ${button.id || "(anonymous)"} has no accessible name`);
    }
    if (button.tabIndex < 0) {
      failures.push(`button ${button.id || "(anonymous)"} is not keyboard reachable`);
    }
  }
  for (const control of structure.controls) {
    if (!control.name) {
      failures.push(
        `${control.tag} ${control.id || "(anonymous)"} has no accessible name`,
      );
    }
    if (!control.disabled && control.tabIndex < 0) {
      failures.push(
        `${control.tag} ${control.id || "(anonymous)"} is not keyboard reachable`,
      );
    }
  }
  if (structure.video) {
    if (structure.video.readyState < 2) {
      failures.push(
        `source video readyState is ${structure.video.readyState}, expected at least 2`,
      );
    }
    if (!structure.video.muted || !structure.video.playsInline || !structure.video.loop) {
      failures.push("source video must be muted, playsInline, and looping");
    }
    if (structure.video.error) {
      failures.push(`source video has a media error: ${JSON.stringify(structure.video.error)}`);
    }
    if (structure.video.ariaHidden !== "true" || structure.video.tabIndex >= 0) {
      failures.push("hidden source video is exposed as an interactive control");
    }
    if (structure.video.videoWidth <= 0 || structure.video.videoHeight <= 0) {
      failures.push("source video metadata is missing");
    }
    for (const id of ["play-toggle", "seek", "loop-toggle", "export-png", "export-webm"]) {
      const control =
        structure.controls.find(item => item.id === id) ??
        structure.buttons.find(item => item.id === id);
      if (!control) {
        failures.push(`video control #${id} is missing`);
      } else if (!control.name && !control.text) {
        failures.push(`video control #${id} has no accessible name`);
      }
    }
  }
  if (entry.id === "image-playground") {
    for (const id of ["filter", "strength", "reset-filter", "export-png", "play-toggle"]) {
      const control =
        structure.controls.find(item => item.id === id) ??
        structure.buttons.find(item => item.id === id);
      if (!control) {
        failures.push(`image playground control #${id} is missing`);
      } else if (!control.name && !control.text) {
        failures.push(`image playground control #${id} has no accessible name`);
      }
    }
  }
  if (entry.id === "typography-playground") {
    for (const id of [
      "text-input",
      "font-size",
      "align",
      "letter-spacing",
      "line-height",
      "wrap-width",
      "font-family",
      "apply-text",
      "export-png",
    ]) {
      const control =
        structure.controls.find(item => item.id === id) ??
        structure.buttons.find(item => item.id === id);
      if (!control) {
        failures.push(`typography control #${id} is missing`);
      } else if (!control.name && !control.text) {
        failures.push(`typography control #${id} has no accessible name`);
      }
    }
  }
  if (entry.id === "audio-reactive-visualizer") {
    for (const id of [
      "audio-toggle",
      "audio-source",
      "play-toggle",
      "intensity",
      "palette",
    ]) {
      const control =
        structure.controls.find(item => item.id === id) ??
        structure.buttons.find(item => item.id === id);
      if (!control) {
        failures.push(`audio visualizer control #${id} is missing`);
      } else if (!control.name && !control.text) {
        failures.push(`audio visualizer control #${id} has no accessible name`);
      }
    }
    if (!structure.analysisStatus) {
      failures.push("audio visualizer analysis status is missing");
    }
  }
  if (structure.positiveTabIndex.length > 0) {
    failures.push("positive tabindex values disturb the natural focus order");
  }
  if (!focus.skip.focusVisible || focus.skip.outlineWidth < 2) {
    failures.push(
      `skip link focus is not visibly outlined (focus-visible=${focus.skip.focusVisible}, ` +
        `outlineWidth=${focus.skip.outlineWidth})`,
    );
  }
  if (focus.order.length !== structure.focusables.length) {
    failures.push(
      `expected ${structure.focusables.length} tab stops, observed ${focus.order.length}`,
    );
  }
  for (const [index, item] of focus.order.entries()) {
    if (!item.focusVisible) {
      failures.push(`tab stop ${index + 1} (${item.tag} ${item.id}) is not :focus-visible`);
    }
    if (item.outlineWidth < 2 && item.boxShadow === "none") {
      failures.push(`tab stop ${index + 1} (${item.tag} ${item.id}) has no visible focus style`);
    }
  }
  return failures;
}

async function sampleCanvas(page) {
  return page.evaluate(() => {
    const canvas = document.querySelector("#game");
    const context = canvas?.getContext("2d");
    if (!canvas || !context) {
      return { available: false, reason: "canvas 2D context is unavailable" };
    }
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let nonBlackPixels = 0;
    let hash = 2166136261;
    for (let index = 0; index < data.length; index += 1) {
      if (index % 4 !== 3 && data[index] !== 0) {
        nonBlackPixels += 1;
      }
      if (index % 97 === 0) {
        hash ^= data[index];
        hash = Math.imul(hash, 16777619);
      }
    }
    return {
      available: true,
      nonBlackPixels,
      hash: hash >>> 0,
    };
  });
}

async function inspectReducedMotion(context, entry, origin) {
  const requiresMotionToggle = entry.id !== "yiren-autochess";
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await waitForRunning(page, entry, origin);
    if (entry.id === "video-player") {
      await page.waitForFunction(
        () => {
          const video = document.querySelector("#video-source");
          const status = document.querySelector("#video-status");
          const gate = document.querySelector("#autoplay-gate");
          return (
            video &&
            video.readyState >= 2 &&
            status?.dataset.state === "limited" &&
            gate?.hidden === false
          );
        },
        undefined,
        { timeout: 15_000 },
      );
    }
    await page.waitForTimeout(350);
    const canvasBefore = await sampleCanvas(page);
    const videoBefore = await page.evaluate(() => {
      const video = document.querySelector("#video-source");
      return video
        ? {
            present: true,
            paused: video.paused,
            currentTime: video.currentTime,
            readyState: video.readyState,
          }
        : { present: false };
    });
    await page.waitForTimeout(300);
    const canvasAfter = await sampleCanvas(page);
    const videoAfter = await page.evaluate(() => {
      const video = document.querySelector("#video-source");
      return video
        ? {
            present: true,
            paused: video.paused,
            currentTime: video.currentTime,
            readyState: video.readyState,
          }
        : { present: false };
    });
    const result = await page.evaluate(() => {
      const loadingMark = document.querySelector(".loading-mark");
      const motionToggle = document.querySelector("[data-motion-toggle]");
      const playToggle = document.querySelector("#play-toggle");
      const toggle = motionToggle ?? playToggle;
      const style = loadingMark ? getComputedStyle(loadingMark) : null;
      const toggleStyle = toggle ? getComputedStyle(toggle) : null;
      const toggleRect = toggle ? toggle.getBoundingClientRect() : null;
      const video = document.querySelector("#video-source");
      return {
        motion: window.__moCreativeMotion ?? null,
        ticks: window.__moCreativeRuntimeTickCount ?? null,
        videoPaused: video ? video.paused : null,
        loadingAnimationName: style?.animationName ?? null,
        loadingAnimationDuration: style?.animationDuration ?? null,
        toggle: toggle
          ? {
              id: toggle.id,
              text: toggle.textContent?.trim() ?? "",
              pressed: toggle.getAttribute("aria-pressed"),
              visible: Boolean(
                toggleRect &&
                  toggleRect.width > 0 &&
                  toggleRect.height > 0 &&
                  toggleStyle?.display !== "none" &&
                  toggleStyle?.visibility !== "hidden" &&
                  Number.parseFloat(toggleStyle?.opacity ?? "1") > 0,
              ),
            }
          : null,
      };
    });
    const waitForToggleState = async paused => {
      const expectedText = paused ? "播放" : "暂停";
      const expectedPressed = paused ? "false" : "true";
      try {
        await page.waitForFunction(
          desired => {
            const toggle =
              document.querySelector("[data-motion-toggle]") ??
              document.querySelector("#play-toggle");
            return (
              window.__moCreativeMotion?.paused === desired.paused &&
              toggle?.textContent?.trim() === desired.text &&
              toggle?.getAttribute("aria-pressed") === desired.pressed
            );
          },
          {
            paused,
            text: expectedText,
            pressed: expectedPressed,
          },
          { timeout: 8_000 },
        );
        return true;
      } catch {
        return false;
      }
    };
    let interaction = null;
    if (result.toggle) {
      const selector = result.toggle.id
        ? `#${result.toggle.id}`
        : "[data-motion-toggle]";
      await page.locator(selector).click();
      const resumeSettled = await waitForToggleState(false);
      await page.waitForTimeout(300);
      const resumed = await page.evaluate(() => {
        const toggle =
          document.querySelector("[data-motion-toggle]") ??
          document.querySelector("#play-toggle");
        const video = document.querySelector("#video-source");
        return {
          paused: window.__moCreativeMotion?.paused ?? null,
          ticks: window.__moCreativeRuntimeTickCount ?? null,
          videoPaused: video ? video.paused : null,
          toggle: toggle
            ? {
                id: toggle.id,
                text: toggle.textContent?.trim() ?? "",
                pressed: toggle.getAttribute("aria-pressed"),
              }
            : null,
        };
      });
      const resumedCanvas = await sampleCanvas(page);
      await page.locator(selector).click();
      const pauseSettled = await waitForToggleState(true);
      await page.waitForTimeout(200);
      const pausedTicksBefore = await page.evaluate(
        () => window.__moCreativeRuntimeTickCount ?? null,
      );
      const pausedCanvasBefore = await sampleCanvas(page);
      await page.waitForTimeout(300);
      const paused = await page.evaluate(() => {
        const toggle =
          document.querySelector("[data-motion-toggle]") ??
          document.querySelector("#play-toggle");
        const video = document.querySelector("#video-source");
        return {
          paused: window.__moCreativeMotion?.paused ?? null,
          ticks: window.__moCreativeRuntimeTickCount ?? null,
          videoPaused: video ? video.paused : null,
          toggle: toggle
            ? {
                id: toggle.id,
                text: toggle.textContent?.trim() ?? "",
                pressed: toggle.getAttribute("aria-pressed"),
              }
            : null,
        };
      });
      const pausedCanvasAfter = await sampleCanvas(page);
      const tickDelta = (start, end) =>
        Number.isFinite(start) && Number.isFinite(end) ? end - start : null;
      interaction = {
        resumeSettled,
        pauseSettled,
        resumed: {
          ...resumed,
          tickDelta: tickDelta(result.ticks, resumed.ticks),
          canvasChanged:
            resumedCanvas.available &&
            canvasAfter.available &&
            resumedCanvas.hash !== canvasAfter.hash,
        },
        paused: {
          ...paused,
          tickDelta: tickDelta(pausedTicksBefore, paused.ticks),
          canvasStatic:
            pausedCanvasBefore.available &&
            pausedCanvasAfter.available &&
            pausedCanvasBefore.hash === pausedCanvasAfter.hash,
        },
      };
    }
    const failures = [];
    if (errors.length > 0) {
      failures.push(`page errors under reduced motion: ${errors.join("; ")}`);
    }
    if (!result.motion || result.motion.reduced !== true) {
      failures.push("reduced-motion preference was not detected");
    }
    if (!result.motion || result.motion.paused !== true) {
      failures.push("animation was not paused under reduced motion");
    }
    if (result.loadingAnimationName !== "none") {
      failures.push(
        `loading animation is not disabled (name=${result.loadingAnimationName}, ` +
          `duration=${result.loadingAnimationDuration})`,
      );
    }
    if (!canvasBefore.available || !canvasAfter.available) {
      failures.push(
        `reduced-motion canvas sample is unavailable: ${
          canvasBefore.reason ?? canvasAfter.reason ?? "unknown reason"
        }`,
      );
    } else {
      if (canvasBefore.nonBlackPixels === 0) {
        failures.push("reduced-motion canvas has no visible pixels");
      }
      if (canvasBefore.hash !== canvasAfter.hash) {
        failures.push("reduced-motion canvas is still changing over time");
      }
    }
    if (videoBefore.present) {
      if (!videoBefore.paused || !videoAfter.paused) {
        failures.push("source video is still playing under reduced motion");
      }
      if (Math.abs(videoAfter.currentTime - videoBefore.currentTime) > 0.02) {
        failures.push("source video currentTime changed under reduced motion");
      }
    }
    if (requiresMotionToggle && !result.toggle) {
      failures.push("the paused animation control is missing");
    }
    if (requiresMotionToggle && result.toggle && !result.toggle.visible) {
      failures.push("the paused animation control is not visible");
    }
    if (
      result.toggle &&
      (result.toggle.pressed !== "false" || result.toggle.text !== "播放")
    ) {
      failures.push(
        `motion toggle does not expose a paused state: ${JSON.stringify(result.toggle)}`,
      );
    }
    if (result.toggle && interaction) {
      if (!interaction.resumeSettled || interaction.resumed.paused !== false) {
        failures.push(
          `motion toggle did not resume the runtime loop: ${JSON.stringify(interaction.resumed)}`,
        );
      }
      if (
        interaction.resumed.toggle?.text !== "暂停" ||
        interaction.resumed.toggle?.pressed !== "true"
      ) {
        failures.push(
          `motion toggle does not expose a resumed state: ${JSON.stringify(interaction.resumed.toggle)}`,
        );
      }
      if (
        interaction.resumed.tickDelta === null ||
        interaction.resumed.tickDelta <= 0
      ) {
        failures.push(
          `resuming motion did not advance runtime ticks: ${JSON.stringify(interaction.resumed)}`,
        );
      }
      if (videoBefore.present && interaction.resumed.videoPaused !== false) {
        failures.push(
          `source video did not resume after the play control: ${JSON.stringify(interaction.resumed)}`,
        );
      }
      if (!interaction.pauseSettled || interaction.paused.paused !== true) {
        failures.push(
          `motion toggle did not pause the runtime loop: ${JSON.stringify(interaction.paused)}`,
        );
      }
      if (
        interaction.paused.toggle?.text !== "播放" ||
        interaction.paused.toggle?.pressed !== "false"
      ) {
        failures.push(
          `motion toggle does not expose a paused state after clicking: ${JSON.stringify(interaction.paused.toggle)}`,
        );
      }
      if (interaction.paused.tickDelta !== 0) {
        failures.push(
          `pausing motion did not stop runtime ticks: ${JSON.stringify(interaction.paused)}`,
        );
      }
      if (videoBefore.present && interaction.paused.videoPaused !== true) {
        failures.push(
          `source video did not pause after the pause control: ${JSON.stringify(interaction.paused)}`,
        );
      }
      if (interaction.paused.canvasStatic !== true) {
        failures.push(
          `paused motion did not keep the canvas static: ${JSON.stringify(interaction.paused)}`,
        );
      }
    }
    return {
      ...result,
      canvas: {
        before: canvasBefore,
        after: canvasAfter,
        static: canvasBefore.hash === canvasAfter.hash,
      },
      video: { before: videoBefore, after: videoAfter },
      interaction,
      pageErrors: errors,
      failures,
      passed: failures.length === 0,
    };
  } finally {
    await page.close();
  }
}

async function inspectEntry(context, entry, origin) {
  const page = await context.newPage();
  const pageErrors = [];
  const failedRequests = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("requestfailed", request => {
    failedRequests.push(`${request.url()}: ${request.failure()?.errorText ?? "failed"}`);
  });
  try {
    await waitForRunning(page, entry, origin);
    const structure = await inspectStructure(page);
    const focus = await inspectKeyboardFocus(page, structure.focusables);
    const skipLink = await inspectSkipLink(page);
    const axeResults = await new AxeBuilder({ page }).analyze();
    const serious = axeResults.violations
      .filter(violation => ["serious", "critical"].includes(violation.impact))
      .map(violation => ({
        id: violation.id,
        impact: violation.impact,
        help: violation.help,
        nodes: violation.nodes.map(node => ({
          target: node.target,
          summary: node.failureSummary,
        })),
      }));
    const failures = structureFailures(entry, structure, focus, skipLink);
    for (const violation of serious) {
      failures.push(
        `axe ${violation.impact}: ${violation.id} — ${violation.help} ` +
          `(${violation.nodes.length} node${violation.nodes.length === 1 ? "" : "s"})`,
      );
    }
    if (pageErrors.length > 0) {
      failures.push(`page errors: ${pageErrors.join("; ")}`);
    }
    if (failedRequests.length > 0) {
      failures.push(`failed requests: ${failedRequests.join("; ")}`);
    }
    const reducedMotion = await inspectReducedMotion(context, entry, origin);
    failures.push(...reducedMotion.failures);
    return {
      title: entry.title,
      path: entry.path,
      category: entry.category,
      structure,
      focus,
      skipLink,
      axe: {
        violationCount: axeResults.violations.length,
        seriousOrCritical: serious,
        passes: axeResults.passes.length,
        incomplete: axeResults.incomplete.length,
      },
      reducedMotion,
      pageErrors,
      failedRequests,
      failures,
      passed: failures.length === 0,
    };
  } catch (error) {
    return {
      title: entry.title,
      path: entry.path,
      category: entry.category,
      pageErrors,
      failedRequests,
      failures: [error.message],
      passed: false,
    };
  } finally {
    await page.close();
  }
}

async function inspectHome(context, origin, label, viewport) {
  const page = await context.newPage();
  const pageErrors = [];
  const failedRequests = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("requestfailed", request => {
    failedRequests.push(`${request.url()}: ${request.failure()?.errorText ?? "failed"}`);
  });
  try {
    await page.setViewportSize(viewport);
    const response = await page.goto(`${origin}/`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!response || response.status() !== 200) {
      fail(
        `showcase home ${label}: expected HTTP 200, got ${response?.status() ?? "none"}`,
      );
    }
    await page.waitForSelector("h1");
    await page.waitForTimeout(200);
    const structure = await page.evaluate(() => {
      const text = element =>
        element?.textContent?.replace(/\s+/g, " ").trim() ?? "";
      const posters = [...document.querySelectorAll(".run-poster")];
      const navLinks = [...document.querySelectorAll(".site-nav a")];
      return {
        lang: document.documentElement.lang,
        landmarks: {
          header: document.querySelectorAll("header").length,
          main: document.querySelectorAll("main").length,
          footer: document.querySelectorAll("footer").length,
        },
        h1: [...document.querySelectorAll("h1")].map(text),
        skipLink: {
          text: text(document.querySelector(".skip-link")),
          target: document.querySelector(".skip-link")?.getAttribute("href") ?? "",
        },
        navLinks: navLinks.map(link => ({
          text: text(link),
          href: link.getAttribute("href") ?? "",
        })),
        posters: posters.map(link => ({
          href: link.getAttribute("href") ?? "",
          name:
            link.getAttribute("aria-label")?.trim() ||
            link.querySelector("img")?.getAttribute("alt")?.trim() ||
            "",
        })),
        heroTitle:
          document.querySelector(".hero-demo iframe")?.getAttribute("title") ?? "",
      };
    });
    structure.skipLink = await inspectSkipLink(page);
    const axeResults = await new AxeBuilder({ page }).analyze();
    const serious = axeResults.violations
      .filter(violation => ["serious", "critical"].includes(violation.impact))
      .map(violation => ({
        id: violation.id,
        impact: violation.impact,
        help: violation.help,
        nodes: violation.nodes.map(node => ({
          target: node.target,
          summary: node.failureSummary,
        })),
      }));
    const failures = [];
    if (!structure.lang) {
      failures.push("html lang is missing");
    }
    if (
      structure.landmarks.header < 1 ||
      structure.landmarks.main !== 1 ||
      structure.landmarks.footer < 1
    ) {
      failures.push(
        `expected header/main/footer landmarks, got ${JSON.stringify(structure.landmarks)}`,
      );
    }
    if (structure.h1.length !== 1 || !structure.h1[0]) {
      failures.push(
        `expected exactly one non-empty h1, got ${JSON.stringify(structure.h1)}`,
      );
    }
    if (!structure.skipLink.text || !structure.skipLink.targetId) {
      failures.push("skip link is missing readable text or an in-page target");
    } else if (structure.skipLink.targetTabIndex !== -1) {
      failures.push(
        `skip link target #${structure.skipLink.targetId} must have tabindex=-1, got ${structure.skipLink.targetTabIndex}`,
      );
    } else if (
      structure.skipLink.activeId !== structure.skipLink.targetId ||
      structure.skipLink.hash !== `#${structure.skipLink.targetId}`
    ) {
      failures.push(
        `skip link did not move focus to #${structure.skipLink.targetId}: ${JSON.stringify(structure.skipLink)}`,
      );
    }
    if (structure.navLinks.length !== 5) {
      failures.push(`expected five primary nav links, got ${structure.navLinks.length}`);
    }
    for (const link of structure.navLinks) {
      if (!link.text || !link.href) {
        failures.push(`nav link is missing text or href: ${JSON.stringify(link)}`);
      }
    }
    if (structure.posters.length !== 9) {
      failures.push(`expected nine poster links, got ${structure.posters.length}`);
    }
    for (const poster of structure.posters) {
      if (!poster.href || !poster.name) {
        failures.push(
          `poster link is missing href or accessible name: ${JSON.stringify(poster)}`,
        );
      }
    }
    if (!structure.heroTitle) {
      failures.push("hero iframe has no descriptive title");
    }
    for (const violation of serious) {
      failures.push(
        `axe ${violation.impact}: ${violation.id} — ${violation.help} ` +
          `(${violation.nodes.length} node${violation.nodes.length === 1 ? "" : "s"})`,
      );
    }
    if (pageErrors.length > 0) {
      failures.push(`page errors: ${pageErrors.join("; ")}`);
    }
    if (failedRequests.length > 0) {
      failures.push(`failed requests: ${failedRequests.join("; ")}`);
    }
    return {
      label,
      viewport,
      structure,
      axe: {
        violationCount: axeResults.violations.length,
        seriousOrCritical: serious,
        passes: axeResults.passes.length,
        incomplete: axeResults.incomplete.length,
      },
      pageErrors,
      failedRequests,
      failures,
      passed: failures.length === 0,
    };
  } catch (error) {
    return {
      label,
      viewport,
      pageErrors,
      failedRequests,
      failures: [error.message],
      passed: false,
    };
  } finally {
    await page.close();
  }
}

async function main() {
  if (!existsSync(join(siteDir, "index.html"))) {
    fail("_site/index.html is missing; run node scripts/build-showcase.mjs first");
  }
  const { entries } = readManifestEntries();
  const { server, origin } = await startServer();
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  const browser = await chromium.launch({
    args: ["--no-sandbox"],
    ...(executablePath ? { executablePath } : {}),
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  await context.route("https://s1.hdslb.com/**", route =>
    route.fulfill({
      status: 200,
      contentType: "text/javascript; charset=utf-8",
      body: "",
    }),
  );
  const report = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    origin,
    engine: "axe-core via @axe-core/playwright",
    failOnImpacts: ["serious", "critical"],
    entries: {},
    failures: [],
  };
  try {
    for (const home of [
      { label: "desktop", viewport: { width: 1280, height: 720 } },
      { label: "mobile", viewport: { width: 390, height: 844 } },
      { label: "landscape", viewport: { width: 568, height: 320 } },
    ]) {
      console.log(`A11y: Showcase home (${home.label})`);
      const result = await inspectHome(context, origin, home.label, home.viewport);
      report.entries[`home-${home.label}`] = result;
      if (!result.passed) {
        report.failures.push(
          `Showcase home (${home.label}): ${result.failures.join("; ")}`,
        );
        console.error(`  FAIL: ${result.failures.join("; ")}`);
      } else {
        console.log(`  axe serious/critical=0, landmarks=ok, links=ok`);
      }
    }
    for (const entry of entries) {
      console.log(`A11y: ${entry.title}`);
      const result = await inspectEntry(context, entry, origin);
      report.entries[entry.id] = result;
      if (!result.passed) {
        report.failures.push(`${entry.title}: ${result.failures.join("; ")}`);
        console.error(`  FAIL: ${result.failures.join("; ")}`);
      } else {
        console.log(
          `  axe serious/critical=0, landmarks=ok, keyboard=ok, reduced-motion=ok`,
        );
      }
    }
  } finally {
    await context.close();
    await browser.close();
    server.close();
  }
  report.passed = report.failures.length === 0;
  writeReport(report);
  console.log(`Accessibility report: ${reportPath}`);
  if (!report.passed) {
    fail(report.failures.join("\n"));
  }
  console.log(
    `Accessibility smoke passed for the showcase home and ${entries.length} entries.`,
  );
}

main().catch(error => {
  const report = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    passed: false,
    failures: [error.message],
    entries: {},
  };
  writeReport(report);
  console.error(`accessibility smoke failed: ${error.message}`);
  process.exit(1);
});
