(() => {
  const runSelector = "a[data-run-iframe]";
  const posterSelector = "img[data-poster-src]";
  const closeLabel = "关闭演示";
  const loadTimeoutMs = 12_000;
  const markPosterLoaded = image => {
    image.classList.add("is-loaded");
    image.closest(".run-poster")?.setAttribute("data-poster-loaded", "");
  };
  const loadPoster = poster => {
    const image = poster.querySelector(posterSelector);
    if (!image || image.hasAttribute("src")) {
      return;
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
    const heroTouchMedia = window.matchMedia?.(
      "(hover: none), (pointer: coarse)",
    );
    const heroNarrowMedia = window.matchMedia?.("(max-width: 760px)");
    const activate = document.createElement("button");
    activate.type = "button";
    activate.className = "hero-activate";
    activate.hidden = true;
    activate.setAttribute(
      "aria-label",
      `点按互动：${heroIframe.title || "Mo Creative 实时演示"}`,
    );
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
    const setHeroInteractive = interactive => {
      if (!heroGuardActive) {
        return;
      }
      heroFrame.classList.toggle("is-interactive", interactive);
      activate.hidden = interactive;
      deactivate.hidden = !interactive;
      heroIframe.inert = !interactive;
      if (interactive) {
        heroIframe.focus({ preventScroll: true });
      } else {
        activate.focus({ preventScroll: true });
      }
    };
    activate.addEventListener("click", () => setHeroInteractive(true));
    deactivate.addEventListener("click", () => setHeroInteractive(false));
    heroFrame.append(activate, deactivate);
    const syncHeroGuard = () => {
      const shouldGuard =
        Boolean(heroTouchMedia?.matches || heroNarrowMedia?.matches) ||
        window.innerWidth <= 760;
      if (shouldGuard === heroGuardActive) {
        return;
      }
      heroGuardActive = shouldGuard;
      heroFrame.classList.toggle("is-touch-guarded", shouldGuard);
      heroFrame.classList.remove("is-interactive");
      activate.hidden = !shouldGuard;
      deactivate.hidden = true;
      heroIframe.inert = shouldGuard;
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
