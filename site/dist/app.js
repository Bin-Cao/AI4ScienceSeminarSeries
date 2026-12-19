(() => {
  "use strict";
  const { t, pageUrl, publicUrl } = window.I18N;
  const content = window.SEMINAR_CONTENT;
  const currentSeminar = content.seminars.find((item) => item.id === document.body.dataset.seminarId);
  const siteBase = new URL(currentSeminar ? "../../" : "./", location.href);
  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const icon = (name, className = "icon") => `<svg class="${className}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const safeLink = (value) => {
    if (!value) return null;
    try { const url = new URL(value, location.href); return /^https?:$/.test(url.protocol) ? url.href : null; } catch { return null; }
  };
  const safeAsset = (value) => {
    if (!value) return null;
    try {
      const url = new URL(value, siteBase);
      const localAsset = siteBase.protocol === "file:" && url.protocol === "file:" && url.host === siteBase.host && url.pathname.startsWith(siteBase.pathname);
      return /^https?:$/.test(url.protocol) || localAsset ? url.href : null;
    } catch { return null; }
  };
  const person = (avatar, name) => {
    const source = safeAsset(avatar);
    return source ? `<img src="${escapeHTML(source)}" alt="${escapeHTML(name)}" loading="lazy" decoding="async" />` : icon("person", "person-icon");
  };
  const card = (seminar) => {
    const href = escapeHTML(pageUrl(`./seminars/${encodeURIComponent(seminar.id)}/index.html`));
    return `<article class="seminar-card${seminar.featured ? " featured" : ""}">
      <div class="seminar-number"><small>Vol.</small><strong>${escapeHTML(seminar.id)}</strong></div>
      <div class="seminar-main"><div class="seminar-category">${escapeHTML(seminar.category)}</div><h3><a href="${href}">${escapeHTML(seminar.title)}</a></h3><p>${escapeHTML(seminar.description)}</p><span class="seminar-chip">${escapeHTML(seminar.topicNote)} · ${escapeHTML(seminar.status)}</span></div>
      <div class="seminar-speaker"><div class="speaker-avatar">${person(seminar.avatar, seminar.speaker)}</div><div><strong>${escapeHTML(seminar.speaker || t("speaker.soon"))}</strong><small>${escapeHTML(seminar.shortAffiliation || seminar.affiliation || t("speaker.inviting"))}</small></div></div>
      <div class="seminar-meta"><span>${icon("calendar")}${escapeHTML(seminar.date || t("date.short"))}</span><span>${icon("screen")}${escapeHTML(seminar.format || t("format.pending"))}</span></div>
      <a class="seminar-detail-link" href="${href}" aria-label="${escapeHTML(t("card.aria", { id: seminar.id, title: seminar.title }))}">${t(seminar.recapTitle ? "recap.read" : "card.open")}</a>
    </article>`;
  };
  const upcoming = content.seminars.filter((seminar) => !seminar.completed)
    .sort((a, b) => (a.dateTime || "9999").localeCompare(b.dateTime || "9999") || a.id.localeCompare(b.id));
  const past = content.seminars.filter((seminar) => seminar.completed).sort((a, b) => (b.dateTime || b.id).localeCompare(a.dateTime || a.id));
  const feature = document.querySelector(".next-session");
  const featuredTalk = currentSeminar || upcoming[0];
  const heading = document.querySelector("#next-heading, [data-episode-title]");
  if (featuredTalk && heading) {
    const { title, titlePhrases } = featuredTalk;
    heading.textContent = title;
    // Wrap the bilingual title at editorial break points when available.
    if (titlePhrases?.join("") === title) {
      heading.replaceChildren(...titlePhrases.map((phrase) => {
        const span = document.createElement("span");
        span.textContent = phrase;
        return span;
      }));
    }
  }
  if (feature) {
    const [next, ...later] = upcoming;
    if (next) {
      const fill = (field, value) => { feature.querySelector(`[data-next-${field}]`).textContent = value; };
      const setDate = (date) => {
        date.textContent = next.date || t("date.pending");
        if (next.dateTime) date.dateTime = next.dateTime;
        else date.removeAttribute("datetime");
      };
      const sessionUrl = pageUrl(`./seminars/${encodeURIComponent(next.id)}/index.html`);
      fill("volume", t("seminar.number", { id: next.id }));
      fill("speaker", next.speaker || t("speaker.soon"));
      const avatar = feature.querySelector("[data-next-avatar]");
      avatar.hidden = !next.avatar;
      if (next.avatar) avatar.firstElementChild.src = safeAsset(next.avatar);
      fill("affiliation", next.shortAffiliation || next.affiliation || "");
      fill("description", next.description);
      setDate(feature.querySelector("[data-next-date]"));
      fill("language", next.language);
      fill("platform", next.format || t("format.pending"));
      feature.querySelector("[data-meeting-number]").textContent = next.meetingNumber || "";
      feature.querySelectorAll("[data-next-detail]").forEach((link) => { link.href = sessionUrl; });
      const poster = feature.querySelector(".next-poster");
      poster.hidden = !next.poster;
      if (next.poster) {
        const image = poster.querySelector("img");
        // Keep the parser's in-flight image when the static feature is current.
        if (image.src !== safeAsset(next.poster)) {
          const candidates = (large, small) => {
            const main = safeAsset(large), thumb = safeAsset(small);
            return main && thumb ? `${thumb}, ${main} 2x` : main || "";
          };
          poster.querySelector("source").srcset = candidates(next.posterAvif, next.posterThumbnailAvif);
          image.srcset = candidates(next.poster, next.posterThumbnail);
          image.src = safeAsset(next.poster);
        }
        image.alt = t("archive.poster", { id: next.id });
      }
      const join = feature.querySelector("[data-next-join]");
      const meeting = safeLink(next.meetingUrl);
      join.hidden = !meeting;
      if (meeting) join.href = meeting;
      else join.removeAttribute("href");
      const list = feature.querySelector("#seminar-list");
      list.hidden = !later.length;
      list.innerHTML = later.map(card).join("");
    } else {
      feature.querySelector(".next-feature").hidden = true;
      const list = feature.querySelector("#seminar-list");
      list.hidden = false;
      list.innerHTML = `<div class="empty-state"><h2 id="next-empty-title">${t("sessions.none.title")}</h2><p>${t("sessions.none.text")}</p></div>`;
      feature.setAttribute("aria-labelledby", "next-empty-title");
    }
  }
  const film = document.querySelector("#forum-film");
  if (film) {
    const stage = document.querySelector(".film-stage");
    const trigger = stage.querySelector(".film-link");
    const progress = stage.querySelector(".film-progress");
    const toggle = document.querySelector(".film-toggle");
    const sound = document.querySelector(".film-sound");
    const panel = document.querySelector("#film-dialog");
    const error = panel.querySelector(".film-error");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const connection = navigator.connection;
    let requested = !motion.matches && !connection?.saveData;
    let visible = false;
    film.muted = true;
    toggle.hidden = sound.hidden = false;
    error.querySelector("a").href = trigger.href;

    const controls = () => {
      const active = !film.paused;
      const label = t(active ? "film.pause" : "film.play");
      toggle.setAttribute("aria-label", label);
      toggle.title = label;
      toggle.querySelector("use").setAttribute("href", active ? "#i-pause" : "#i-play");
      sound.querySelector("use").setAttribute("href", film.muted ? "#i-muted" : "#i-volume");
      sound.querySelector("span").textContent = t(film.muted ? "film.listen" : "film.mute");
    };
    function play() {
      if (!film.src || film.error) {
        const small = matchMedia("(max-width: 760px)").matches || connection?.saveData || /2g|3g/.test(connection?.effectiveType);
        film.src = small ? film.dataset.mobile : trigger.href;
      }
      film.play().catch((reason) => {
        // In low-power mode a browser may require an explicit tap.
        if (reason.name === "NotAllowedError" && !panel.open) requested = false;
        controls();
      });
    }
    function sync() {
      if (panel.open) {
        if (document.hidden) film.pause();
        return;
      }
      const active = requested && visible && !document.hidden && !document.querySelector("dialog[open]");
      film.autoplay = active;
      if (active && film.paused) play();
      if (!active) film.pause();
    }
    film.addEventListener("play", controls);
    film.addEventListener("pause", controls);
    film.addEventListener("volumechange", controls);
    film.addEventListener("timeupdate", () => {
      if (film.duration) progress.style.transform = "scaleX(" + film.currentTime / film.duration + ")";
    });
    film.addEventListener("error", () => {
      requested = false;
      error.hidden = false;
      controls();
    });
    toggle.addEventListener("click", () => {
      requested = film.paused;
      sync();
    });
    sound.addEventListener("click", () => {
      film.muted = !film.muted;
      if (!film.muted) {
        film.currentTime = 0;
        requested = true;
        play();
      }
    });

    // Keep the same decoder and buffered data when expanding the film.
    trigger.addEventListener("click", (event) => {
      if (!panel.showModal || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      error.hidden = true;
      panel.showModal();
      panel.scrollTop = 0;
      panel.querySelector(".film-screen").append(film);
      film.autoplay = film.loop = false;
      film.controls = true;
      if (film.muted || film.ended) film.currentTime = 0;
      film.muted = false;
      play();
    });
    panel.querySelector(".film-close").addEventListener("click", () => panel.close());
    panel.addEventListener("click", (event) => {
      if (event.target !== panel) return;
      const rect = panel.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) panel.close();
    });
    panel.addEventListener("close", () => {
      film.pause();
      film.muted = film.loop = true;
      film.controls = false;
      stage.prepend(film);
      panel.querySelector("details").open = false;
      trigger.focus({ preventScroll: true });
      sync();
    });
    motion.addEventListener("change", () => { if (motion.matches) { requested = false; sync(); } });
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pagehide", () => film.pause());
    window.addEventListener("pageshow", sync);
    new MutationObserver(sync).observe(document.querySelector("#info-dialog"), { attributeFilter: ["open"] });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting && entry.intersectionRatio >= .2;
        sync();
      }, { threshold: .2 }).observe(stage);
    } else visible = true;
    controls();
    sync();
  }

  const archive = document.querySelector("#past-sessions");
  if (archive) {
    document.querySelector("#past-count").textContent = past.length;
    archive.innerHTML = past.map((seminar) => {
      const href = escapeHTML(pageUrl(`./seminars/${encodeURIComponent(seminar.id)}/index.html`));
      const recapHref = seminar.recapTitle ? `${href}#recap` : href;
      const poster = safeAsset(seminar.posterThumbnail) || safeAsset(seminar.poster);
      const avif = safeAsset(seminar.posterThumbnailAvif) || safeAsset(seminar.posterAvif);
      return `<article class="archive-card" data-archive-id="${escapeHTML(seminar.id)}" aria-labelledby="archive-title-${escapeHTML(seminar.id)}">
        <div class="archive-card-body${poster ? "" : " without-poster"}">
          ${poster ? `<a class="archive-poster" href="${href}" aria-label="${escapeHTML(t("archive.poster", { id: seminar.id }))}">
            <template><picture>
              ${avif ? `<source type="image/avif" srcset="${escapeHTML(avif)}" />` : ""}
              <img src="${escapeHTML(poster)}" alt="" width="1060" height="1484" loading="lazy" decoding="async" />
            </picture></template>
          </a>` : ""}
          <div class="archive-card-copy">
            <header class="archive-card-header"><span class="archive-volume mono">${escapeHTML(t("seminar.number", { id: seminar.id }))}</span><span class="archive-status">${escapeHTML(seminar.status)}</span></header>
            <p class="seminar-category">${escapeHTML(seminar.category)}</p>
            <h3 id="archive-title-${escapeHTML(seminar.id)}"><a href="${href}">${escapeHTML(seminar.title)}</a></h3>
            <p class="archive-summary">${escapeHTML(seminar.description)}</p>
            <div class="archive-speaker"><div class="speaker-avatar"><template>${person(seminar.avatar, seminar.speaker)}</template></div><div><strong>${escapeHTML(seminar.speaker)}</strong><span>${escapeHTML(seminar.shortAffiliation || seminar.affiliation)}</span></div></div>
            <p class="archive-language">${escapeHTML(seminar.language)}</p>
            ${seminar.speakerBio ? `<p class="archive-speaker-bio"><strong>${t("archive.bio")}</strong>${escapeHTML(seminar.speakerBio)}</p>` : ""}
            <footer class="archive-card-footer"><time datetime="${escapeHTML(seminar.dateTime)}">${escapeHTML(seminar.dateTime?.replaceAll("-", "."))}</time><a class="text-link arrow-right" href="${recapHref}">${t(seminar.recapTitle ? "recap.read" : "episode.ended.action")}</a></footer>
          </div>
        </div>
      </article>`;
    }).join("");
    if (!past.length) archive.textContent = t("archive.empty");
    // Native lazy loading can fetch the entire carousel several screens early.
    // Keep its links and layout available while the hero is loading.
    const showImages = () => {
      archive.querySelectorAll("template").forEach((slot) => slot.replaceWith(slot.content));
    };
    if (past.length && "IntersectionObserver" in window) {
      const nearArchive = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        nearArchive.disconnect();
        showImages();
      }, { rootMargin: "480px 0px" });
      nearArchive.observe(archive);
      window.addEventListener("beforeprint", showImages, { once: true });
    } else showImages();
    const navigation = document.querySelector(".archive-navigation");
    const position = document.createElement("span");
    position.className = "archive-position";
    position.setAttribute("aria-hidden", "true");
    navigation.prepend(position);
    const arrows = [...navigation.querySelectorAll("[data-archive-direction]")];
    const updateArrows = () => {
      const max = archive.scrollWidth - archive.clientWidth;
      navigation.hidden = max <= 2;
      const active = Math.round(archive.scrollLeft / (archive.children[1]?.offsetLeft - archive.children[0]?.offsetLeft || 1));
      position.textContent = [active + 1, past.length].map((n) => String(n).padStart(2, "0")).join(" / ");
      arrows.forEach((arrow) => { arrow.disabled = Number(arrow.dataset.archiveDirection) < 0 ? archive.scrollLeft <= 2 : archive.scrollLeft >= max - 2; });
    };
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const scrollArchive = (direction) => {
      const cards = [...archive.children];
      if (!cards.length) return;
      const max = archive.scrollWidth - archive.clientWidth;
      const positions = [...new Set(cards.map((item) => Math.min(max, item.offsetLeft - cards[0].offsetLeft)))];
      const current = positions.reduce((best, position, index) => Math.abs(position - archive.scrollLeft) < Math.abs(positions[best] - archive.scrollLeft) ? index : best, 0);
      const last = positions.length - 1;
      const target = direction === "start" ? 0 : direction === "end" ? last : Math.max(0, Math.min(last, current + direction));
      archive.scrollTo({ left: positions[target], behavior: motion.matches ? "instant" : "smooth" });
    };
    const browse = (direction) => {
      pauseRotation();
      scrollArchive(direction);
    };
    let pauseRotation = () => {};
    arrows.forEach((arrow) => arrow.addEventListener("click", () => browse(Number(arrow.dataset.archiveDirection))));
    archive.addEventListener("scroll", updateArrows, { passive: true });
    archive.addEventListener("keydown", (event) => {
      if (event.target !== archive || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      browse(event.key === "Home" ? "start" : event.key === "End" ? "end" : event.key === "ArrowLeft" ? -1 : 1);
    });
    const play = document.querySelector("[data-archive-play]");
    if (past.length > 1) {
      let playing = !motion.matches;
      let onScreen = false;
      let hovering = false;
      let timer;
      const schedule = () => {
        clearTimeout(timer);
        const label = t(playing ? "archive.pause" : "archive.play");
        play.setAttribute("aria-label", label);
        play.title = label;
        if (play.dataset.icon !== String(playing)) {
          play.dataset.icon = String(playing);
          play.innerHTML = icon(playing ? "pause" : "play");
        }
        if (!playing || !onScreen || navigation.hidden || document.hidden || hovering ||
            document.querySelector("dialog[open]") || archive.contains(document.activeElement)) return;
        timer = setTimeout(() => {
          scrollArchive(archive.scrollLeft >= archive.scrollWidth - archive.clientWidth - 2 ? "start" : 1);
          schedule();
        }, 12500);
      };
      pauseRotation = () => { playing = false; schedule(); };
      archive.addEventListener("pointerdown", pauseRotation, { passive: true });
      archive.addEventListener("wheel", (event) => {
        if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) pauseRotation();
      }, { passive: true });
      play.hidden = false;
      play.addEventListener("click", () => { playing = !playing; schedule(); });
      archive.addEventListener("pointerenter", (event) => { hovering = event.pointerType === "mouse"; schedule(); });
      archive.addEventListener("pointerleave", () => { hovering = false; schedule(); });
      archive.parentElement.addEventListener("focusin", schedule);
      archive.parentElement.addEventListener("focusout", () => setTimeout(schedule, 0));
      archive.addEventListener("scroll", schedule, { passive: true });
      document.addEventListener("visibilitychange", schedule);
      const dialogObserver = new MutationObserver(schedule);
      document.querySelectorAll("dialog").forEach((panel) => dialogObserver.observe(panel, { attributeFilter: ["open"] }));
      motion.addEventListener("change", () => { playing = !motion.matches; schedule(); });
      new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; schedule(); }).observe(archive);
      new ResizeObserver(() => { updateArrows(); schedule(); }).observe(archive);
      schedule();
    }
    updateArrows();
  }
  const committee = document.querySelector("#committee-grid");
  if (committee) {
    const members = content.committee.filter(Boolean);
    const profileControl = (member) => `type="button" data-member="${escapeHTML(member.id)}" aria-haspopup="dialog" aria-controls="info-dialog"`;
    document.querySelector("#committee-roster").innerHTML = members.map((member) =>
      `<li><button ${profileControl(member)}>${escapeHTML(member.name)}</button></li>`
    ).join("");
    committee.innerHTML = members.map((member) => `<article class="committee-member" data-member-id="${escapeHTML(member.id)}">
      <div class="committee-avatar">${person(member.avatar, member.name)}</div>
      <div class="member-details">
        <h3>${escapeHTML(member.name)}${member.name !== member.englishName ? `<span class="member-english" lang="en">${escapeHTML(member.englishName)}</span>` : ""}</h3>
        <p class="member-affiliation">${escapeHTML(member.shortAffiliation || member.affiliation)}</p>
      </div>
      <p class="member-summary">${escapeHTML(member.summary || member.shortBio || member.research.join(" · "))}</p>
      <button ${profileControl(member)} class="profile-button" aria-label="${escapeHTML(t("profile.aria", { name: member.name }))}"><span>${t("profile.view")}</span></button>
    </article>`).join("");
  }
  if (document.querySelector(".founder-section")) {
    const { name, avatar, homepage } = content.founder;
    const profile = content.committee.find((member) => member?.id === "bin-cao");
    document.querySelector("#founder-name").textContent = name;
    const portrait = document.querySelector("#founder-avatar img");
    const portraitSource = safeAsset(avatar);
    if (portraitSource) portrait.src = portraitSource;
    const website = document.querySelector("#founder-homepage");
    const href = safeLink(homepage);
    website.hidden = !href;
    if (href) website.href = href;
    if (profile) {
      const english = document.querySelector("#founder-english");
      english.textContent = profile.englishName;
      english.hidden = profile.englishName === name;
      document.querySelector("#founder-title").textContent = profile.title;
      document.querySelector("#founder-affiliation").textContent = profile.affiliation;
    }
  }
  document.querySelector("#year").textContent = new Date().getFullYear();
  const acknowledgementStrip = document.querySelector("#acknowledgements");
  if (acknowledgementStrip && content.acknowledgements?.length) {
    const group = document.createElement("ul");
    group.className = "institution-group";
    group.innerHTML = content.acknowledgements.map((institution) => `<li class="institution" data-institution="${escapeHTML(institution.id)}"><div class="institution-logo"><img src="${escapeHTML(safeAsset(institution.logo))}" alt="${escapeHTML(institution.englishName)}" loading="lazy" decoding="async" /></div><span>${escapeHTML(institution.name)}</span></li>`).join("");
    const duplicate = group.cloneNode(true);
    duplicate.setAttribute("aria-hidden", "true");
    duplicate.setAttribute("inert", "");
    acknowledgementStrip.querySelector(".institution-track").append(group, duplicate);
    const pauseButton = acknowledgementStrip.querySelector(".institution-pause");
    pauseButton.hidden = false;
    pauseButton.addEventListener("click", () => {
      const paused = acknowledgementStrip.classList.toggle("is-paused");
      pauseButton.setAttribute("aria-pressed", String(paused));
      pauseButton.querySelector("span").textContent = t(paused ? "ack.resume" : "ack.pause");
    });
  }
  const menuToggle = document.querySelector(".menu-toggle");
  const mobileNav = document.querySelector("#mobile-nav");
  function closeMenu() { mobileNav.hidden = true; menuToggle.setAttribute("aria-expanded", "false"); menuToggle.setAttribute("aria-label", t("nav.open")); }
  menuToggle.addEventListener("click", () => {
    const open = menuToggle.getAttribute("aria-expanded") !== "true";
    mobileNav.hidden = !open;
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", t(open ? "nav.close" : "nav.open"));
  });
  mobileNav.addEventListener("click", (event) => { if (event.target.closest("a,button")) closeMenu(); });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !mobileNav.hidden) { closeMenu(); menuToggle.focus(); } });
  window.matchMedia("(min-width: 961px)").addEventListener("change", (event) => { if (event.matches) closeMenu(); });
  document.addEventListener("pointerdown", (event) => {
    if (!mobileNav.hidden && !event.target.closest(".site-header")) closeMenu();
  });
  const dialog = document.querySelector("#info-dialog");
  const dialogBody = document.querySelector("#dialog-body");
  const dialogActions = document.querySelector("#dialog-actions");
  let lastFocus = null;
  let invitation = "";
  const inviteText = t("invite.text", {
    founder: content.founder.name,
    format: t("invite.format"),
    wechat: content.wechat.name, url: publicUrl()
  });
  // Browsers only balance short paragraphs. Keep the last few Chinese
  // characters together in longer bios and in each paragraph of a talk.
  function keepLineEnds(element) {
    if (!element || window.I18N.language !== "zh") return;
    for (const node of [...element.childNodes]) {
      if (node.nodeType !== Node.TEXT_NODE) continue;
      const parts = node.data.split(/([\u4e00-\u9fff]{4,6}[。！？]?[”」]?)(?=\n|$)/u);
      if (parts.length === 1) continue;
      node.replaceWith(...parts.map((part, index) => {
        if (index % 2 === 0) return part;
        const phrase = document.createElement("span");
        phrase.className = "phrase-end";
        phrase.textContent = part;
        return phrase;
      }));
    }
  }
  document.querySelectorAll(".episode-detail, .episode-person-bio, .archive-speaker-bio, .member-summary").forEach(keepLineEnds);

  function showDialog(eyebrow, title, body, actions) {
    document.querySelector("#dialog-eyebrow").textContent = eyebrow;
    document.querySelector("#dialog-title").textContent = title;
    dialogBody.innerHTML = body;
    keepLineEnds(dialogBody.querySelector(".member-dialog-bio"));
    dialogActions.innerHTML = actions;
    if (!dialog.open) {
      lastFocus = mobileNav.contains(document.activeElement) ? menuToggle : document.activeElement;
      dialog.showModal();
      document.body.style.overflow = "hidden";
    }
    dialog.scrollTop = dialogBody.scrollTop = 0;
    const active = dialog.querySelector('[aria-pressed="true"]') || dialog.querySelector(".dialog-close");
    active.focus({ preventScroll: true });
  }
  function showJoin(mode = "attend") {
    if (!["attend", "speaker", "build"].includes(mode)) mode = "attend";
    invitation = mode === "attend" ? inviteText : t(`template.${mode}`);
    const email = mode === "build" ? content.collaborationEmail : content.speakerEmail;
    const subject = t(mode === "build" ? "email.subject.build" : "email.subject.speaker");
    const link = mode === "attend"
      ? safeLink(currentSeminar?.completed ? null : currentSeminar?.registrationUrl || content.registrationUrl)
      : `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(invitation)}`;
    const modeButtons = ["attend", "speaker", "build"].map((key) => `<button data-join="${key}" aria-pressed="${mode === key}">${t(`modal.tab.${key}`)}</button>`).join("");
    const notice = mode === "attend"
      ? `<div class="follow-channel"><button class="wechat-button" data-wechat aria-label="${escapeHTML(t("wechat.dynamic.aria", { name: content.wechat.name }))}">${icon("wechat")}<span><strong>${escapeHTML(content.wechat.name)}</strong><small>${t("wechat.button")}</small></span></button><p>${t("wechat.follow.note")}</p></div>`
      : `<p class="dialog-notice">${t(`email.notice.${mode}`)} <a class="email-link" href="mailto:${escapeHTML(email)}">${escapeHTML(email)}</a>.</p>`;
    const next = mode === "attend" && !currentSeminar && upcoming[0];
    const nextLink = next ? `<a class="dialog-next" href="${escapeHTML(pageUrl(`./seminars/${encodeURIComponent(next.id)}/index.html`))}">
      <span>${escapeHTML(next.date || t("date.pending"))}</span>
      <strong>${escapeHTML(next.title)}</strong>
      <span class="text-link arrow-right">${t("card.open")}</span>
    </a>` : "";
    const action = mode === "attend" ? t("action.register") : t(`action.email.${mode}`);
    showDialog(t("brand.name"), t(`modal.${mode}.title`),
      `<div class="join-modal-tabs" role="group" aria-label="${t("modal.tabs")}">${modeButtons}</div>${nextLink}<p>${escapeHTML(t(`modal.${mode}.description`, { wechat: content.wechat.name }))}</p>${notice}
       <details class="share-template"><summary>${t(mode === "attend" ? "template.invite.label" : "template.label")}${icon("plus")}</summary>
       <div class="invitation-preview">${escapeHTML(invitation)}</div></details>`,
      `${link ? `<a class="button button-dark" href="${escapeHTML(link)}" ${mode === "attend" ? 'target="_blank" rel="noopener noreferrer"' : ""}>${action}</a>` : ""}<button class="button ${link ? "button-light" : "button-dark"}" data-copy>${icon("copy")}${t(mode === "attend" ? "action.copy.invite" : "action.copy.template")}</button><button class="button button-light" data-close>${t("action.close")}</button>`);
  }
  function showWechat() {
    const qrCode = safeAsset(content.wechat.qrCode);
    showDialog(t("wechat.eyebrow"), content.wechat.name,
      `<div class="wechat-qr"><img src="${escapeHTML(qrCode)}" alt="${escapeHTML(t("wechat.qr.alt", { name: content.wechat.name }))}" width="430" height="430"/><p>${t("wechat.scan")} <strong>${escapeHTML(content.wechat.name)}</strong><br/>${t("wechat.mobile")}</p></div><p class="dialog-notice">${t("wechat.notice")}</p>`,
      `<button class="button button-dark" data-close>${t("action.done")}</button>`);
  }
  function showMember(id) {
    const member = content.committee.find((item) => item?.id === id);
    if (!member) return;
    const homepage = safeLink(member.homepage);
    const name = member.name === member.englishName ? member.name : `${member.name} · ${member.englishName}`;
    showDialog(t("profile.eyebrow"), name,
      `<div class="member-dialog-identity" data-member-id="${escapeHTML(member.id)}"><div class="member-dialog-avatar">${person(member.avatar, member.name)}</div><div><span class="member-dialog-role">${escapeHTML(member.role)}</span><p>${escapeHTML(member.affiliation)}</p><p>${escapeHTML(member.title)}</p></div></div><div class="member-research-tags">${member.research.map((tag) => `<span>${escapeHTML(tag)}</span>`).join("")}</div><p class="member-dialog-bio">${escapeHTML(member.bio)}</p>`,
      `${homepage ? `<a class="button button-dark" href="${escapeHTML(homepage)}" target="_blank" rel="noopener noreferrer">${t("profile.website")}</a>` : ""}<button class="button button-light" data-close>${t("action.close")}</button>`);
  }
  function closeDialog() { if (dialog.open) dialog.close(); }
  document.querySelector(".dialog-close").addEventListener("click", closeDialog);
  dialog.addEventListener("close", () => { document.body.style.overflow = ""; if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true }); });
  dialog.addEventListener("click", (event) => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeDialog(); } });
  let toastTimeout;
  function toast(message) {
    const element = document.querySelector("#toast");
    (dialog.open ? dialog : document.body).append(element);
    element.textContent = message;
    element.classList.add("visible");
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => element.classList.remove("visible"), 3500);
  }
  const meetingNumber = featuredTalk?.meetingNumber;
  const copyNumber = document.querySelector("[data-copy-meeting]");
  if (copyNumber && meetingNumber && !currentSeminar?.completed) {
    copyNumber.hidden = false;
    copyNumber.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(meetingNumber);
        toast(t("meeting.copied"));
      } catch {
        const source = document.querySelector("[data-meeting-number]");
        const range = document.createRange();
        const start = source.textContent.indexOf(meetingNumber);
        if (start >= 0) {
          range.setStart(source.firstChild, start);
          range.setEnd(source.firstChild, start + meetingNumber.length);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
        }
        toast(t("meeting.copy.fallback"));
      }
    });
  }
  document.addEventListener("click", async (event) => {
    const target = event.target.closest("button");
    if (!target) return;
    if (target.dataset.join) showJoin(target.dataset.join);
    if (target.hasAttribute("data-wechat")) showWechat();
    if (target.dataset.member) showMember(target.dataset.member);
    if (target.hasAttribute("data-close")) closeDialog();
    if (target.hasAttribute("data-copy")) {
      try { await navigator.clipboard.writeText(invitation); toast(t("copy.success")); }
      catch {
        const preview = dialog.querySelector(".invitation-preview");
        preview.closest("details").open = true;
        preview.scrollIntoView({block:"nearest"});
        const range = document.createRange(); range.selectNodeContents(preview);
        const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
        toast(t("copy.fallback"));
      }
    }
  });

  // Navigation and section reveals track reading position without hijacking scroll.
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  if ("IntersectionObserver" in window) {
    const jumpLinks = [...document.querySelectorAll('.desktop-nav a[href^="#"]')];
    const activeSections = new Set();
    const inView = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) activeSections.add(entry.target.id);
        else activeSections.delete(entry.target.id);
      }
      const active = jumpLinks.find((link) => activeSections.has(link.hash.slice(1)));
      jumpLinks.forEach((link) => {
        if (link === active) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    }, { rootMargin: "-15% 0px -42%" });
    jumpLinks.forEach((link) => {
      const section = document.getElementById(link.hash.slice(1));
      if (section) inView.observe(section);
    });
    // Visible by default, including printing, deep links and slow script loads.
    if (Element.prototype.animate) {
      const reveal = new IntersectionObserver((entries) => {
        entries.forEach(({ target, isIntersecting }) => {
          if (!isIntersecting) return;
          reveal.unobserve(target);
          if (reduced.matches || target.getBoundingClientRect().top < window.innerHeight * .5) return;
          target.animate([
            { transform: "translateY(16px)", opacity: .32 },
            { transform: "translateY(0)", opacity: 1 }
          ], { duration: 650, easing: "cubic-bezier(.21,.62,.28,1)" });
        });
      }, { rootMargin: "0px 0px -3% 0px" });
      document.querySelectorAll(".next-copy,.next-poster,.section-heading,.archive-track,.about-intro,.principle,.founder-feature,.committee-member,.join-layout,.faq-section,.episode-section-label,.episode-topic,.session-person-profile,.episode-participate,.session-recap").forEach((el) => reveal.observe(el));
    }
  }
})();
