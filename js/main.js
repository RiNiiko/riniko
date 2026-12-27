(() => {
  "use strict";

  const body = document.body;
  const nav = document.querySelector(".nav");
  const pages = [...document.querySelectorAll(".page")];
  let current = null;

  // Fade out the loading screen once the page has fully loaded.
  const ready = () => body.classList.remove("is-loading");
  if (document.readyState === "complete") ready();
  else window.addEventListener("load", ready);

  // Click-to-play video embeds.
  const stopVideos = (page) => {
    page.querySelectorAll(".video.playing").forEach((box) => {
      box.classList.remove("playing");
      box.querySelector("iframe")?.remove();
    });
  };

  document.querySelectorAll(".video").forEach((box) => {
    const thumb = box.querySelector(".thumb");
    const play = () => {
      if (box.classList.contains("playing")) return;
      const frame = document.createElement("iframe");
      frame.src = box.dataset.src;
      frame.title = box.dataset.title || "Video";
      frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      frame.allowFullscreen = true;
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      box.append(frame);
      box.classList.add("playing");
    };
    thumb.addEventListener("click", play);
    thumb.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      play();
    });
  });

  // Hash-based section routing (#homepage, #gamedesign, #video, #design).
  const pageName = (page) => page.id.replace(/-section$/, "");
  const findPage = (name) => pages.find((page) => page.id === `${name || "homepage"}-section`);

  const show = (page) => {
    if (page === current) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (current) stopVideos(current);

    pages.forEach((item) => (item.hidden = item !== page));
    current = page;
    const isHome = page === pages[0];
    body.classList.toggle("home", isHome);
    document.documentElement.classList.toggle("home", isHome);

    const name = pageName(page);
    nav.querySelectorAll("a").forEach((link) => {
      if (link.hash === `#${name}`) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });

    const hash = name === "homepage" ? "#" : `#${name}`;
    if (location.hash !== hash && !(name === "homepage" && !location.hash)) {
      history.replaceState(null, "", hash);
    }
    window.scrollTo(0, 0);
  };

  const showFromHash = () => {
    const name = location.hash.slice(1).toLowerCase();
    const page = findPage(name);
    if (name && !page) history.replaceState(null, "", "#");
    show(page || pages[0]);
  };

  if ("scrollRestoration" in history) history.scrollRestoration = "manual";

  showFromHash();
  window.addEventListener("hashchange", showFromHash);

  // Clicking the current section's nav button scrolls back to the top.
  nav.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (link && findPage(link.hash.slice(1)) === current) {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });
})();
