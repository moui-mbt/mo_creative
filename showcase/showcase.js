(() => {
  const runSelector = "a[data-run-iframe]";
  const posterSelector = "img[data-poster-src]";
  const posterSourceSelector = "source[data-poster-src]";
  const closeLabel = "关闭演示";
  const loadTimeoutMs = 12_000;
  const posterSourceSizes = (poster, image) => {
    const rect = poster.getBoundingClientRect();
    const intrinsicWidth = Number(image.getAttribute("width")) || 1280;
    const intrinsicHeight = Number(image.getAttribute("height")) || 720;
    const coverWidth = Math.max(
      rect.width,
      rect.height > 0 ? (rect.height * intrinsicWidth) / intrinsicHeight : 0,
    );
    return `${Math.ceil(coverWidth > 0 ? coverWidth : intrinsicWidth)}px`;
  };
  const markPosterLoaded = image => {
    image.classList.add("is-loaded");
    image.closest(".run-poster")?.setAttribute("data-poster-loaded", "");
  };
  const loadPoster = poster => {
    const image = poster.querySelector(posterSelector);
    if (!image || image.hasAttribute("src")) {
      return;
    }
    const source = image
      .closest("picture")
      ?.querySelector(posterSourceSelector);
    if (source && !source.hasAttribute("srcset")) {
      if (source.dataset.posterSrcset) {
        source.sizes = posterSourceSizes(poster, image);
        source.srcset = source.dataset.posterSrcset;
      } else {
        source.srcset = source.dataset.posterSrc;
      }
    }
    image.addEventListener("load", () => markPosterLoaded(image), {
      once: true,
    });
    image.loading = "eager";
    image.src = image.dataset.posterSrc;
  };
  const dismissActiveRun = () => {
    const close = document.querySelector("[data-run-stage] .run-close");
    if (close instanceof HTMLButtonElement) {
      close.click();
    }
  };
  const posters = [...document.querySelectorAll(".run-poster")];
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) {
            continue;
          }
          loadPoster(entry.target);
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "200px 0px", threshold: 0 },
    );
    for (const poster of posters) {
      observer.observe(poster);
    }
  } else {
    for (const poster of posters) {
      loadPoster(poster);
    }
  }

  const heroFrame = document.querySelector(".hero-demo-frame");
  const heroIframe = heroFrame?.querySelector("iframe");
  if (heroFrame && heroIframe) {
    const heroSrc =
      heroIframe.dataset.heroSrc || heroIframe.getAttribute("src") || "";
    heroIframe.removeAttribute("src");
    const heroTouchMedia = window.matchMedia?.(
      "(hover: none), (pointer: coarse)",
    );
    const heroNarrowMedia = window.matchMedia?.("(max-width: 760px)");
    const activate = document.createElement("button");
    activate.type = "button";
    activate.className = "hero-activate";
    activate.hidden = true;
    const heroTitle = heroIframe.title || "Mo Creative 实时演示";
    const activateAriaLabel = `点按互动：${heroTitle}`;
    activate.setAttribute("aria-label", activateAriaLabel);
    const activateLabel = document.createElement("span");
    activateLabel.className = "hero-activate-label";
    activateLabel.textContent = "点按互动";
    activate.append(activateLabel);
    const deactivate = document.createElement("button");
    deactivate.type = "button";
    deactivate.className = "hero-deactivate";
    deactivate.textContent = "结束互动";
    deactivate.setAttribute("aria-label", "结束互动，恢复页面浏览");
    deactivate.hidden = true;
    let heroGuardActive = false;
    let heroLoadState = "idle";
    let heroInteractiveRequested = false;
    let heroLoadTimer = 0;
    let heroRetryCount = 0;
    let heroFocusOnLoad = false;
    const heroLoading = document.createElement("div");
    heroLoading.className = "run-loading";
    heroLoading.setAttribute("role", "status");
    heroLoading.textContent = "正在载入互动演示…";
    const setActivateLabel = (label, ariaLabel = activateAriaLabel) => {
      activateLabel.textContent = label;
      activate.setAttribute("aria-label", ariaLabel);
    };
    const clearHeroLoadTimer = () => {
      if (heroLoadTimer !== 0) {
        window.clearTimeout(heroLoadTimer);
        heroLoadTimer = 0;
      }
    };
    const showHeroLoadingStatus = () => {
      clearHeroLoadTimer();
      heroLoading.className = "run-loading";
      heroLoading.setAttribute("role", "status");
      heroLoading.textContent = "正在载入互动演示…";
      if (!heroLoading.isConnected) {
        heroFrame.append(heroLoading);
      }
    };
    const showHeroLoadError = () => {
      heroLoadTimer = 0;
      heroLoadState = "error";
      heroFrame.classList.remove("is-hero-loaded", "is-interactive");
      heroFrame.removeAttribute("aria-busy");
      heroFocusOnLoad = !heroGuardActive;
      heroLoading.className = "run-loading is-error";
      heroLoading.setAttribute("role", "alert");
      heroLoading.replaceChildren();
      const message = document.createElement("span");
      message.textContent = "互动演示载入超时";
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "run-retry";
      retry.textContent = "重试";
      retry.setAttribute("aria-label", "重试载入互动演示");
      retry.addEventListener("click", () => {
        heroRetryCount += 1;
        heroLoadState = "loading";
        heroFrame.setAttribute("aria-busy", "true");
        showHeroLoadingStatus();
        const retryUrl = new URL(heroSrc, window.location.href);
        retryUrl.searchParams.set("retry", String(heroRetryCount));
        heroIframe.src = retryUrl.href;
        heroFocusOnLoad = true;
        startHeroLoadTimer();
      });
      heroLoading.append(message, retry);
      if (!heroLoading.isConnected) {
        heroFrame.append(heroLoading);
      }
      retry.focus({ preventScroll: true });
    };
    const startHeroLoadTimer = () => {
      clearHeroLoadTimer();
      heroLoadTimer = window.setTimeout(showHeroLoadError, loadTimeoutMs);
    };
    const completeHeroActivation = () => {
      if (
        !heroGuardActive ||
        !heroInteractiveRequested ||
        heroLoadState !== "loaded"
      ) {
        return;
      }
      heroFrame.classList.add("is-interactive");
      activate.hidden = true;
      deactivate.hidden = false;
      heroIframe.inert = false;
      heroIframe.focus({ preventScroll: true });
    };
    const requestHero = () => {
      if (!heroSrc || heroLoadState !== "idle") {
        return;
      }
      heroLoadState = "loading";
      heroFrame.setAttribute("aria-busy", "true");
      showHeroLoadingStatus();
      heroIframe.src = heroSrc;
      startHeroLoadTimer();
    };
    const unloadHero = () => {
      clearHeroLoadTimer();
      heroLoading.remove();
      heroIframe.removeAttribute("src");
      heroLoadState = "idle";
      heroInteractiveRequested = false;
      heroRetryCount = 0;
      heroFocusOnLoad = false;
      heroFrame.classList.remove("is-hero-loaded", "is-interactive");
      heroFrame.removeAttribute("aria-busy");
      setActivateLabel("点按互动");
    };
    const setHeroInteractive = interactive => {
      if (!heroGuardActive) {
        return;
      }
      if (interactive) {
        heroInteractiveRequested = true;
        if (heroLoadState === "loaded") {
          completeHeroActivation();
        } else {
          setActivateLabel(
            "正在载入互动演示…",
            `正在载入互动演示：${heroTitle}`,
          );
          requestHero();
        }
        return;
      }
      heroInteractiveRequested = false;
      heroFrame.classList.remove("is-interactive");
      activate.hidden = false;
      deactivate.hidden = true;
      heroIframe.inert = true;
      unloadHero();
      activate.focus({ preventScroll: true });
    };
    activate.addEventListener("click", () => setHeroInteractive(true));
    deactivate.addEventListener("click", () => setHeroInteractive(false));
    heroIframe.addEventListener("load", () => {
      if (!heroIframe.hasAttribute("src")) {
        return;
      }
      clearHeroLoadTimer();
      heroLoading.remove();
      heroLoadState = "loaded";
      heroFrame.classList.add("is-hero-loaded");
      heroFrame.removeAttribute("aria-busy");
      setActivateLabel("点按互动");
      if (heroInteractiveRequested) {
        completeHeroActivation();
      } else if (!heroGuardActive && heroFocusOnLoad) {
        heroIframe.focus({ preventScroll: true });
      }
      heroFocusOnLoad = false;
    });
    heroFrame.append(activate, deactivate);
    const syncHeroGuard = () => {
      const shouldGuard =
        Boolean(heroTouchMedia?.matches || heroNarrowMedia?.matches) ||
        window.innerWidth <= 760;
      const changed = shouldGuard !== heroGuardActive;
      heroGuardActive = shouldGuard;
      if (shouldGuard) {
        if (changed) {
          heroFrame.classList.add("is-touch-guarded");
          activate.hidden = false;
          deactivate.hidden = true;
          heroIframe.inert = true;
          unloadHero();
        }
        return;
      }
      if (changed) {
        unloadHero();
      }
      heroFrame.classList.remove("is-touch-guarded");
      heroFrame.classList.remove("is-interactive");
      activate.hidden = true;
      deactivate.hidden = true;
      heroIframe.inert = false;
      heroInteractiveRequested = false;
      requestHero();
    };
    for (const media of [heroTouchMedia, heroNarrowMedia]) {
      if (media?.addEventListener) {
        media.addEventListener("change", syncHeroGuard);
      } else {
        media?.addListener?.(syncHeroGuard);
      }
    }
    window.addEventListener("resize", syncHeroGuard, { passive: true });
    syncHeroGuard();
  }

  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0) {
      return;
    }
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    const link = target?.closest(runSelector);
    const stage = link?.closest("[data-run-stage]");
    const src = link?.dataset.runIframe;
    if (!link || !stage || !src) {
      return;
    }

    event.preventDefault();
    dismissActiveRun();
    let loadTimer = 0;
    let retryCount = 0;
    const loading = document.createElement("div");
    const showLoadingStatus = () => {
      loading.className = "run-loading";
      loading.setAttribute("role", "status");
      loading.textContent = "正在载入演示…";
    };
    showLoadingStatus();
    const clearLoading = () => {
      if (loadTimer !== 0) {
        clearTimeout(loadTimer);
        loadTimer = 0;
      }
      loading.remove();
      stage.removeAttribute("aria-busy");
    };
    const showLoadError = () => {
      loadTimer = 0;
      loading.className = "run-loading is-error";
      loading.setAttribute("role", "alert");
      loading.replaceChildren();
      const message = document.createElement("span");
      message.textContent = "演示载入超时";
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "run-retry";
      retry.textContent = "重试";
      retry.setAttribute("aria-label", "重试载入演示");
      retry.addEventListener("click", () => {
        showLoadingStatus();
        stage.setAttribute("aria-busy", "true");
        retryCount += 1;
        const retryUrl = new URL(src, window.location.href);
        retryUrl.searchParams.set("retry", String(retryCount));
        iframe.src = retryUrl.href;
        startLoadTimer();
        iframe.focus({ preventScroll: true });
      });
      loading.append(message, retry);
      stage.removeAttribute("aria-busy");
      retry.focus({ preventScroll: true });
    };
    const startLoadTimer = () => {
      if (loadTimer !== 0) {
        clearTimeout(loadTimer);
      }
      loadTimer = window.setTimeout(showLoadError, loadTimeoutMs);
    };
    const iframe = document.createElement("iframe");
    iframe.src = src;
    iframe.title =
      link.dataset.runTitle ||
      link.getAttribute("aria-label") ||
      "Mo Creative 交互式示例";
    iframe.allow = link.dataset.runAllow || "fullscreen";
    iframe.referrerPolicy =
      link.dataset.runReferrerpolicy || "no-referrer";
    iframe.loading = "eager";
    iframe.className = "run-iframe";
    const close = document.createElement("button");
    close.type = "button";
    close.className = "run-close";
    close.textContent = closeLabel;
    close.setAttribute("aria-label", "关闭演示，返回预览");
    close.addEventListener("click", () => {
      clearLoading();
      iframe.remove();
      close.remove();
      link.hidden = false;
      link.focus({ preventScroll: true });
    });
    iframe.addEventListener("load", clearLoading, { once: true });
    link.hidden = true;
    stage.setAttribute("aria-busy", "true");
    stage.append(loading, iframe, close);
    startLoadTimer();
    iframe.tabIndex = 0;
    iframe.focus();
  });
})();
