(function () {
  "use strict";

  const GRUBHUB_URL =
    "https://www.grubhub.com/restaurant/happs-luncheonette-1862-frankford-ave-philadelphia/5715736?affiliate=1082&utm_source=yelp&utm_medium=affiliate&utm_campaign=1082&utm_content=5715736&orderMethod=pickup&utm_source_id=3c5610c4-2e50-4ccc-87d6-481b4ff4b5f6";

  function syncStickyHeaderHeight() {
    const header = document.querySelector(".site-header");
    if (!header) return;
    document.documentElement.style.setProperty("--header-height", `${header.offsetHeight}px`);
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
      return {
        isOpen: false,
        text: dayIndex === 0 ? "Closed Now · Opens Tue 8 AM" : "Closed Now · Opens Tomorrow 8 AM",
        dayIndex
      };
    } catch {
      return { isOpen: false, text: "Tue to Sun: 8 AM to 3 PM · Closed Monday", dayIndex: -1 };
    }
  }

  function hydrateGlobals() {
    document.querySelectorAll("[data-grubhub-link]").forEach((link) => {
      link.setAttribute("href", GRUBHUB_URL);
      link.setAttribute("target", "_blank");
      link.setAttribute("rel", "noopener noreferrer");
    });

    const status = getPhillyStatus();
    const statusText = document.querySelector("[data-live-status]");
    const statusDot = document.querySelector("[data-status-dot]");
    if (statusText) statusText.textContent = status.text;
    if (statusDot) statusDot.classList.add(status.isOpen ? "is-open" : "is-closed");

    const yearEl = document.querySelector("[data-year]");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    const hoursRows = document.querySelectorAll("[data-hours-table] tr[data-day]");
    hoursRows.forEach((row) => {
      if (Number(row.dataset.day) === status.dayIndex) {
        row.classList.add("is-today");
        const firstCell = row.querySelector("td");
        if (firstCell && !firstCell.textContent.includes("(Today)")) {
          firstCell.textContent = `${firstCell.textContent} (Today)`;
        }
      }
    });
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

  function setupMenuFilters() {
    const boardsContainer = document.querySelector("[data-menu-boards]");
    if (!boardsContainer) return;
    const filterButtons = document.querySelectorAll("[data-filter-cat]");
    const searchInput = document.querySelector("[data-menu-search]");
    const emptyState = document.querySelector("[data-menu-empty]");
    const resetBtn = document.querySelector("[data-reset-menu]");
    const sections = Array.from(boardsContainer.querySelectorAll("[data-cat-section]"));
    let activeCategory = "all";
    let searchTerm = "";

    const applyFilters = () => {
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

    filterButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        activeCategory = btn.dataset.filterCat || "all";
        filterButtons.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
        applyFilters();
      });
    });

    searchInput?.addEventListener("input", (e) => {
      searchTerm = e.target.value;
      applyFilters();
    });

    resetBtn?.addEventListener("click", () => {
      activeCategory = "all";
      searchTerm = "";
      if (searchInput) searchInput.value = "";
      filterButtons.forEach((btn) => btn.setAttribute("aria-pressed", String(btn.dataset.filterCat === "all")));
      applyFilters();
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    syncStickyHeaderHeight();
    window.addEventListener("resize", syncStickyHeaderHeight);
    hydrateGlobals();
    setupMobileNav();
    setupMenuFilters();
  });
})();
