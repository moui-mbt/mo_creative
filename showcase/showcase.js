(() => {
  const runSelector = "a[data-run-iframe]";
  const posterSelector = "img[data-poster-src]";
  const closeLabel = "关闭演示";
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
    const loading = document.createElement("div");
    loading.className = "run-loading";
    loading.setAttribute("role", "status");
    loading.textContent = "正在载入演示…";
    const clearLoading = () => {
      loading.remove();
      stage.removeAttribute("aria-busy");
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
    iframe.tabIndex = 0;
    iframe.focus();
  });
})();
