/* ==========================================================================
   RiNiko Portfolio — Scripts
   --------------------------------------------------------------------------
   Table of contents
     1. Helpers & client detection
     2. Scroll to top
     3. Loading screen
     4. Mobile & browser quirks
     5. Element lifecycle (load / unload)
     6. Click-to-play videos
     7. Mobile column reordering
     8. Scroll-triggered reveal animations
     9. Section routing
    10. Initialization
   ========================================================================== */

(() => {
  "use strict";

  /* ========================================================================
     1. Helpers & client detection
     ======================================================================== */

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) =>
    Array.from(scope.querySelectorAll(selector));

  const body = document.body;
  const BASE_TITLE = document.title;

  /**
   * Minimal user-agent sniffing. Only the bits the site actually needs are
   * kept: touch-device detection and the iOS/Android layout workarounds.
   */
  const detectClient = () => {
    const ua = navigator.userAgent;
    const client = {
      os: "other",
      osVersion: 0,
      mobile: false,
      supportsDynamicViewportUnits: false,
    };

    const parseUnderscoreVersion = (value) =>
      parseFloat(value.replace("_", ".").replace("_", ""));

    const osRules = [
      ["ios", /([0-9_]+) like Mac OS X/, parseUnderscoreVersion],
      ["ios", /CPU like Mac OS X/, () => 0],
      ["ios", /iPad; CPU/, () => 0],
      ["android", /Android ([0-9.]+)/, null],
      ["mac", /Macintosh.+Mac OS X ([0-9_]+)/, parseUnderscoreVersion],
      ["windows", /Windows NT ([0-9.]+)/, null],
    ];

    for (const [os, pattern, transform] of osRules) {
      const match = ua.match(pattern);
      if (!match) continue;

      client.os = os;
      client.osVersion = parseFloat(
        transform ? transform(match[1]) : match[1]
      );
      break;
    }

    // Some iPad models identify themselves as Macs.
    if (
      client.os === "mac" &&
      "ontouchstart" in window &&
      ((screen.width === 1024 && screen.height === 1366) ||
        (screen.width === 834 && screen.height === 1112) ||
        (screen.width === 810 && screen.height === 1080) ||
        (screen.width === 768 && screen.height === 1024))
    ) {
      client.os = "ios";
    }

    client.mobile = client.os === "android" || client.os === "ios";

    // Feature-detect dvh/svh/lvh units.
    const probe = document.createElement("div");
    probe.style.width = "100dvw";
    client.supportsDynamicViewportUnits = probe.style.width !== "";

    return client;
  };

  const client = detectClient();

  /* ========================================================================
     2. Scroll to top
     ======================================================================== */

  /**
   * Scroll back to the top of the page. Smooth scrolling uses the same
   * 750 ms ease-in-out curve as the original site.
   */
  const scrollToTop = (instant = false) => {
    if (instant) {
      window.scrollTo(0, 0);
      return;
    }

    const duration = 750;
    const startTime = Date.now();
    const startY = window.scrollY;

    const ease = (t) =>
      t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1;

    const step = () => {
      const elapsed = Date.now() - startTime;

      if (elapsed >= duration) {
        window.scroll(0, 0);
        return;
      }

      window.scroll(0, startY + -startY * ease(elapsed / duration));
      requestAnimationFrame(step);
    };

    step();
  };

  /* ========================================================================
     3. Loading screen
     ======================================================================== */

  /**
   * The page starts with <body class="is-loading">, which hides the content
   * behind a peach-coloured overlay. The spinner only appears if loading takes
   * longer than 500 ms. Once everything has loaded, the overlay fades away.
   */
  const initLoader = () => {
    const loaderTimeout = setTimeout(() => {
      body.classList.add("with-loader");
    }, 500);

    const loaderElement = document.createElement("div");
    loaderElement.id = "loader";
    body.appendChild(loaderElement);

    const finishLoading = () => {
      // Small pause so the spinner does not flicker on fast connections.
      setTimeout(() => {
        clearTimeout(loaderTimeout);
        body.classList.remove("is-loading");
        body.classList.add("is-playing");

        // Keep the overlay visible for the fade-out, then retire the loader.
        setTimeout(() => {
          body.classList.remove("with-loader");
          body.classList.remove("is-playing");
          body.classList.add("is-ready");

          setTimeout(() => {
            if (loaderElement.parentNode) {
              loaderElement.parentNode.removeChild(loaderElement);
            }
          }, 1000);
        }, 1000);
      }, 100);
    };

    if (document.readyState === "complete") finishLoading();
    else window.addEventListener("load", finishLoading);
  };

  /* ========================================================================
     4. Mobile & browser quirks
     ======================================================================== */

  const initMobileFixes = () => {
    // A dedicated stylesheet for rules that need to be tweaked at runtime.
    const dynamicStyle = document.createElement("style");
    document.head.appendChild(dynamicStyle);
    const dynamicSheet = dynamicStyle.sheet;

    // Mobile browsers: keep full-height sections in sync with the visible
    // viewport (address bar collapsing, rotation, ...).
    if (client.mobile) {
      if (client.supportsDynamicViewportUnits) {
        document.documentElement.style.setProperty(
          "--viewport-height",
          "100svh"
        );
        document.documentElement.style.setProperty(
          "--background-height",
          "100lvh"
        );
      } else {
        const updateViewportHeight = () => {
          document.documentElement.style.setProperty(
            "--viewport-height",
            `${window.innerHeight}px`
          );
          document.documentElement.style.setProperty(
            "--background-height",
            `${window.innerHeight + 250}px`
          );
        };

        window.addEventListener("load", updateViewportHeight);
        window.addEventListener("orientationchange", () => {
          setTimeout(updateViewportHeight, 100);
        });
      }
    }

    if (client.os === "android") {
      // Android: make the loading overlay cover the full screen.
      dynamicSheet.insertRule("body::after { }", 0);
      const overlayRule = dynamicSheet.cssRules[0];

      const updateOverlayHeight = () => {
        overlayRule.style.cssText = `height: ${Math.max(
          screen.width,
          screen.height
        )}px`;
      };

      window.addEventListener("load", updateOverlayHeight);
      window.addEventListener("orientationchange", updateOverlayHeight);
      window.addEventListener("touchmove", updateOverlayHeight);

      body.classList.add("touch");
    } else if (client.os === "ios") {
      body.classList.add("touch");

      if (client.osVersion <= 11) {
        // Old iOS: scale the overlay slightly so it covers the screen, and
        // extend the background pattern while an input is focused.
        dynamicSheet.insertRule("body::after { }", 0);
        dynamicSheet.cssRules[0].style.cssText =
          "-webkit-transform: scale(1.0)";

        dynamicSheet.insertRule("body.ios-focus-fix::before { }", 0);
        dynamicSheet.cssRules[0].style.cssText =
          "height: calc(100% + 60px)";

        window.addEventListener(
          "focus",
          () => body.classList.add("ios-focus-fix"),
          true
        );
        window.addEventListener(
          "blur",
          () => body.classList.remove("ios-focus-fix"),
          true
        );
      }
    }
  };

  /* ========================================================================
     5. Element lifecycle (load / unload)
     ======================================================================== */

  /**
   * Called whenever a section is shown. Components listen for the
   * "startComponents" event on <body>.
   */
  const loadElements = (parent) => {
    body.dispatchEvent(
      new CustomEvent("startComponents", { detail: { parent } })
    );
  };

  /**
   * Called whenever a section is hidden. Components listen for the
   * "stopComponents" event on <body> (videos stop and unload their iframes).
   */
  const unloadElements = (parent) => {
    body.dispatchEvent(
      new CustomEvent("stopComponents", { detail: { parent } })
    );

    $$("video", parent).forEach((video) => {
      if (!video.paused) video.pause();
    });

    const focused = document.activeElement;
    if (focused instanceof HTMLElement && focused !== body) focused.blur();
  };

  /* ========================================================================
     6. Click-to-play videos
     ======================================================================== */

  /**
   * A video starts as a thumbnail with a play overlay. Clicking it fades the
   * frame to black, mounts the embedded player, and removes the overlay and
   * thumbnail. Leaving the section puts the thumbnail back.
   *
   * The embed URL lives on the component in data-video-src.
   */
  class VideoEmbed {
    constructor(element) {
      this.element = element;
      this.frame = $(".frame", element);
      this.thumbnail = $(".player.thumbnail", this.frame);
      this.source = element.dataset.videoSrc;
      this.title = element.dataset.videoTitle || "Video";

      this.video = null;
      this.appendTimer = null;
      this.revealTimer = null;

      this.thumbnail.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        this.play();
      });

      this.thumbnail.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        this.play();
      });

      // Dispatched on the component by unloadElements() when leaving the section.
      this.element.addEventListener("stopComponent", () => this.stop());
    }

    play() {
      if (!this.thumbnail || this.element.classList.contains("is-active")) {
        return;
      }

      const iframe = document.createElement("iframe");
      iframe.className = "player";
      iframe.src = this.source;
      iframe.title = this.title;
      iframe.setAttribute("allowfullscreen", "1");
      iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");

      this.video = iframe;
      this.element.classList.add("is-active");

      // Hold for a beat while the overlay fades, then mount the player.
      this.appendTimer = setTimeout(() => {
        this.appendTimer = null;
        if (
          this.video === iframe &&
          this.element.classList.contains("is-active")
        ) {
          this.frame.appendChild(iframe);
        }
      }, 125);

      this.revealTimer = setTimeout(() => {
        this.revealTimer = null;
        if (
          this.video === iframe &&
          this.element.classList.contains("is-active")
        ) {
          this.frame.classList.remove("with-overlay");
          if (this.thumbnail.parentNode === this.frame) {
            this.frame.removeChild(this.thumbnail);
          }
        }
      }, 250);
    }

    stop() {
      if (!this.element.classList.contains("is-active")) return;

      clearTimeout(this.appendTimer);
      clearTimeout(this.revealTimer);
      this.appendTimer = null;
      this.revealTimer = null;

      this.element.classList.remove("is-active");
      this.frame.classList.add("with-overlay");

      if (this.thumbnail.parentNode !== this.frame) {
        this.frame.appendChild(this.thumbnail);
      }

      if (this.video && this.video.parentNode === this.frame) {
        this.frame.removeChild(this.video);
      }

      this.video = null;
    }
  }

  const initVideos = () => {
    $$(".video-component").forEach((element) => new VideoEmbed(element));

    // When a section is unloaded, tell any playing videos inside it to stop.
    body.addEventListener("stopComponents", (event) => {
      const parent = event.detail && event.detail.parent;
      if (!parent) return;

      $$(".video-component.is-active", parent).forEach((element) => {
        element.dispatchEvent(new CustomEvent("stopComponent"));
      });
    });
  };

  /* ========================================================================
     7. Mobile column reordering
     ======================================================================== */

  /**
   * Project rows are two-column layouts on desktop. On smaller screens the
   * columns stack, and data-reorder on the row controls their order
   * (e.g. "1,0" puts the second column first on mobile).
   */
  const REORDER_BREAKPOINTS = {
    small: "(max-width: 736px)",
    medium: "(max-width: 980px)",
  };

  const initReordering = () => {
    $$("[data-reorder]").forEach((element) => {
      const breakpoint = element.dataset.reorderBreakpoint;
      const query =
        REORDER_BREAKPOINTS[breakpoint] || REORDER_BREAKPOINTS.small;

      const desktopOrder = Array.from(element.children);
      const mobileOrder = element.dataset.reorder
        .split(",")
        .map((index) => desktopOrder[parseInt(index, 10)]);

      let isMobile = false;

      const updateOrder = () => {
        const shouldReorder = window.matchMedia(query).matches;

        if (shouldReorder && !isMobile) {
          isMobile = true;
          mobileOrder.forEach((child) => element.appendChild(child));
        } else if (!shouldReorder && isMobile) {
          isMobile = false;
          desktopOrder.forEach((child) => element.appendChild(child));
        }
      };

      window.addEventListener("resize", updateOrder);
      window.addEventListener("orientationchange", updateOrder);
      window.addEventListener("load", updateOrder);
      window.addEventListener("fullscreenchange", updateOrder);
    });
  };

  /* ========================================================================
     8. Scroll-triggered reveal animations
     ======================================================================== */

  /*
   * Every animated element is rewound (hidden) as soon as the page script
   * runs. A shared scroll listener then watches the element's column wrapper
   * (the nearest ancestor with data-onvisible-trigger) and plays the
   * animation once, when that wrapper sits comfortably inside the viewport.
   *
   * The visible-area check applies a 25% padding to the top and bottom of the
   * viewport. Near the very top or bottom of the page the padding is ignored
   * so full-height sections can still trigger.
   */

  const REVEAL_SPEED = 1000; // milliseconds
  const REVEAL_THRESHOLD = 0.25;
  const FADE_DOWN_OFFSET = -0.375; // rem, matches the original movement

  const scrollItems = [];

  const handleScroll = () => {
    const viewportHeight = document.documentElement.clientHeight;
    const scrollTop =
      client.os === "ios"
        ? document.body.scrollTop + window.scrollY
        : document.documentElement.scrollTop;
    const scrollBottom = scrollTop + viewportHeight;
    const scrollPad = client.os === "ios" ? 125 : 0;

    scrollItems.forEach((item) => {
      if ((!item.enter && !item.leave) || !item.triggerElement) return;

      // Elements inside a hidden section have no layout box; skip them.
      if (item.triggerElement.offsetParent === null) {
        if (item.state === true && item.leave) {
          item.state = false;
          item.leave.call(item.element);
          if (!item.enter) item.leave = null;
        }
        return;
      }

      const rect = item.triggerElement.getBoundingClientRect();
      const elementTop = scrollTop + Math.floor(rect.top);
      const elementBottom = elementTop + rect.height;

      let state;

      if (item.initialState !== null) {
        state = item.initialState;
        item.initialState = null;
      } else {
        const pad = viewportHeight * item.threshold;
        let viewportTop = scrollTop + pad;
        let viewportBottom = scrollBottom - pad;

        if (Math.floor(scrollTop) <= pad) viewportTop = scrollTop;
        if (
          Math.ceil(scrollBottom) >=
          document.body.scrollHeight - pad
        ) {
          viewportBottom = scrollBottom;
        }

        if (viewportBottom - viewportTop >= elementBottom - elementTop) {
          state =
            (elementTop >= viewportTop && elementBottom <= viewportBottom) ||
            (elementTop >= viewportTop && elementTop <= viewportBottom) ||
            (elementBottom >= viewportTop && elementBottom <= viewportBottom);
        } else {
          state =
            (viewportTop >= elementTop && viewportBottom <= elementBottom) ||
            (elementTop >= viewportTop && elementTop <= viewportBottom) ||
            (elementBottom >= viewportTop && elementBottom <= viewportBottom);
        }
      }

      if (state === item.state) return;

      item.state = state;

      if (item.state) {
        if (item.enter) {
          item.enter.call(item.element);
          if (!item.leave) item.enter = null;
        }
      } else if (item.leave) {
        item.leave.call(item.element);
        if (!item.enter) item.leave = null;
      }
    });
  };

  const initScrollEvents = () => {
    window.addEventListener("load", handleScroll);
    window.addEventListener("resize", handleScroll);
    window.addEventListener("scroll", handleScroll);
    handleScroll();
  };

  /* --- Rewind / play helpers for the two effects used on this site ------- */

  const rewindElement = (element, effect) => {
    element.style.opacity = "0";
    if (effect === "fade-down") {
      element.style.transform = `translateY(${FADE_DOWN_OFFSET}rem)`;
    }
  };

  const playElement = (element, effect) => {
    element.style.opacity = "1";
    if (effect === "fade-down") {
      element.style.transform = "none";
    }
  };

  const transitionFor = (effect, delayMs) => {
    const duration = `${REVEAL_SPEED / 1000}s`;
    const delay = delayMs ? ` ${delayMs / 1000}s` : "";

    if (effect === "fade-down") {
      return (
        `opacity ${duration} ease${delay}, ` +
        `transform ${duration} ease${delay}`
      );
    }

    return `opacity ${duration} ease${delay}`;
  };

  const enterElement = (element, effect, delayMs) => {
    const originalTransition = element.style.transition;

    element.style.setProperty("backface-visibility", "hidden");
    element.style.transition = transitionFor(effect, delayMs);
    playElement(element, effect);

    // Remove the temporary inline transition once the animation is over.
    setTimeout(() => {
      element.style.removeProperty("backface-visibility");
      element.style.transition = originalTransition;
    }, (REVEAL_SPEED + delayMs) * 2);
  };

  /*
   * selector     – elements to animate
   * effect       – "fade-in" (opacity only) or "fade-down" (opacity + slide)
   * delay        – milliseconds before the animation starts
   * stagger      – optional delay between children (icons)
   * staggerTarget– child selector to stagger
   */
  const REVEAL_CONFIG = [
    // Homepage
    { selector: ".text-component.style-3", effect: "fade-in", delay: 250 },
    { selector: ".text-component.style-4", effect: "fade-in", delay: 250 },
    {
      selector: ".icons-component.style-2",
      effect: "fade-in",
      delay: 250,
      stagger: 125,
      staggerTarget: ":scope > li",
    },
    { selector: ".image-component.style-1", effect: "fade-in", delay: 500 },

    // Game Design
    { selector: ".text-component.style-1", effect: "fade-down", delay: 250 },
    { selector: ".text-component.style-2", effect: "fade-in", delay: 250 },
    { selector: ".text-component.style-8", effect: "fade-down", delay: 250 },
    { selector: ".text-component.style-9", effect: "fade-in", delay: 250 },
    { selector: ".text-component.style-5", effect: "fade-down", delay: 250 },
    { selector: ".text-component.style-7", effect: "fade-in", delay: 250 },

    // Video Editing
    { selector: ".text-component.style-10", effect: "fade-in", delay: 250 },
    { selector: ".video-component.style-1", effect: "fade-in", delay: 0 },
    { selector: ".text-component.instance-17", effect: "fade-in", delay: 250 },
    { selector: ".text-component.style-11", effect: "fade-down", delay: 250 },
    { selector: ".text-component.instance-19", effect: "fade-in", delay: 250 },
    { selector: ".text-component.instance-8", effect: "fade-down", delay: 250 },
  ];

  const initRevealAnimations = () => {
    REVEAL_CONFIG.forEach(
      ({ selector, effect, delay, stagger = 0, staggerTarget = null }) => {
        $$(selector).forEach((element) => {
          const children =
            stagger && staggerTarget ? $$(staggerTarget, element) : [];

          // Hide the element(s) right away, before the page becomes visible.
          if (children.length) {
            children.forEach((child) => rewindElement(child, effect));
          } else {
            rewindElement(element, effect);
          }

          // Animate when the surrounding column wrapper scrolls into view.
          let triggerElement = element;
          if (
            element.parentNode &&
            element.parentNode.dataset &&
            element.parentNode.dataset.onvisibleTrigger
          ) {
            triggerElement = element.parentNode;
          } else if (
            element.parentNode &&
            element.parentNode.parentNode &&
            element.parentNode.parentNode.dataset &&
            element.parentNode.parentNode.dataset.onvisibleTrigger
          ) {
            triggerElement = element.parentNode.parentNode;
          }

          const enter = children.length
            ? function () {
                let staggerDelay = 0;
                children.forEach((child) => {
                  enterElement(child, effect, delay + staggerDelay);
                  staggerDelay += stagger;
                });
              }
            : function () {
                enterElement(element, effect, delay);
              };

          scrollItems.push({
            element,
            triggerElement,
            enter,
            leave: null,
            threshold: REVEAL_THRESHOLD,
            initialState: null,
            state: false,
          });
        });
      }
    );
  };

  /* ========================================================================
     9. Section routing
     ======================================================================== */

  /*
   * The site is a single page with four <section> elements. Only the active
   * one is displayed; the others are hidden with the "inactive" class and
   * inline display:none. Navigation works through the URL hash (#homepage,
   * #gamedesign, #video, #design), so the back/forward buttons work too.
   */

  let sectionLocked = false;

  /**
   * Returns the current hash in a normalised form (no "#", lower-case), or
   * null when there is none. Mirrors the original behaviour of moving a
   * "?query" embedded in the hash into the real query string.
   */
  const getHash = () => {
    let hash = window.location.hash
      ? window.location.hash.substring(1)
      : null;

    if (!hash) return null;

    if (hash.includes("?")) {
      const parts = hash.split("?");
      hash = parts[0];
      history.replaceState(undefined, undefined, `#${hash}`);
      window.location.search = parts[1];
    }

    if (hash.length > 0 && !/^[a-zA-Z]/.test(hash)) hash = `x${hash}`;

    return hash.toLowerCase();
  };

  const getSection = (hash) => {
    const section = document.getElementById(`${hash || "homepage"}-section`);
    return section && section.tagName === "SECTION" ? section : null;
  };

  /**
   * Show a section. If it is already visible, gently scroll back to the top
   * instead. Returns true when the section was changed.
   */
  const activateSection = (section) => {
    if (!section) return false;

    if (!section.classList.contains("inactive")) {
      scrollToTop();
      return false;
    }

    sectionLocked = true;

    // The homepage lives at "#", not "#homepage".
    if (window.location.hash === "#homepage") {
      history.replaceState(null, null, "#");
    }

    const currentSection = $(".site-main > .inner > section:not(.inactive)");

    if (currentSection) {
      currentSection.classList.add("inactive");
      currentSection.classList.remove("active");
      currentSection.style.display = "none";
      document.title = BASE_TITLE;
      unloadElements(currentSection);
    }

    section.classList.remove("inactive");
    section.classList.add("active");
    section.style.display = "";

    // Let the reorder + reveal listeners evaluate the newly visible section.
    window.dispatchEvent(new Event("resize"));
    loadElements(section);
    scrollToTop(true);

    sectionLocked = false;

    return true;
  };

  // Click targets inside a link that should still count as clicking the link.
  const LINK_CHILD_TAGS = new Set([
    "IMG",
    "SVG",
    "USE",
    "U",
    "STRONG",
    "EM",
    "CODE",
    "S",
    "MARK",
    "SPAN",
  ]);

  /**
   * Clicking the nav button for the section you are already on should scroll
   * smoothly back to the top rather than reload the page or do nothing.
   */
  const handleNavClick = (event) => {
    let target = event.target;
    if (!(target instanceof Element)) return;

    if (LINK_CHILD_TAGS.has(target.tagName.toUpperCase())) {
      target = target.closest("a");
      if (!target) return;
    }

    if (target.tagName !== "A" || target.getAttribute("href") === null) {
      return;
    }

    const href = target.getAttribute("href");
    if (href.charAt(0) !== "#") return;

    if (target.hash === window.location.hash) {
      event.preventDefault();
      history.replaceState(undefined, undefined, "#");
      window.location.replace(target.hash);
    }
  };

  const initSections = () => {
    if ("scrollRestoration" in history) {
      history.scrollRestoration = "manual";
    }

    // Work out which section to open from the URL hash.
    let hash = getHash();
    if (hash && !/^[a-zA-Z0-9-]+$/.test(hash)) hash = null;

    let initialSection = getSection(hash);

    if (!initialSection) {
      // Unknown hash → fall back to the homepage and clean up the URL.
      initialSection = getSection("homepage");
      history.replaceState(undefined, undefined, "#");
    }

    $$(".site-main > .inner > section").forEach((section) => {
      if (section === initialSection) return;
      section.className = "inactive";
      section.style.display = "none";
    });
    initialSection.classList.add("active");

    window.addEventListener("hashchange", () => {
      if (sectionLocked) return;

      const nextHash = getHash();
      if (nextHash && !/^[a-zA-Z0-9-]+$/.test(nextHash)) return;

      let section = getSection(nextHash);

      if (!section) {
        section = getSection("homepage");
        history.replaceState(undefined, undefined, "#");
      }

      activateSection(section);
    });

    document.addEventListener("click", handleNavClick);

    return initialSection;
  };

  /* ========================================================================
     10. Initialization
     ======================================================================== */

  initLoader();
  initMobileFixes();
  initReordering(); // registers its load listener before scroll events
  initScrollEvents();
  initRevealAnimations();
  initVideos();
  const initialSection = initSections();
  loadElements(initialSection);
  scrollToTop(true);
})();
