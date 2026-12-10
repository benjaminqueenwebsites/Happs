(function () {
  "use strict";

  const DEFAULT_GRUBHUB =
    "https://www.grubhub.com/restaurant/happs-luncheonette-1862-frankford-ave-philadelphia/5715736?affiliate=1082&utm_source=yelp&utm_medium=affiliate&utm_campaign=1082&utm_content=5715736&orderMethod=pickup&utm_source_id=3c5610c4-2e50-4ccc-87d6-481b4ff4b5f6";

  const SVG_FALLBACKS = {
    "assets/images/happs-logo.png": "assets/images/happs-logo.svg",
    "assets/images/hero-sandwich.jpg": "assets/images/hero-sandwich.svg",
    "assets/images/cheesesteak.jpg": "assets/images/cheesesteak.svg",
    "assets/images/griddle.jpg": "assets/images/griddle.svg"
  };

  function syncStickyHeaderHeight() {
    const header = document.querySelector(".site-header");
    if (!header) return;
    document.documentElement.style.setProperty("--header-height", `${header.offsetHeight}px`);
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fallbackAttr(src) {
    const clean = String(src || "").replace(/^\//, "");
    const svg = SVG_FALLBACKS[clean];
    return svg ? `onerror="this.onerror=null;this.src='${svg}';"` : "";
  }

  function getPhillyStatus() {
    try {
      const now = new Date();
      const formatter = new Intl.DateTimeFormat("en-US", {
        timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "numeric", hour12: false
      });
      const parts = Object.fromEntries(formatter.formatToParts(now).map((p) => [p.type, p.value]));
      const dayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      const dayIndex = dayMap[parts.weekday];
      const totalMinutes = (Number(parts.hour) % 24) * 60 + Number(parts.minute);
      if (dayIndex === 1) return { isOpen: false, text: "Closed Monday · Opens Tue 8 AM", dayIndex };
      if (totalMinutes >= 480 && totalMinutes < 900) return { isOpen: true, text: "Open Now · Today 8 AM to 3 PM", dayIndex };
      if (totalMinutes < 480) return { isOpen: false, text: "Closed Now · Opens Today at 8 AM", dayIndex };
      return { isOpen: false, text: dayIndex === 0 ? "Closed Now · Opens Tue 8 AM" : "Closed Now · Opens Tomorrow 8 AM", dayIndex };
    } catch {
      return { isOpen: false, text: "Tue to Sun: 8 AM to 3 PM · Closed Monday", dayIndex: -1 };
    }
  }

  function setupMobileNav() {
    const toggleBtn = document.querySelector("[data-menu-toggle]");
    const navDrawer = document.querySelector("[data-nav-drawer]");
    if (!toggleBtn || !navDrawer) return;
    const setOpen = (open) => {
      navDrawer.classList.toggle("is-open", open);
      toggleBtn.setAttribute("aria-expanded", String(open));
      toggleBtn.textContent = open ? "Close ✕" : "Menu ☰";
    };
    toggleBtn.addEventListener("click", () => setOpen(!navDrawer.classList.contains("is-open")));
    navDrawer.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => setOpen(false)));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && navDrawer.classList.contains("is-open")) {
        setOpen(false);
        toggleBtn.focus();
      }
    });
  }

  function bindMenuFilters() {
    const boardsContainer = document.querySelector("[data-menu-boards]");
    if (!boardsContainer) return;
    const filterContainer = document.querySelector("[data-filter-pills]");
    const searchInput = document.querySelector("[data-menu-search]");
    const emptyState = document.querySelector("[data-menu-empty]");
    const resetBtn = document.querySelector("[data-reset-menu]");
    let activeCategory = "all";
    let searchTerm = "";

    const applyFilters = () => {
      const sections = Array.from(boardsContainer.querySelectorAll("[data-cat-section]"));
      const query = searchTerm.trim().toLowerCase();
      let anyVisibleSection = false;
      sections.forEach((section) => {
        const cat = section.dataset.catSection;
        if (activeCategory !== "all" && cat !== activeCategory) {
          section.hidden = true;
          return;
        }
        const rows = Array.from(section.querySelectorAll(".menu-row"));
        let visibleRows = 0;
        rows.forEach((row) => {
          const text = (row.dataset.searchText || row.textContent || "").toLowerCase();
          const match = !query || text.includes(query);
          row.hidden = !match;
          if (match) visibleRows += 1;
        });
        section.hidden = visibleRows === 0;
        if (visibleRows > 0) anyVisibleSection = true;
      });
      if (emptyState) emptyState.hidden = anyVisibleSection;
    };

    filterContainer?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-filter-cat]");
      if (!btn) return;
      activeCategory = btn.dataset.filterCat || "all";
      filterContainer.querySelectorAll("[data-filter-cat]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      applyFilters();
    });

    searchInput?.addEventListener("input", (e) => {
      searchTerm = e.target.value;
      applyFilters();
    });

    resetBtn?.addEventListener("click", () => {
      activeCategory = "all";
      searchTerm = "";
      if (searchInput) searchInput.value = "";
      filterContainer?.querySelectorAll("[data-filter-cat]").forEach((btn) =>
        btn.setAttribute("aria-pressed", String(btn.dataset.filterCat === "all"))
      );
      applyFilters();
    });
  }

  async function fetchJson(path) {
    try {
      const res = await fetch(path, { cache: "no-store" });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  function isPromoActive(promo) {
    if (promo.published === false) return false;
    const now = Date.now();
    if (promo.startDate) {
      const start = Date.parse(promo.startDate);
      if (!Number.isNaN(start) && now < start) return false;
    }
    if (promo.endDate) {
      const end = Date.parse(promo.endDate);
      if (!Number.isNaN(end) && now > end) return false;
    }
    return true;
  }

  function applySettings(settings, pageKey) {
    if (!settings) return;
    if (settings.topBarTagline) {
      document.querySelectorAll("[data-topbar-tagline]").forEach((el) => { el.textContent = settings.topBarTagline; });
    }
    if (settings.favicon) {
      const fav = document.querySelector("[data-favicon]");
      if (fav) fav.setAttribute("href", settings.favicon);
    }
    if (settings.seo) {
      const titleMap = { home: settings.seo.homeTitle, menu: settings.seo.menuTitle, visit: settings.seo.visitTitle };
      const descMap = { home: settings.seo.homeDescription, menu: settings.seo.menuDescription, visit: settings.seo.visitDescription };
      if (titleMap[pageKey]) document.title = titleMap[pageKey];
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc && descMap[pageKey]) metaDesc.setAttribute("content", descMap[pageKey]);
    }
    const bar = document.querySelector("[data-announcement-bar]");
    if (bar && settings.announcementBanner) {
      const { enabled, text, linkText, linkUrl } = settings.announcementBanner;
      if (enabled && text) {
        bar.hidden = false;
        const textEl = bar.querySelector("[data-announcement-text]");
        const linkEl = bar.querySelector("[data-announcement-link]");
        if (textEl) textEl.textContent = text;
        if (linkEl && linkText && linkUrl) {
          linkEl.hidden = false;
          linkEl.textContent = linkText;
          linkEl.setAttribute("href", linkUrl);
        }
      } else {
        bar.hidden = true;
      }
    }
  }

  function applyBusiness(biz, contact, settings) {
    if (!biz) return;
    const grubhubUrl = contact?.orderUrl || DEFAULT_GRUBHUB;
    document.querySelectorAll("[data-grubhub-link]").forEach((el) => {
      el.setAttribute("href", grubhubUrl);
      el.setAttribute("target", "_blank");
      el.setAttribute("rel", "noopener noreferrer");
    });

    if (biz.name) document.querySelectorAll("[data-biz-name]").forEach((el) => { el.textContent = biz.name; });
    if (biz.logo) document.querySelectorAll("[data-brand-logo]").forEach((el) => { el.setAttribute("src", biz.logo); });
    if (biz.footerTagline) document.querySelectorAll("[data-footer-tagline]").forEach((el) => { el.textContent = biz.footerTagline; });
    if (biz.footerDesc) document.querySelectorAll("[data-footer-desc]").forEach((el) => { el.textContent = biz.footerDesc; });
    if (biz.streetAddress) document.querySelectorAll("[data-biz-street]").forEach((el) => { el.textContent = biz.streetAddress; });
    if (biz.cityStateZip) document.querySelectorAll("[data-biz-city]").forEach((el) => { el.textContent = biz.cityStateZip; });
    const fullAddr = contact?.address || `${biz.streetAddress}, ${biz.cityStateZip}`;
    document.querySelectorAll("[data-biz-full-address]").forEach((el) => { el.textContent = fullAddr; });
    if (biz.hoursSummary) document.querySelectorAll("[data-biz-hours-summary]").forEach((el) => { el.textContent = biz.hoursSummary; });

    const phone = contact?.phone || biz.phone;
    if (phone) {
      const cleanTel = `tel:+1${phone.replace(/\D/g, "").replace(/^1/, "")}`;
      document.querySelectorAll("[data-phone-link]").forEach((el) => {
        el.setAttribute("href", cleanTel);
        if (el.classList.contains("phone-callout") || el.classList.contains("inline-gold-link")) el.textContent = phone;
      });
    }

    const email = contact?.email || biz.email || "";
    document.querySelectorAll("[data-email-row]").forEach((row) => {
      if (email) {
        row.hidden = false;
        const link = row.querySelector("[data-email-link]");
        if (link) {
          link.textContent = email;
          link.setAttribute("href", `mailto:${email}`);
        }
      } else {
        row.hidden = true;
      }
    });

    const dirUrl = contact?.directionsUrl || biz.mapsLink;
    if (dirUrl) document.querySelectorAll("[data-directions-link]").forEach((el) => el.setAttribute("href", dirUrl));

    const mapIframe = document.querySelector("[data-map-embed]");
    if (mapIframe && biz.mapsEmbedUrl) mapIframe.setAttribute("src", biz.mapsEmbedUrl);

    const hoursBody = document.querySelector("[data-hours-table]");
    const status = getPhillyStatus();
    if (hoursBody && Array.isArray(biz.schedule)) {
      hoursBody.innerHTML = biz.schedule
        .map((row) => {
          const isToday = row.dayIndex === status.dayIndex;
          return `<tr class="${isToday ? "is-today" : ""} ${row.closed ? "is-closed" : ""}" data-day="${row.dayIndex}"><td>${esc(row.day)}${isToday ? " (Today)" : ""}</td><td>${esc(row.hours)}</td></tr>`;
        })
        .join("");
    }

    const holidayBox = document.querySelector("[data-holiday-hours]");
    if (holidayBox) {
      if (biz.holidayHours) {
        holidayBox.hidden = false;
        holidayBox.textContent = `Holiday Hours: ${biz.holidayHours}`;
      } else {
        holidayBox.hidden = true;
      }
    }

    const socialSettings = settings?.socials || biz.socials || [];
    const activeSocials = socialSettings.filter((s) => s.enabled && s.url);
    document.querySelectorAll("[data-social-links]").forEach((list) => {
      if (activeSocials.length > 0) {
        list.hidden = false;
        list.innerHTML = activeSocials
          .map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.platform)} ↗</a></li>`)
          .join("");
      } else {
        list.hidden = true;
      }
    });
  }

  function applyPromotions(promotions) {
    const sections = document.querySelectorAll("[data-promotions-section]");
    if (!sections.length) return;
    const active = (promotions?.items || []).filter(isPromoActive);
    sections.forEach((sec) => {
      const grid = sec.querySelector("[data-promotions-grid]");
      if (!grid || active.length === 0) {
        sec.hidden = true;
        return;
      }
      sec.hidden = false;
      grid.innerHTML = active
        .map(
          (p) => `
        <article class="promo-card">
          <div class="promo-meta">
            <span>${esc(p.category || "Announcement")}</span>
            ${p.badge ? `<span>${esc(p.badge)}</span>` : ""}
          </div>
          <h3>${esc(p.title)}</h3>
          <p>${esc(p.description)}</p>
        </article>`
        )
        .join("");
    });
  }

  function applyHome(home, media) {
    if (!home) return;
    const heroBand = document.querySelector("[data-hero-band]");
    if (heroBand && home.backgroundImage) {
      heroBand.style.backgroundImage = `linear-gradient(180deg, rgba(14,65,49,0.88) 0%, rgba(9,43,32,0.94) 100%), url("${home.backgroundImage}")`;
    }
    const setText = (sel, val) => { const el = document.querySelector(sel); if (el && val) el.textContent = val; };
    setText("[data-hero-badge]", home.badgeText);
    setText("[data-hero-headline]", home.headline);
    setText("[data-hero-description]", home.description);

    const promoEl = document.querySelector("[data-hero-promo]");
    if (promoEl) {
      if (home.promoHighlight) { promoEl.hidden = false; promoEl.textContent = home.promoHighlight; }
      else { promoEl.hidden = true; }
    }

    const setCta = (sel, text, url) => {
      const el = document.querySelector(sel);
      if (!el) return;
      if (text) el.textContent = text;
      if (url) el.setAttribute("href", url);
    };
    setCta("[data-primary-cta]", home.primaryCtaText, home.primaryCtaUrl);
    setCta("[data-secondary-cta]", home.secondaryCtaText, home.secondaryCtaUrl);
    setCta("[data-tertiary-cta]", home.tertiaryCtaText, home.tertiaryCtaUrl);

    const heroPhoto = document.querySelector("[data-hero-photo]");
    if (heroPhoto && home.heroPhoto) {
      heroPhoto.setAttribute("src", home.heroPhoto);
      if (home.heroPhotoAlt) heroPhoto.setAttribute("alt", home.heroPhotoAlt);
    }
    setText("[data-hero-photo-caption]", home.heroPhotoCaption);
    setText("[data-hero-photo-tag]", home.heroPhotoTag);

    const bannerSec = document.querySelector("[data-homepage-banner]");
    if (bannerSec && media?.homepageBannerImage) {
      const bImg = bannerSec.querySelector("[data-homepage-banner-img]");
      const bCap = bannerSec.querySelector("[data-homepage-banner-caption]");
      if (bImg) {
        bImg.setAttribute("src", media.homepageBannerImage);
        bImg.setAttribute("alt", media.homepageBannerCaption || "Happ's Luncheonette banner");
      }
      if (bCap && media.homepageBannerCaption) {
        bCap.hidden = false;
        bCap.textContent = media.homepageBannerCaption;
      }
      bannerSec.hidden = false;
    }

    setText("[data-featured-title]", home.featuredTitle);
    const featGrid = document.querySelector("[data-featured-grid]");
    if (featGrid && Array.isArray(home.featuredItems)) {
      const visibleItems = home.featuredItems.filter((i) => i.published !== false);
      featGrid.innerHTML = visibleItems
        .map(
          (item) => `
        <article class="diner-card">
          <div class="diner-card-media">
            <img src="${esc(item.image)}" alt="${esc(item.imageAlt || item.title)}" width="800" height="600" loading="lazy" ${fallbackAttr(item.image)} />
            ${item.badge ? `<span class="corner-ribbon">${esc(item.badge)}</span>` : ""}
          </div>
          <div class="diner-card-body">
            <div class="card-title-row">
              <h3>${esc(item.title)}</h3>
              ${item.price ? `<span class="price-pill">${esc(item.price)}</span>` : ""}
            </div>
            <p>${esc(item.description)}</p>
          </div>
        </article>`
        )
        .join("");
    }

    const discEl = document.querySelector("[data-featured-disclaimer]");
    if (discEl) {
      if (home.featuredDisclaimer) {
        discEl.hidden = false;
        discEl.textContent = home.featuredDisclaimer;
      } else {
        discEl.hidden = true;
      }
    }

    setText("[data-cta-kicker]", home.bottomCtaKicker);
    setText("[data-cta-heading]", home.bottomCtaHeading);
    setText("[data-cta-description]", home.bottomCtaDescription);

    const gallerySection = document.querySelector("[data-gallery-section]");
    const galleryGrid = document.querySelector("[data-gallery-grid]");
    if (gallerySection && galleryGrid && media) {
      const pics = (media.gallery || []).filter((g) => g.published !== false && g.image);
      if (pics.length > 0) {
        gallerySection.hidden = false;
        galleryGrid.innerHTML = pics
          .map(
            (g) => `
          <article class="diner-card">
            <div class="diner-card-media">
              <img src="${esc(g.image)}" alt="${esc(g.alt || g.caption || "Happ's Luncheonette photo")}" width="800" height="600" loading="lazy" />
            </div>
            ${g.caption ? `<div class="diner-card-body"><p>${esc(g.caption)}</p></div>` : ""}
          </article>`
          )
          .join("");
      }
    }
  }

  function applyAbout(about) {
    if (!about) return;
    const setText = (sel, val) => { const el = document.querySelector(sel); if (el && val) el.textContent = val; };
    setText("[data-about-kicker]", about.kicker);
    setText("[data-about-heading]", about.heading);
    setText("[data-about-badge]", about.badge);

    const copyEl = document.querySelector("[data-about-copy]");
    if (copyEl) {
      const paras = [about.aboutDescription, about.businessHistory, about.businessStory].filter(Boolean);
      if (paras.length > 0) copyEl.innerHTML = paras.map((p) => `<p>${esc(p)}</p>`).join("");
    }

    const imgWrap = document.querySelector("[data-about-images]");
    if (imgWrap) {
      const imgs = (about.featuredImages || []).filter((i) => i.image);
      if (imgs.length > 0) {
        imgWrap.hidden = false;
        imgWrap.innerHTML = imgs
          .map((i) => `<figure><img src="${esc(i.image)}" alt="${esc(i.alt || i.caption || "")}" loading="lazy" />${i.caption ? `<figcaption>${esc(i.caption)}</figcaption>` : ""}</figure>`)
          .join("");
      }
    }

    const hlWrap = document.querySelector("[data-about-highlights]");
    if (hlWrap && Array.isArray(about.highlights) && about.highlights.length > 0) {
      hlWrap.innerHTML = about.highlights
        .map((h) => `<div class="highlight-box"><span>${esc(h.label)}</span><strong>${esc(h.value)}</strong></div>`)
        .join("");
    }

    const staffWrap = document.querySelector("[data-staff-grid]");
    if (staffWrap) {
      const staff = (about.staffBios || []).filter((s) => s.published !== false && s.name);
      if (staff.length > 0) {
        staffWrap.hidden = false;
        staffWrap.innerHTML = staff
          .map(
            (s) => `
          <div class="staff-card">
            ${s.photo ? `<img src="${esc(s.photo)}" alt="${esc(s.name)}" loading="lazy" />` : ""}
            <h3>${esc(s.name)}</h3>
            ${s.role ? `<span class="staff-role">${esc(s.role)}</span>` : ""}
            <p>${esc(s.bio)}</p>
          </div>`
          )
          .join("");
      }
    }
  }

  function applyMenu(menuData) {
    const boardsContainer = document.querySelector("[data-menu-boards]");
    if (!boardsContainer || !menuData) return;

    const accEl = document.querySelector("[data-menu-accuracy]");
    if (accEl) {
      if (menuData.accuracyNotice) {
        accEl.hidden = false;
        accEl.innerHTML = `<strong>Menu Accuracy Note:</strong> ${esc(menuData.accuracyNotice)}`;
      } else {
        accEl.hidden = true;
      }
    }

    const visibleCats = (menuData.categories || []).filter((c) => c.visible !== false);
    const pillsWrap = document.querySelector("[data-filter-pills]");
    if (pillsWrap) {
      pillsWrap.innerHTML =
        `<button type="button" class="pill-btn" data-filter-cat="all" aria-pressed="true">All</button>` +
        visibleCats.map((c) => `<button type="button" class="pill-btn" data-filter-cat="${esc(c.id)}" aria-pressed="false">${esc(c.title)}</button>`).join("");
    }

    boardsContainer.innerHTML = visibleCats
      .map((cat) => {
        const rowsHtml = (cat.items || [])
          .map((item) => {
            const avail = item.available !== false;
            const dietary = Array.isArray(item.dietary) ? item.dietary : [];
            const searchBlob = `${item.name} ${item.description || ""} ${cat.title} ${dietary.join(" ")}`.toLowerCase();
            return `
            <div class="menu-row ${item.special ? "is-special" : ""} ${!avail ? "is-unavailable" : ""}" data-search-text="${esc(searchBlob)}">
              <div class="menu-row-content">
                ${item.photo ? `<img class="menu-thumb" src="${esc(item.photo)}" alt="${esc(item.name)}" loading="lazy" />` : ""}
                <div class="menu-row-main">
                  <div class="menu-row-top">
                    <span class="item-name">${esc(item.name)}</span>
                    <span class="item-leader" aria-hidden="true"></span>
                    <span class="item-price ${!item.price ? "item-price--tbd" : ""}">${esc(item.price || "Ask at counter")}</span>
                  </div>
                  ${item.description ? `<p class="item-note">${esc(item.description)}</p>` : ""}
                  ${
                    item.special || !avail || dietary.length > 0
                      ? `<div class="item-tags">
                          ${item.special ? `<span class="tag-pill tag-pill--special">Special</span>` : ""}
                          ${!avail ? `<span class="tag-pill tag-pill--unavail">Unavailable</span>` : ""}
                          ${dietary.map((d) => `<span class="tag-pill">${esc(d)}</span>`).join("")}
                        </div>`
                      : ""
                  }
                </div>
              </div>
            </div>`;
          })
          .join("");

        return `
        <article class="menu-board" data-cat-section="${esc(cat.id)}" id="${esc(cat.id)}">
          <div class="board-head">
            <div>
              ${cat.kicker ? `<p class="section-kicker">${esc(cat.kicker)}</p>` : ""}
              <h2>${esc(cat.title)}</h2>
            </div>
            ${cat.subtitle ? `<span class="board-sub">${esc(cat.subtitle)}</span>` : ""}
          </div>
          <div class="menu-grid">${rowsHtml}</div>
        </article>`;
      })
      .join("");
  }

  function applyContactAndPages(contact, pages, pageKey) {
    if (contact) {
      const setText = (sel, val) => { const el = document.querySelector(sel); if (el && val) el.textContent = val; };
      setText("[data-contact-kicker]", contact.sectionKicker);
      setText("[data-contact-heading]", contact.heading);
      setText("[data-contact-subtext]", contact.subtext);
      const extraEl = document.querySelector("[data-contact-extra]");
      if (extraEl && contact.contactFormInfo) {
        extraEl.hidden = false;
        extraEl.textContent = contact.contactFormInfo;
      }
      const accessEl = document.querySelector("[data-accessibility-note]");
      if (accessEl && contact.accessibilityNote) {
        accessEl.hidden = false;
        accessEl.textContent = contact.accessibilityNote;
      }
      const resLink = document.querySelector("[data-reservation-link]");
      if (resLink && contact.reservationUrl) {
        resLink.hidden = false;
        resLink.setAttribute("href", contact.reservationUrl);
      }
    }

    if (pages && pages[pageKey]) {
      const cfg = pages[pageKey];
      if (pageKey === "menu") {
        const t = document.querySelector("[data-menu-page-title]");
        const l = document.querySelector("[data-menu-page-lead]");
        if (t && cfg.title) t.textContent = cfg.title;
        if (l && cfg.lead) l.textContent = cfg.lead;
      }
      if (pageKey === "visit") {
        const t = document.querySelector("[data-visit-page-title]");
        const l = document.querySelector("[data-visit-page-lead]");
        if (t && cfg.title) t.textContent = cfg.title;
        if (l && cfg.lead) l.textContent = cfg.lead;
      }
      document.querySelectorAll("[data-section]").forEach((el) => {
        const key = el.dataset.section;
        if (cfg[key] === false) el.hidden = true;
      });
    }
  }

  document.addEventListener("DOMContentLoaded", async () => {
    syncStickyHeaderHeight();
    window.addEventListener("resize", syncStickyHeaderHeight);
    setupMobileNav();
    bindMenuFilters();

    const status = getPhillyStatus();
    const statusText = document.querySelector("[data-live-status]");
    const statusDot = document.querySelector("[data-status-dot]");
    if (statusText) statusText.textContent = status.text;
    if (statusDot) statusDot.classList.add(status.isOpen ? "is-open" : "is-closed");
    const yearEl = document.querySelector("[data-year]");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    const pageKey = document.body.dataset.page || "home";
    if (window.location.protocol === "file:") return;

    const [business, homepage, menuData, media, about, promotions, contact, pages, settings] =
      await Promise.all([
        fetchJson("data/business.json"),
        fetchJson("data/homepage.json"),
        fetchJson("data/menu.json"),
        fetchJson("data/media.json"),
        fetchJson("data/about.json"),
        fetchJson("data/promotions.json"),
        fetchJson("data/contact.json"),
        fetchJson("data/pages.json"),
        fetchJson("data/settings.json")
      ]);

    applySettings(settings, pageKey);
    applyBusiness(business, contact, settings);
    applyPromotions(promotions);
    applyHome(homepage, media);
    applyAbout(about);
    applyMenu(menuData);
    applyContactAndPages(contact, pages, pageKey);
  });
})();
