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
      <div class="seminar-number"><small>VOL.</small><strong>${escapeHTML(seminar.id)}</strong></div>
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
  if (feature) {
    const [next, ...later] = upcoming;
    const preview = document.querySelector("[data-next-preview]");
    preview.hidden = !next;
    if (next) {
      const fill = (field, value) => { feature.querySelector(`[data-next-${field}]`).textContent = value; };
      const setDate = (date) => {
        date.textContent = next.date || t("date.pending");
        if (next.dateTime) date.dateTime = next.dateTime;
        else date.removeAttribute("datetime");
      };
      const sessionUrl = pageUrl(`./seminars/${encodeURIComponent(next.id)}/index.html`);
      preview.querySelector("[data-next-preview-link]").href = sessionUrl;
      preview.querySelector("[data-next-preview-title]").textContent = next.title;
      preview.querySelector("[data-next-preview-volume]").textContent = `VOL. ${next.id}`;
      setDate(preview.querySelector("[data-next-preview-date]"));
      const heading = feature.querySelector("#next-heading");
      heading.textContent = next.title;
      if (next.titlePhrases?.join("") === next.title) {
        heading.replaceChildren(...next.titlePhrases.map((phrase) => {
          const span = document.createElement("span");
          span.textContent = phrase;
          return span;
        }));
      }
      fill("volume", `VOL. ${next.id}`);
      fill("speaker", next.speaker || t("speaker.soon"));
      const avatar = feature.querySelector("[data-next-avatar]");
      avatar.hidden = !next.avatar;
      if (next.avatar) avatar.firstElementChild.src = safeAsset(next.avatar);
      fill("affiliation", next.shortAffiliation || next.affiliation || "");
      fill("description", next.description);
      setDate(feature.querySelector("[data-next-date]"));
      fill("language", next.topicNote);
      fill("platform", [next.format, next.meetingNumber].filter(Boolean).map((part) => ` · ${part}`).join(""));
      feature.querySelectorAll("[data-next-detail]").forEach((link) => { link.href = sessionUrl; });
      const poster = feature.querySelector(".next-poster");
      poster.hidden = !next.poster;
      if (next.poster) {
        poster.firstElementChild.src = safeAsset(next.poster);
        poster.firstElementChild.alt = t("archive.poster", { id: next.id });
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
  const archive = document.querySelector("#past-sessions");
  if (archive) {
    document.querySelector("#past-count").textContent = past.length;
    archive.innerHTML = past.map((seminar) => {
      const href = escapeHTML(pageUrl(`./seminars/${encodeURIComponent(seminar.id)}/index.html`));
      const recapHref = seminar.recapTitle ? `${href}#recap` : href;
      const poster = safeAsset(seminar.posterThumbnail) || safeAsset(seminar.poster);
      return `<article class="archive-card" data-archive-id="${escapeHTML(seminar.id)}" aria-labelledby="archive-title-${escapeHTML(seminar.id)}">
        <header class="archive-card-header"><span class="archive-volume mono">VOL. <strong>${escapeHTML(seminar.id)}</strong></span><span class="archive-status">${escapeHTML(seminar.status)}</span></header>
        <div class="archive-card-body${poster ? "" : " without-poster"}">
          ${poster ? `<a class="archive-poster" href="${href}" aria-label="${escapeHTML(t("archive.poster", { id: seminar.id }))}"><img src="${escapeHTML(poster)}" alt="" width="1060" height="1484" loading="lazy" decoding="async" /></a>` : ""}
          <div class="archive-card-copy">
            <p class="seminar-category">${escapeHTML(seminar.category)}</p>
            <h3 id="archive-title-${escapeHTML(seminar.id)}"><a href="${href}">${escapeHTML(seminar.title)}</a></h3>
            <div class="archive-speaker"><div class="speaker-avatar">${person(seminar.avatar, seminar.speaker)}</div><div><strong>${escapeHTML(seminar.speaker)}</strong><span>${escapeHTML(seminar.shortAffiliation || seminar.affiliation)}</span></div></div>
            <p class="archive-language">${escapeHTML(seminar.topicNote)}</p>
            ${seminar.speakerBio ? `<p class="archive-speaker-bio"><strong>${t("archive.bio")}</strong>${escapeHTML(seminar.speakerBio)}</p>` : ""}
          </div>
        </div>
        <p class="archive-summary">${escapeHTML(seminar.description)}</p>
        <footer class="archive-card-footer"><time datetime="${escapeHTML(seminar.dateTime)}">${escapeHTML(seminar.dateTime?.replaceAll("-", "."))}</time><a class="text-link" href="${recapHref}">${t(seminar.recapTitle ? "recap.read" : "episode.ended.action")}</a></footer>
      </article>`;
    }).join("");
    const navigation = document.querySelector(".archive-navigation");
    const arrows = [...navigation.querySelectorAll("[data-archive-direction]")];
    const updateArrows = () => {
      const max = archive.scrollWidth - archive.clientWidth;
      navigation.hidden = max <= 2;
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
    arrows.forEach((arrow) => arrow.addEventListener("click", () => scrollArchive(Number(arrow.dataset.archiveDirection))));
    archive.addEventListener("scroll", updateArrows, { passive: true });
    archive.addEventListener("keydown", (event) => {
      if (event.target !== archive || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      scrollArchive(event.key === "Home" ? "start" : event.key === "End" ? "end" : event.key === "ArrowLeft" ? -1 : 1);
    });
    const play = document.querySelector("[data-archive-play]");
    if (past.length > 1) {
      let playing = !motion.matches;
      let onScreen = false;
      let hovering = false;
      let timer;
      const schedule = () => {
        clearTimeout(timer);
        play.textContent = t(playing ? "archive.pause" : "archive.play");
        if (!playing || !onScreen || navigation.hidden || document.hidden || hovering || archive.parentElement.contains(document.activeElement)) return;
        timer = setTimeout(() => {
          scrollArchive(archive.scrollLeft >= archive.scrollWidth - archive.clientWidth - 2 ? "start" : 1);
          schedule();
        }, 6500);
      };
      play.hidden = false;
      play.addEventListener("click", () => { playing = !playing; schedule(); });
      archive.addEventListener("pointerenter", (event) => { hovering = event.pointerType === "mouse"; schedule(); });
      archive.addEventListener("pointerleave", () => { hovering = false; schedule(); });
      archive.parentElement.addEventListener("focusin", schedule);
      archive.parentElement.addEventListener("focusout", () => setTimeout(schedule, 0));
      archive.addEventListener("scroll", schedule, { passive: true });
      document.addEventListener("visibilitychange", schedule);
      motion.addEventListener("change", () => { playing = !motion.matches; schedule(); });
      new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; schedule(); }).observe(archive);
      new ResizeObserver(() => { updateArrows(); schedule(); }).observe(archive);
      schedule();
    }
    updateArrows();
  }
  if (document.querySelector("#committee-grid")) {
    document.querySelector("#committee-grid").innerHTML = content.committee.filter(Boolean).map((member) => `<article class="committee-member confirmed-member" data-member-id="${escapeHTML(member.id)}">
      <div class="committee-avatar">${person(member.avatar, member.name)}</div>
      <div class="member-details">
      <h4>${escapeHTML(member.name)}${member.name !== member.englishName ? `<span class="member-english">${escapeHTML(member.englishName)}</span>` : ""}</h4>
      <p class="member-affiliation">${escapeHTML(member.shortAffiliation || member.affiliation)}</p>
      <p class="member-research">${escapeHTML(member.research.join(" · "))}</p>
      <div class="member-actions"><button class="profile-button" data-member="${escapeHTML(member.id)}" aria-haspopup="dialog" aria-label="${escapeHTML(t("profile.aria", { name: member.name }))}">${t("profile.view")}</button></div>
      </div>
    </article>`).join("");
    document.querySelector("#committee-note").textContent = t("people.count", { count: content.committee.filter(Boolean).length });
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
  window.matchMedia("(min-width: 681px)").addEventListener("change", (event) => { if (event.matches) closeMenu(); });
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
  function showDialog(eyebrow, title, body, actions) {
    document.querySelector("#dialog-eyebrow").textContent = eyebrow;
    document.querySelector("#dialog-title").textContent = title;
    dialogBody.innerHTML = body;
    dialogActions.innerHTML = actions;
    if (!dialog.open) {
      lastFocus = document.activeElement;
      dialog.showModal();
      document.body.style.overflow = "hidden";
    }
    dialog.scrollTop = 0;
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
    const action = mode === "attend" ? t("action.register") : t(`action.email.${mode}`);
    showDialog("BE PART OF THE CONVERSATION", t(`modal.${mode}.title`),
      `<div class="join-modal-tabs" aria-label="${t("modal.tabs")}">${modeButtons}</div><p>${escapeHTML(t(`modal.${mode}.description`, { wechat: content.wechat.name }))}</p>${notice}<p class="template-label">${t(mode === "attend" ? "template.invite.label" : "template.label")}</p><div class="invitation-preview">${escapeHTML(invitation)}</div>`,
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
    element.textContent = message;
    element.classList.add("visible");
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => element.classList.remove("visible"), 3500);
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
        const range = document.createRange(); range.selectNodeContents(preview);
        const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
        toast(t("copy.fallback"));
      }
    }
  });

  // Draw the tube around a trefoil knot and shade its wireframe by depth.
  const canvas = document.querySelector("#science-canvas");
  const context = canvas?.getContext("2d");
  if (!context) return;

  const toggle = document.querySelector("[data-figure-toggle]");
  const reset = document.querySelector("[data-figure-reset]");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const turn = Math.PI * 2;
  const ringCount = 150;
  const ringSize = 20;
  const center = (t) => {
    const radius = 2 + .76 * Math.cos(3 * t);
    return [radius * Math.cos(2 * t), radius * Math.sin(2 * t), 1.02 * Math.sin(3 * t)];
  };
  const normalize = (vector) => {
    const length = Math.hypot(...vector);
    return vector.map((value) => value / length);
  };
  const cross = ([ax, ay, az], [bx, by, bz]) => [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
  const rings = Array.from({ length: ringCount }, (_, index) => {
    const t = index * turn / ringCount;
    const origin = center(t);
    const tangent = normalize(center(t + .001).map((value, axis) => value - origin[axis]));
    const normal = normalize(cross(tangent, [0, 0, 1]));
    const binormal = cross(tangent, normal);
    return Array.from({ length: ringSize }, (_, point) => {
      const u = point * turn / ringSize;
      return origin.map((value, axis) => value + .52 * (Math.cos(u) * normal[axis] + Math.sin(u) * binormal[axis]));
    });
  });
  const shades = ["#82978647", "#6d8b7661", "#547d667d", "#416e55a6", "#315c46c4", "#214c37e0"];
  const initialAngle = .72;
  const initialTilt = .72;
  let width = 0;
  let height = 0;
  let angle = initialAngle;
  let tilt = initialTilt;
  let visible = false;
  let playing = false;
  let frame = 0;
  let lastDraw = 0;
  let drag;

  function drawKnot() {
    const scale = Math.min(width / 7.7, height / 6.65);
    const sinTilt = Math.sin(tilt);
    const cosTilt = Math.cos(tilt);
    const sinAngle = Math.sin(angle);
    const cosAngle = Math.cos(angle);
    const projected = rings.map((ring) => ring.map(([x, y, z]) => {
      const rotatedX = x * cosAngle - y * sinAngle;
      const rotatedY = x * sinAngle + y * cosAngle;
      const depth = rotatedY * sinTilt + z * cosTilt;
      const perspective = 10 / (10 - depth);
      return [
        width / 2 + rotatedX * scale * perspective,
        height / 2 + (rotatedY * cosTilt - z * sinTilt) * scale * perspective,
        depth
      ];
    }));
    const paths = shades.map(() => new Path2D());
    function addSegment(from, to) {
      const depth = Math.floor((from[2] + to[2] + 5) * .6);
      const path = paths[Math.max(0, Math.min(depth, paths.length - 1))];
      path.moveTo(from[0], from[1]);
      path.lineTo(to[0], to[1]);
    }

    for (let ring = 0; ring < ringCount; ring++) {
      for (let point = 0; point < ringSize; point++) {
        const current = projected[ring][point];
        addSegment(current, projected[(ring + 1) % ringCount][point]);
        if (ring % 3 === 0) addSegment(current, projected[ring][(point + 1) % ringSize]);
      }
    }

    context.clearRect(0, 0, width, height);
    shades.forEach((shade, index) => {
      context.strokeStyle = shade;
      context.lineWidth = index < 3 ? .65 : .8;
      context.stroke(paths[index]);
    });
  }

  function resizeKnot() {
    const rect = canvas.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    const density = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    context.setTransform(density, 0, 0, density, 0, 0);
    drawKnot();
  }

  function rotateKnot(time) {
    if (time - lastDraw >= 1000 / 30) {
      angle = (angle + .005) % turn;
      drawKnot();
      lastDraw = time;
    }
    frame = requestAnimationFrame(rotateKnot);
  }

  function syncRotation() {
    const label = playing ? "hero.pause" : "hero.play";
    toggle.querySelector("span").textContent = t(label);
    toggle.setAttribute("aria-label", t(`${label}.aria`));
    toggle.querySelector("use").setAttribute("href", playing ? "#i-pause" : "#i-play");
    if (frame) cancelAnimationFrame(frame);
    frame = playing && visible && !document.hidden ? requestAnimationFrame(rotateKnot) : 0;
  }

  function moveView(horizontal, vertical) {
    if (playing) {
      playing = false;
      syncRotation();
    }
    angle = (angle + horizontal) % turn;
    tilt = Math.max(-1.2, Math.min(1.2, tilt + vertical));
    drawKnot();
  }

  toggle.hidden = false;
  reset.hidden = false;
  document.querySelector("[data-figure-hint]").hidden = false;
  canvas.classList.add("is-interactive");
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-description", t("hero.figure.keyboard"));
  toggle.addEventListener("click", () => { playing = !playing; syncRotation(); });
  reset.addEventListener("click", () => {
    angle = initialAngle;
    tilt = initialTilt;
    moveView(0, 0);
  });
  canvas.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { x: event.clientX, y: event.clientY, id: event.pointerId };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    const horizontal = event.clientX - drag.x;
    const vertical = event.clientY - drag.y;
    if (!horizontal && !vertical) return;
    canvas.classList.add("is-dragging");
    drag.x = event.clientX;
    drag.y = event.clientY;
    moveView(horizontal * .009, vertical * .009);
  });
  canvas.addEventListener("lostpointercapture", () => {
    drag = undefined;
    canvas.classList.remove("is-dragging");
  });
  canvas.addEventListener("keydown", (event) => {
    const directions = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, -.12], ArrowDown: [0, .12] };
    if (!Object.hasOwn(directions, event.key)) return;
    event.preventDefault();
    moveView(...directions[event.key]);
  });
  motion.addEventListener("change", (event) => {
    if (event.matches) {
      playing = false;
      syncRotation();
    }
  });
  document.addEventListener("visibilitychange", syncRotation);
  new ResizeObserver(resizeKnot).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncRotation();
  }).observe(canvas);
  resizeKnot();
  syncRotation();
})();
